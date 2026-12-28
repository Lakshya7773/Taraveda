import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = 4175;
const URL = `http://127.0.0.1:${PORT}/`;
const VIEWPORTS = [
  { name: '360x800', width: 360, height: 800, fontScale: 1.0 },
  { name: '412x915', width: 412, height: 915, fontScale: 1.0 },
  { name: '360x800_1.25x', width: 360, height: 800, fontScale: 1.25 },
];

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond at ${url}`);
}

async function auditScreen(page, label, findings) {
  const res = await page.evaluate(() => {
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
    const clipped = [];
    const lightCards = [];
    const smallNavBtns = [];

    for (const card of document.querySelectorAll('.tv-card')) {
      if (card.closest('.tv-parchment-card') || card.classList.contains('tv-parchment-card')) continue;
      const bg = getComputedStyle(card).backgroundColor;
      if (bg === 'rgb(255, 255, 255)' || bg === 'rgb(250, 248, 245)') {
        lightCards.push(bg);
      }
    }

    for (const el of document.querySelectorAll('.tv-pill, button')) {
      if (el.closest('[data-peek-carousel="true"]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > window.innerWidth + 2) {
        const txt = (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 36);
        if (txt) clipped.push({ txt, right: Math.round(r.right), vw: window.innerWidth });
      }
    }

    for (const el of document.querySelectorAll('header button, nav[aria-label="Primary Navigation"] button')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.width < 43 || r.height < 43)) {
        smallNavBtns.push({
          txt: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 24),
          w: Math.round(r.width),
          h: Math.round(r.height),
        });
      }
    }

    return { bodyBg, docOverflow, clipped, lightCards, smallNavBtns };
  });

  if (res.bodyBg !== 'rgb(11, 15, 23)') {
    findings.push(`[${label}] body background mismatch: ${res.bodyBg} (expected rgb(11, 15, 23))`);
  }
  if (res.docOverflow > 1) {
    findings.push(`[${label}] Horizontal overflow: ${res.docOverflow}px`);
  }
  if (res.lightCards.length > 0) {
    findings.push(`[${label}] Light/cream card clash detected: ${res.lightCards.join(', ')}`);
  }
  if (res.clipped.length > 0) {
    findings.push(`[${label}] Clipped pills/buttons: ${JSON.stringify(res.clipped.slice(0, 4))}`);
  }
  if (res.smallNavBtns.length > 0) {
    findings.push(`[${label}] Sub-44px nav/header tap target: ${JSON.stringify(res.smallNavBtns)}`);
  }
}

async function completeIntake(page, name, dob, tob, city) {
  await page.getByPlaceholder('e.g. Aarav Sharma').fill(name);
  await page.getByRole('button', { name: /Continue/i }).click();
  await page.locator('input[type="date"]').fill(dob);
  const timeInput = page.locator('input[type="time"]').first();
  if (await timeInput.count()) {
    await timeInput.fill(tob);
  }
  await page.getByRole('button', { name: /Continue/i }).click();
  await page.getByPlaceholder(/Search e\.g\. Nathdwara/i).fill(city);
  await page.getByRole('button', { name: new RegExp(city, 'i') }).first().click();
  await page.getByRole('button', { name: /Generate Kundli/i }).click();
  await page.waitForSelector('nav[aria-label="Primary Navigation"]', { timeout: 10000 });
}

async function main() {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
    stdio: 'ignore',
    detached: true,
  });
  await waitForServer(URL);

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const findings = [];
  const consoleErrors = [];
  const externalRequests = [];
  const flowReport = [];

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();

      page.on('pageerror', (err) => consoleErrors.push(`[${vp.name}] pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(`[${vp.name}] console.error: ${msg.text()}`);
      });
      page.on('request', (req) => {
        const u = req.url();
        if (!u.startsWith(URL) && !u.startsWith('data:') && !u.startsWith('blob:')) {
          externalRequests.push(`[${vp.name}] external: ${u}`);
        }
      });

      await page.goto(URL, { waitUntil: 'networkidle' });
      // Verify BrandSplashScreen renders and cross-fades cleanly
      const splash = page.locator('[aria-label="TaraVeda startup initialization"]');
      if (await splash.isVisible().catch(() => false)) {
        const splashTxt = await splash.innerText();
        if (!/TARAVEDA/i.test(splashTxt) || !/RISHI-1 DETERMINISTIC ENGINE/i.test(splashTxt)) {
          findings.push(`[${vp.name}/Splash] Missing TARAVEDA or RISHI-1 engine badge on splash`);
        }
      }
      await page.getByPlaceholder('e.g. Aarav Sharma').waitFor({ state: 'visible', timeout: 10000 });
      if (vp.fontScale !== 1.0) {
        await page.evaluate((s) => {
          document.documentElement.style.fontSize = `${16 * s}px`;
        }, vp.fontScale);
      }

      // Flow A: Onboarding + Time Unknown check
      await auditScreen(page, `${vp.name}/FlowA-Onboarding`, findings);
      await page.getByPlaceholder('e.g. Aarav Sharma').fill('Lakshya');
      await page.getByRole('button', { name: /Continue/i }).click();
      // Check Time Unknown toggle if present
      const unknownBtn = page.getByRole('button', { name: /Unsure|Unknown|Approx/i }).first();
      if (await unknownBtn.isVisible().catch(() => false)) {
        await unknownBtn.click();
        await page.waitForTimeout(150);
        await auditScreen(page, `${vp.name}/FlowA-TimeUnknown`, findings);
        // Switch back to exact time
        const exactBtn = page.getByRole('button', { name: /Exact|Known/i }).first();
        if (await exactBtn.isVisible().catch(() => false)) await exactBtn.click();
      }
      await page.locator('input[type="date"]').fill('1997-06-09');
      await page.locator('input[type="time"]').first().fill('08:30');
      await page.getByRole('button', { name: /Continue/i }).click();
      await page.getByPlaceholder(/Search e\.g\. Nathdwara/i).fill('Nathdwara');
      await page.getByRole('button', { name: /Nathdwara/i }).first().click();
      await page.getByRole('button', { name: /Generate Kundli/i }).click();
      await page.waitForSelector('nav[aria-label="Primary Navigation"]', { timeout: 10000 });

      // Add second profile khushbu via Profile Vault
      await page.getByRole('button', { name: /Open Profile Vault/i }).click();
      await page.waitForTimeout(250);
      await auditScreen(page, `${vp.name}/FlowB-ProfileVault`, findings);
      await page.getByRole('button', { name: /Add family chart/i }).click();
      await completeIntake(page, 'khushbu', '1998-11-12', '14:15', 'Jaipur');

      // Switch back to Lakshya via Profile Vault
      await page.getByRole('button', { name: /Open Profile Vault/i }).click();
      await page.waitForTimeout(200);
      await page.getByRole('button', { name: /Lakshya/i }).first().click();
      await page.waitForTimeout(250);

      // Flow B: Today Tab + Samudrika + Kundli Match + EN/HI toggle
      await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: 'Today', exact: true }).click();
      await page.waitForTimeout(250);
      await auditScreen(page, `${vp.name}/FlowB-Today-EN`, findings);

      // Open Samudrika Scan Modal
      await page.getByRole('button', { name: /Samudrika Scan/i }).click();
      await page.waitForTimeout(250);
      const samText = await page.locator('body').innerText();
      if (!/On-device|Photo discarded|डिवाइस/i.test(samText)) {
        findings.push(`[${vp.name}/FlowB-Samudrika] Missing DPDP on-device photo discarded badge`);
      }
      await auditScreen(page, `${vp.name}/FlowB-SamudrikaModal`, findings);
      await page.keyboard.press('Escape');
      const closeSam = page.getByRole('button', { name: /Close/i }).first();
      if (await closeSam.isVisible().catch(() => false)) await closeSam.click();
      await page.waitForTimeout(200);

      // Open Kundli Match Modal
      await page.getByRole('button', { name: /Kundli Match/i }).click();
      await page.waitForTimeout(300);
      const matchText = await page.locator('body').innerText();
      if (!/Ashta Koota|Gun Milan/i.test(matchText)) {
        findings.push(`[${vp.name}/FlowB-Match] Ashta Koota Gun Milan not rendered`);
      }
      await auditScreen(page, `${vp.name}/FlowB-MatchModal`, findings);
      await page.keyboard.press('Escape');
      const closeMatch = page.getByRole('button', { name: /Close/i }).first();
      if (await closeMatch.isVisible().catch(() => false)) await closeMatch.click();
      await page.waitForTimeout(200);

      // Toggle EN -> HI and inspect Today
      await page.getByRole('button', { name: /Switch language to Hindi/i }).click();
      await page.waitForTimeout(200);
      await auditScreen(page, `${vp.name}/FlowB-Today-HI`, findings);
      await page.getByRole('button', { name: /Switch language to English/i }).click();
      await page.waitForTimeout(150);

      // Flow C: Kundli Tab (North/South + Vargas + Tap-to-Learn)
      await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: 'Kundli', exact: true }).click();
      await page.waitForTimeout(250);
      await auditScreen(page, `${vp.name}/FlowC-Kundli-North`, findings);
      const southBtn = page.getByRole('button', { name: /South Indian/i });
      if (await southBtn.isVisible().catch(() => false)) {
        await southBtn.click();
        await page.waitForTimeout(200);
        await auditScreen(page, `${vp.name}/FlowC-Kundli-South`, findings);
      }
      const planetsSub = page.getByRole('button', { name: 'Planets', exact: true });
      if (await planetsSub.isVisible().catch(() => false)) {
        await planetsSub.click();
        await page.waitForTimeout(200);
        await auditScreen(page, `${vp.name}/FlowC-Kundli-Planets`, findings);
      }
      const vargasSub = page.getByRole('button', { name: 'Vargas & Strength', exact: true });
      if (await vargasSub.isVisible().catch(() => false)) {
        await vargasSub.click();
        await page.waitForTimeout(200);
        await auditScreen(page, `${vp.name}/FlowC-Kundli-Vargas`, findings);
      }

      // Flow D: Rishi-1 Planetary Mentor + 5 queries + What-If + TraceDrawer
      await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: 'Rishi-1', exact: true }).click();
      await page.waitForTimeout(250);
      const askInput = page.getByPlaceholder(/Ask your chart anything|Ask Rishi-1/i);
      const testQueries = [
        'which is suitable for me Job or Business?',
        'when my marrige will happens?',
        'why i feels sick this month?',
        'why my mom is so upset to me for last 2 months?',
        'When will I succeed in my career and life?',
      ];
      if (vp.name === '360x800') {
        for (const q of testQueries) {
          await askInput.fill(q);
          await page.getByRole('button', { name: 'Send question' }).click();
          await page.waitForTimeout(600);
        }
        const rishiBody = await page.locator('main').innerText();
        if (rishiBody.includes('°') && !/Verified by Rishi-1/i.test(rishiBody)) {
          findings.push(`[${vp.name}/FlowD] Degree symbol leaked in main Rishi-1 prose`);
        }
        if (/favors patient skill-building/i.test(rishiBody)) {
          findings.push(`[${vp.name}/FlowD] Banned boilerplate leaked in Rishi-1 prose`);
        }
      } else {
        await askInput.fill('which is suitable for me Job or Business?');
        await page.getByRole('button', { name: 'Send question' }).click();
        await page.waitForTimeout(600);
      }
      await auditScreen(page, `${vp.name}/FlowD-Rishi1`, findings);

      const whatIfChip = page.locator('button', { hasText: /What if/i }).first();
      if (await whatIfChip.isVisible().catch(() => false)) {
        await whatIfChip.click();
        await page.waitForTimeout(550);
        await auditScreen(page, `${vp.name}/FlowD-WhatIf`, findings);
      }

      const traceBtn = page.locator('button', { hasText: /Verified by Rishi-1/i }).first();
      if (await traceBtn.isVisible().catch(() => false)) {
        await traceBtn.click();
        await page.waitForTimeout(250);
        await auditScreen(page, `${vp.name}/FlowD-TraceDrawer`, findings);
        const closeTrace = page.getByRole('button', { name: /Close Rishi-1 Trace/i });
        if (await closeTrace.isVisible().catch(() => false)) await closeTrace.click();
      }

      // Flow E: Timeline + Offline Resilience
      await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: 'Timeline', exact: true }).click();
      await page.waitForTimeout(250);
      await auditScreen(page, `${vp.name}/FlowE-Timeline`, findings);

      if (vp.name === '412x915') {
        await context.setOffline(true);
        for (const tabName of ['Today', 'Kundli', 'Rishi-1', 'Timeline']) {
          await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: tabName, exact: true }).click();
          await page.waitForTimeout(200);
          await auditScreen(page, `${vp.name}/FlowE-Offline-${tabName}`, findings);
        }
      }

      flowReport.push({ viewport: vp.name, status: 'completed' });
      await context.close();
    }
  } finally {
    await browser.close();
    try { process.kill(-server.pid); } catch {}
  }

  console.log('=== INSTITUTIONAL E2E AUDIT SUMMARY ===');
  console.log('Viewports Completed:', JSON.stringify(flowReport));
  console.log('External Network Requests:', externalRequests.length);
  console.log('Console/Page Errors:', consoleErrors.length);
  console.log('UI/Design/Geometry Findings:', findings.length);
  if (externalRequests.length > 0) console.log('External:', externalRequests);
  if (consoleErrors.length > 0) console.log('Errors:', consoleErrors);
  if (findings.length > 0) console.log('Findings:', JSON.stringify(findings, null, 2));

  if (externalRequests.length > 0 || consoleErrors.length > 0 || findings.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
