import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = 4174;
const URL = `http://127.0.0.1:${PORT}/`;
const VIEWPORTS = [
  { name: '360x800', width: 360, height: 800, fontScale: 1.0 },
  { name: '412x915', width: 412, height: 915, fontScale: 1.0 },
  { name: '360x800_1.25x_font', width: 360, height: 800, fontScale: 1.25 },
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

async function checkLayout(page, label, anomalies) {
  const res = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
    const clippedPills = [];
    for (const el of document.querySelectorAll('.tv-pill, button')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (el.scrollWidth > el.clientWidth + 4 && getComputedStyle(el).overflowX !== 'visible') {
        const txt = (el.innerText || '').trim().slice(0, 40);
        if (txt) clippedPills.push({ txt, sw: el.scrollWidth, cw: el.clientWidth });
      }
      if (r.right > window.innerWidth + 2) {
        const txt = (el.innerText || '').trim().slice(0, 40);
        if (txt) clippedPills.push({ txt, right: Math.round(r.right), vw: window.innerWidth });
      }
    }
    return { docOverflow, clippedPills };
  });
  if (res.docOverflow > 1) {
    anomalies.push(`[${label}] Horizontal overflow: ${res.docOverflow}px`);
  }
  if (res.clippedPills.length > 0) {
    anomalies.push(`[${label}] Clipped/overflowing pills/buttons: ${JSON.stringify(res.clippedPills.slice(0, 4))}`);
  }
}

async function addProfile(page, name, date, time, cityQuery) {
  await page.getByPlaceholder('e.g. Aarav Sharma').fill(name);
  await page.getByRole('button', { name: /Continue|आगे बढ़ें/i }).click();
  await page.locator('input[type="date"]').fill(date);
  await page.locator('input[type="time"]').first().fill(time);
  await page.getByRole('button', { name: /Continue|आगे बढ़ें/i }).click();
  await page.getByPlaceholder(/Search e\.g\. Nathdwara/i).fill(cityQuery);
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: new RegExp(cityQuery, 'i') }).first().click();
  await page.getByRole('button', { name: /Generate Kundli|कुंडली बनाएं/i }).click();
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
  const anomalies = [];
  const consoleErrors = [];
  const externalRequests = [];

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
          externalRequests.push(`[${vp.name}] external request: ${u}`);
        }
      });

      await page.goto(URL, { waitUntil: 'networkidle' });
      if (vp.fontScale !== 1.0) {
        await page.evaluate((scale) => {
          document.documentElement.style.fontSize = `${16 * scale}px`;
        }, vp.fontScale);
      }

      // Verify zero-login / zero-paywall onboarding
      await checkLayout(page, `${vp.name}/onboarding`, anomalies);
      await addProfile(page, 'Lakshya', '1997-06-09', '08:30', 'Nathdwara');
      await checkLayout(page, `${vp.name}/today`, anomalies);

      // Verify Kundli tab (North/South toggle)
      await page.getByRole('button', { name: 'Kundli', exact: true }).click();
      await page.waitForTimeout(350);
      await checkLayout(page, `${vp.name}/kundli`, anomalies);

      const southBtn = page.getByRole('button', { name: /South Indian/i });
      if (await southBtn.isVisible().catch(() => false)) {
        await southBtn.click();
        await page.waitForTimeout(200);
        await checkLayout(page, `${vp.name}/kundli-south`, anomalies);
      }

      // Verify Rishi-1 tab + binary choice + What-If + Trace Drawer
      await page.getByRole('button', { name: 'Rishi-1', exact: true }).click();
      await page.waitForTimeout(350);
      await checkLayout(page, `${vp.name}/rishi1`, anomalies);

      const input = page.getByPlaceholder(/Ask Rishi-1/i);
      await input.fill('Which is suitable for me Job or Business?');
      await page.getByRole('button', { name: 'Send question' }).click();
      await page.waitForTimeout(700);
      await checkLayout(page, `${vp.name}/rishi1-reply`, anomalies);

      const whatIfChip = page.locator('button', { hasText: /What if/i }).first();
      if (await whatIfChip.isVisible().catch(() => false)) {
        await whatIfChip.click();
        await page.waitForTimeout(600);
        await checkLayout(page, `${vp.name}/rishi1-whatif`, anomalies);
      }

      const traceBtn = page.locator('button', { hasText: /Verified by Rishi-1/i }).first();
      if (await traceBtn.isVisible().catch(() => false)) {
        await traceBtn.click();
        await page.waitForTimeout(300);
        await checkLayout(page, `${vp.name}/trace-drawer`, anomalies);
        const closeTrace = page.getByRole('button', { name: /Close Rishi-1 Trace/i });
        if (await closeTrace.isVisible().catch(() => false)) {
          await closeTrace.click();
        } else {
          await page.keyboard.press('Escape');
        }
      }

      // Verify Timeline tab
      await page.getByRole('button', { name: 'Timeline', exact: true }).click();
      await page.waitForTimeout(350);
      await checkLayout(page, `${vp.name}/timeline`, anomalies);

      // Verify Offline Airplane Mode on 412x915
      if (vp.name === '412x915') {
        await context.setOffline(true);
        await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: 'Today', exact: true }).click();
        await page.waitForTimeout(250);
        await checkLayout(page, `${vp.name}/offline-today`, anomalies);
      }

      await context.close();
    }
  } finally {
    await browser.close();
    try { process.kill(-server.pid); } catch {}
  }

  console.log('=== TARAVEDA RELEASE GATE REPORT ===');
  console.log('External Network Requests:', externalRequests.length);
  console.log('Console/Page Errors:', consoleErrors.length);
  console.log('Layout/Viewport Anomalies:', anomalies.length);
  if (externalRequests.length > 0) console.log('External:', externalRequests);
  if (consoleErrors.length > 0) console.log('Errors:', consoleErrors);
  if (anomalies.length > 0) console.log('Anomalies:', anomalies);

  if (externalRequests.length > 0 || consoleErrors.length > 0 || anomalies.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
