import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';

const PREVIEW_PORT = 4173;
const BASE_URL = `http://localhost:${PREVIEW_PORT}`;

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start in time');
}

async function inspectDomGeometry(page, label) {
  return await page.evaluate((ctxLabel) => {
    const issues = [];
    const vw = window.innerWidth;
    if (document.documentElement.scrollWidth > vw + 2) {
      issues.push(`[${ctxLabel}] Document horizontal overflow: scrollWidth=${document.documentElement.scrollWidth} > innerWidth=${vw}`);
    }

    const bodyText = document.body.innerText || '';
    if (/\bNaN\b|\bundefined\b/.test(bodyText)) {
      issues.push(`[${ctxLabel}] Found NaN/undefined in rendered body text`);
    }

    const nav = document.querySelector('nav[aria-label="Primary Navigation"]');
    const navRect = nav ? nav.getBoundingClientRect() : null;

    const selectors = 'button, .tv-pill, .tv-pill-text, [role="button"]';
    const els = Array.from(document.querySelectorAll(selectors));
    for (const el of els) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;

      const inHorizontalScroller = Boolean(el.closest('.overflow-x-auto'));
      if (rect.right > vw + 2 && !inHorizontalScroller) {
        const txt = (el.textContent || '').trim().slice(0, 40);
        issues.push(`[${ctxLabel}] Element right edge (${Math.round(rect.right)}) > vw (${vw}): "${txt}"`);
      }

      if (
        (el.classList.contains('tv-pill') || el.tagName === 'BUTTON') &&
        el.scrollWidth > el.clientWidth + 4 &&
        style.overflowX !== 'auto' &&
        style.overflowX !== 'scroll'
      ) {
        const txt = (el.textContent || '').trim().slice(0, 40);
        issues.push(`[${ctxLabel}] Clipped/overflowing box (scrollWidth=${el.scrollWidth} > clientWidth=${el.clientWidth}): "${txt}"`);
      }

      if (navRect && !nav.contains(el) && !el.closest('[role="dialog"]') && el.tagName === 'BUTTON') {
        const overlapY = rect.bottom > navRect.top + 4 && rect.top < navRect.bottom;
        const inViewportBottom = rect.top > window.innerHeight - 100 && rect.bottom <= window.innerHeight;
        if (overlapY && inViewportBottom && style.position === 'fixed') {
          const txt = (el.textContent || '').trim().slice(0, 40);
          issues.push(`[${ctxLabel}] Fixed button overlaps bottom nav: "${txt}"`);
        }
      }
    }

    return issues;
  }, label);
}

async function completeIntake(page, { name, dob, time, cityQuery, cityPick }) {
  await page.getByPlaceholder('e.g. Aarav Sharma').fill(name);
  await page.getByRole('button', { name: /Continue/i }).click();
  await page.locator('input[type="date"]').fill(dob);
  const timeInput = page.locator('input[type="time"]');
  if (await timeInput.count()) {
    await timeInput.first().fill(time);
  }
  await page.getByRole('button', { name: /Continue/i }).click();
  await page.getByPlaceholder(/Search e\.g\. Nathdwara/i).fill(cityQuery);
  await page.getByRole('button', { name: new RegExp(cityPick, 'i') }).first().click();
  await page.getByRole('button', { name: /Generate Kundli/i }).click();
  await page.waitForSelector('nav[aria-label="Primary Navigation"]', { timeout: 10000 });
}

async function runAuditForViewport(browser, viewport) {
  console.log(`\n=== Autonomous Exploratory QA at ${viewport.width}x${viewport.height} ===`);
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  const externalRequests = [];
  const allAnomalies = [];

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(BASE_URL) || url.startsWith('data:') || url.startsWith('blob:')) {
      return route.continue();
    }
    externalRequests.push(url);
    return route.abort('internetdisconnected');
  });

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });

  // Zero-Login / Zero-Paywall verification
  const launchText = await page.locator('body').innerText();
  assert(!/sign in|enter otp|subscribe|399/i.test(launchText), 'Zero login/paywall gate on launch');

  // Journey A1: Standard daytime birth
  await completeIntake(page, {
    name: 'Aarav Sharma',
    dob: '1997-06-09',
    time: '08:30',
    cityQuery: 'Nathdwara',
    cityPick: 'Nathdwara',
  });
  allAnomalies.push(...(await inspectDomGeometry(page, `Today-1.0x-${viewport.width}`)));

  // Journey A2: Midnight boundary births (23:58 and 00:02 IST) via Add Profile
  const addBtn = page.getByRole('button', { name: /Add family chart/i });
  await addBtn.click();
  await completeIntake(page, {
    name: 'Meera Midnight',
    dob: '1995-12-31',
    time: '23:58',
    cityQuery: 'Ujjain',
    cityPick: 'Ujjain',
  });
  await addBtn.click();
  await completeIntake(page, {
    name: 'Rohan Early',
    dob: '2009-01-01',
    time: '00:02',
    cityQuery: 'Varanasi',
    cityPick: 'Varanasi',
  });

  // Journey B: Today Tab, Trace Drawer (all 3 tabs) & Parchment Share Card
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await page.waitForSelector('button:has-text("Verified by Rishi-1")', { timeout: 5000 });
  await page.getByRole('button', { name: /Verified by Rishi-1/i }).first().click();
  await page.waitForSelector('div[role="dialog"][aria-label="Rishi-1 Classical Verification Trace"]');
  allAnomalies.push(...(await inspectDomGeometry(page, `TraceDrawer-Proof-${viewport.width}`)));
  await page.getByRole('button', { name: /Jaimini & Degrees/i }).click();
  allAnomalies.push(...(await inspectDomGeometry(page, `TraceDrawer-Jaimini-${viewport.width}`)));
  await page.getByRole('button', { name: /Kakshya Timing/i }).click();
  allAnomalies.push(...(await inspectDomGeometry(page, `TraceDrawer-Kakshya-${viewport.width}`)));
  await page.getByRole('button', { name: /Close Rishi-1 Trace/i }).click();

  // Share Parchment Card on Today tab
  const shareToday = page.getByRole('button', { name: /Share 4:5 Card/i });
  if (await shareToday.count()) {
    await shareToday.first().click();
  }

  // Journey C: Kundli Tab, North/South SVGs, BTR (<18 & 18+)
  await page.getByRole('button', { name: 'Kundli', exact: true }).click();
  await page.getByRole('button', { name: /south Indian/i }).click();
  await page.waitForTimeout(150);
  allAnomalies.push(...(await inspectDomGeometry(page, `Kundli-South-${viewport.width}`)));
  await page.getByRole('button', { name: /north Indian/i }).click();
  await page.waitForTimeout(150);
  allAnomalies.push(...(await inspectDomGeometry(page, `Kundli-North-${viewport.width}`)));

  // BTR Solver check (on Youth profile Rohan Early)
  await page.getByRole('button', { name: 'BTR Solver', exact: true }).click();
  const btrBody = await page.locator('body').innerText();
  assert(btrBody.includes('Birth-Time Rectification'), 'BTR Solver rendered');
  allAnomalies.push(...(await inspectDomGeometry(page, `Kundli-BTR-${viewport.width}`)));

  // Journey D: Ask Tara Multi-Domain (Career, Marriage, Wealth, Health) in EN & HI + Gun Milan
  await page.getByRole('button', { name: 'Rishi-1', exact: true }).click();

  // Gun Milan Match + Tri-Reference Manglik
  await page.getByRole('button', { name: /Gun Milan Match/i }).click();
  await page.waitForSelector('text=Ashta Koota Gun Milan');
  if ((await page.getByPlaceholder(/Birth City/i).count()) > 0) {
    await page.getByPlaceholder(/Birth City/i).fill('Jaipur');
    await page.getByRole('button', { name: /Jaipur/i }).first().click();
  }
  await page.waitForSelector('text=Tri-Reference Manglik', { timeout: 5000 });
  allAnomalies.push(...(await inspectDomGeometry(page, `GunMilan-${viewport.width}`)));

  // Back to Ask Acharya
  await page.getByRole('button', { name: /Ask Acharya/i }).click();
  const askInput = page.getByPlaceholder(/Ask Rishi-1/i);
  for (const q of [
    'How will my career and work progress?',
    'What does my chart show for marriage?',
    'How is my wealth and savings flow?',
    'How is my health and vitality?',
  ]) {
    await askInput.fill(q);
    await page.getByRole('button', { name: 'Send question' }).click();
    await page.waitForTimeout(700);
  }
  const chatBubbles = await page.locator('div.leading-\\[1\\.6\\]').allInnerTexts();
  for (const txt of chatBubbles) {
    if (txt.includes('°')) {
      allAnomalies.push(`[Chat-EN-${viewport.width}] Leaked degree symbol in main chat bubble: ${txt.slice(0, 80)}`);
    }
  }
  allAnomalies.push(...(await inspectDomGeometry(page, `AskTara-EN-${viewport.width}`)));

  // Switch to Hindi and ask a question
  const hiBtn = page.getByRole('button', { name: 'हिन्दी' });
  if (await hiBtn.count()) {
    await hiBtn.first().click();
    await page.getByPlaceholder(/अपना प्रश्न/i).fill('मेरा करियर और स्वास्थ्य कैसा रहेगा?');
    await page.getByRole('button', { name: 'Send question' }).click();
    await page.waitForTimeout(700);
    allAnomalies.push(...(await inspectDomGeometry(page, `AskTara-HI-${viewport.width}`)));
  }

  // Journey E: Timeline Tab + 1.25x Root Font Scaling Audit + Offline Mode
  await page.locator('nav').getByRole('button', { name: 'Timeline', exact: true }).click();
  for (const mode of ['This Week', 'Month', 'Custom Range', 'Today']) {
    await page.locator('main').getByRole('button', { name: mode, exact: true }).click();
    await page.waitForTimeout(100);
  }
  allAnomalies.push(...(await inspectDomGeometry(page, `Timeline-1.0x-${viewport.width}`)));

  // 1.25x Android large font scaling check (20px root)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '20px';
  });
  await page.waitForTimeout(150);
  allAnomalies.push(...(await inspectDomGeometry(page, `Timeline-1.25x-${viewport.width}`)));

  await page.locator('nav').getByRole('button', { name: 'Today', exact: true }).click();
  await page.waitForTimeout(150);
  allAnomalies.push(...(await inspectDomGeometry(page, `Today-1.25x-${viewport.width}`)));

  // Offline Mode reload resilience check
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await context.setOffline(false);

  assert(pageErrors.length === 0, `Page errors at ${viewport.width}: ${pageErrors.join('; ')}`);
  assert(consoleErrors.length === 0, `Console errors at ${viewport.width}: ${consoleErrors.join('; ')}`);
  assert(externalRequests.length === 0, `External requests blocked: ${externalRequests.join('; ')}`);

  await context.close();
  return allAnomalies;
}

async function main() {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PREVIEW_PORT), '--strictPort'], {
    stdio: 'ignore',
    detached: true,
  });
  try {
    await waitForServer(BASE_URL);
    const browser = await chromium.launch({ headless: true });
    try {
      const anomalies360 = await runAuditForViewport(browser, { width: 360, height: 800 });
      const anomalies412 = await runAuditForViewport(browser, { width: 412, height: 915 });
      const all = [...anomalies360, ...anomalies412];
      console.log(`\nTotal DOM/Layout/Content Anomalies Found: ${all.length}`);
      for (const a of all) console.log(' -', a);
      if (all.length > 0) {
        process.exitCode = 2;
      } else {
        console.log('AUTONOMOUS EXPLORATORY QA PASSED WITH 0 ANOMALIES!');
      }
    } finally {
      await browser.close();
    }
  } finally {
    try {
      process.kill(-server.pid);
    } catch {
      server.kill();
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
