const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const OUT = process.env.OUT_DIR || null;
const errors = [];
const results = [];

async function step(name, fn) {
  const t = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t });
    console.log(`  ✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false, err: e.message.split('\n')[0] });
    console.log(`  ✗ ${name}: ${e.message.split('\n')[0]}`);
    if (global.__page) await closeAll(global.__page).catch(() => {});
  }
}

async function expectText(page, text, timeout = 6000) {
  await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
}

async function closeAll(page) {
  for (let i = 0; i < 4; i++) {
    if (!(await page.locator('.drawer, .modal').count())) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
  }
}

async function go(page, route) {
  await closeAll(page);
  await page.evaluate((r) => { window.location.hash = r; }, `#/${route}`);
  await page.waitForTimeout(450);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  global.__page = page;
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

  console.log('Boot & error state');
  await step('Injected load failure shows error state and recovers on retry', async () => {
    await page.goto(BASE + '?fail=1#/overview');
    await expectText(page, 'Unable to load command data');
    await page.getByRole('button', { name: 'Retry' }).click();
    await page.waitForSelector('.app', { timeout: 15000 });
  });

  await step('Command Center fits 1920x1080 without vertical scroll', async () => {
    await page.goto(BASE + '#/overview');
    await page.waitForSelector('.kpi');
    await page.waitForTimeout(800);
    const m = await page.evaluate(() => ({ doc: document.documentElement.scrollHeight, main: document.querySelector('.main').scrollHeight, mainClient: document.querySelector('.main').clientHeight, docW: document.documentElement.scrollWidth }));
    if (m.doc > 1080 || m.main > m.mainClient + 1 || m.docW > 1920) throw new Error(JSON.stringify(m));
  });

  console.log('Command Center drill-downs');
  const kpis = ['Global risk index', 'Managed endpoints', 'Critical exposures', 'Patch compliance', 'Active incidents', 'Lifecycle risk'];
  for (const k of kpis) {
    await step(`KPI drill-down: ${k}`, async () => {
      await page.locator('.kpi', { hasText: k }).click();
      await page.waitForSelector('.drawer .drawer-kicker:has-text("Drill-down")');
      await closeAll(page);
    });
  }
  await step('Nested drill: risk → band → endpoint → back', async () => {
    await page.locator('.kpi', { hasText: 'Global risk index' }).click();
    await page.locator('.drawer .bar-row', { hasText: 'Critical' }).first().click();
    await expectText(page, 'Critical risk endpoints');
    await page.locator('.drawer .list-item').first().click();
    await page.waitForSelector('.drawer .drawer-kicker:has-text("Endpoint")');
    await page.getByRole('button', { name: 'Back' }).click();
    await expectText(page, 'Critical risk endpoints');
    await closeAll(page);
  });
  await step('Trend day click opens daily snapshot', async () => {
    const box = await page.locator('.panel:has-text("Posture trend") svg rect[fill="transparent"]').boundingBox();
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4);
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, { steps: 4 });
    await page.waitForTimeout(150);
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await expectText(page, 'Daily snapshot');
    await closeAll(page);
  });
  await step('Radar blip opens detection', async () => {
    await page.locator('.panel:has-text("Cyber threat radar") .blip').first().click({ force: true });
    await page.waitForSelector('.drawer .drawer-kicker:has-text("Detection")');
    await closeAll(page);
  });
  await step('DP matrix cell opens server', async () => {
    await page.locator('.dp-cell').first().click();
    await page.waitForSelector('.drawer .drawer-kicker:has-text("Server")');
    await closeAll(page);
  });

  console.log('Command palette');
  await step('Ctrl+K search → endpoint', async () => {
    await page.keyboard.press('Control+k');
    await page.getByPlaceholder('Search hostname').fill('AUR-NYC-LT');
    await page.waitForTimeout(200);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.drawer .drawer-kicker:has-text("Endpoint")');
    await closeAll(page);
  });
  await step('Palette CVE search', async () => {
    await page.keyboard.press('Control+k');
    await page.getByPlaceholder('Search hostname').fill('29824');
    await page.waitForTimeout(200);
    await page.keyboard.press('Enter');
    await page.waitForSelector('.drawer h2:has-text("CVE-2025-29824")');
    await closeAll(page);
  });

  console.log('Threat radar & incident creation');
  await go(page, 'threats');
  await step('Filter + detection → create incident (ServiceNow simulated)', async () => {
    await page.locator('.chip', { hasText: 'Low' }).first().click();
    await page.locator('.feed-item').first().click();
    await page.getByRole('button', { name: 'Open incident' }).click();
    await page.getByRole('button', { name: 'Create & sync' }).click();
    await page.waitForSelector('.drawer .drawer-kicker:has-text("ServiceNow synced"), .drawer .drawer-kicker:has-text("ServiceNow error")', { timeout: 8000 });
    await closeAll(page);
  });
  await step('Heatmap cell drill-down', async () => {
    await page.locator('.heat-cell').nth(30).click();
    await expectText(page, 'Tactic ·');
    await closeAll(page);
  });

  console.log('Vulnerability intelligence');
  await go(page, 'vulns');
  await step('Search, open vuln, PowerShell script modal', async () => {
    await page.getByPlaceholder('CVE, title, product, CWE').fill('Follina');
    await page.waitForTimeout(300);
    await page.locator('.vt-row').first().click();
    await page.getByRole('button', { name: 'PowerShell remediation' }).click();
    await page.waitForSelector('.modal .code');
    const code = await page.locator('.modal pre').innerText();
    if (!code.includes('#Requires -Version 5.1') || !code.includes('ms-msdt')) throw new Error('script content unexpected');
    await closeAll(page);
  });
  await step('Create change request (simulated)', async () => {
    await page.locator('.vt-row').first().click();
    await page.getByRole('button', { name: 'Create change' }).click();
    await page.waitForSelector('.drawer button:has-text("CHG"), .toast:has-text("Change request failed")', { timeout: 6000 });
    await closeAll(page);
  });
  await step('Analyse with AI streams labelled simulated response', async () => {
    await page.getByPlaceholder('CVE, title, product, CWE').fill('');
    await page.locator('.vt-row').first().click();
    await page.getByRole('button', { name: 'Analyse with AI' }).click();
    await expectText(page, 'Simulated AI response', 8000);
    await page.waitForSelector('.msg.ai .bubble button:has-text("Copy")', { timeout: 15000 });
  });

  console.log('AI analyst');
  for (const label of ['Map our exposure', 'Recommend remediation', 'Verification steps', 'PowerShell remediation', 'Draft change request']) {
    await step(`Quick action: ${label}`, async () => {
      const n = await page.locator('.msg.ai').count();
      await page.locator('.chip', { hasText: label }).click();
      await page.waitForFunction((c) => document.querySelectorAll('.msg.ai').length > c, n, { timeout: 5000 });
      await page.waitForFunction((c) => document.querySelectorAll('.msg.ai .bubble button').length >= c + 1, n, { timeout: 20000 });
    });
  }
  await step('Free-text question routed to intent', async () => {
    const n = await page.locator('.msg.ai').count();
    await page.getByLabel('Ask the analyst').fill('Which servers are exposed?');
    await page.getByRole('button', { name: 'Ask' }).click();
    await page.waitForFunction((c) => document.querySelectorAll('.msg.ai').length > c, n, { timeout: 5000 });
    await expectText(page, 'Exposure map', 8000);
  });
  await step('Fleet prioritisation', async () => {
    await page.getByText('Fleet-wide prioritisation').click();
    await page.locator('.chip', { hasText: 'Prioritise fleet risk' }).click();
    await expectText(page, 'Fleet prioritisation', 8000);
  });

  console.log('Patch command center');
  await go(page, 'patch');
  await step('Filter failure code, select devices, retry deployments', async () => {
    await page.locator('.panel:has-text("Failure codes") .bar-row').first().click();
    await page.locator('.panel:has-text("Failure remediation workbench") .vt-row input[type=checkbox]').nth(0).check();
    await page.locator('.panel:has-text("Failure remediation workbench") .vt-row input[type=checkbox]').nth(1).check();
    await page.locator('.panel:has-text("Failure remediation workbench") button:has-text("Retry")').first().click();
    await expectText(page, 'Deployment retry finished', 12000);
  });
  await step('Fix script for error code', async () => {
    await page.locator('.panel:has-text("Failure remediation workbench") button:has-text("Fix script")').click();
    await page.waitForSelector('.modal .code');
    await page.getByRole('button', { name: /Stage via ConfigMgr/ }).click();
    await expectText(page, 'Script staged to Pilot ring', 5000);
    await closeAll(page);
  });
  await step('Deployment row drill-down', async () => {
    await page.locator('.panel:has-text("Active deployments") .vt-row').nth(2).click();
    await expectText(page, 'Deployment status');
    await closeAll(page);
  });

  console.log('Infrastructure');
  await go(page, 'infra');
  await step('Server drawer performance tab & script', async () => {
    await page.locator('.vt-row').first().click();
    await page.getByRole('tab', { name: 'Performance' }).click();
    await expectText(page, 'CPU & memory');
    await page.locator('.drawer-actions button').first().click();
    await page.waitForSelector('.modal .code');
    await closeAll(page);
  });
  await step('Distribution point redistribution', async () => {
    await page.getByRole('button', { name: 'Distribution points' }).click();
    await page.getByRole('button', { name: 'Next DP with failures' }).click();
    await page.getByRole('button', { name: 'Redistribute failed content' }).click();
    await expectText(page, 'redistribution complete', 6000);
    await closeAll(page);
  });
  await step('Lifecycle timeline drill', async () => {
    await page.getByRole('button', { name: 'Windows lifecycle' }).click();
    await page.locator('svg[aria-label="Windows lifecycle timeline"] g[style*="cursor"]').first().click();
    await page.waitForSelector('.drawer .drawer-kicker:has-text("Drill-down")');
    await closeAll(page);
  });

  console.log('Incident war room');
  await go(page, 'warroom');
  await step('Take ownership, add note, advance state', async () => {
    await page.locator('.lane', { hasText: 'New' }).locator('.inc-card').first().click();
    await page.getByRole('button', { name: 'Take ownership' }).click();
    await expectText(page, 'Ownership transferred', 6000);
    await page.getByLabel('Work note').fill('Containment validated by E2E.');
    await page.getByRole('button', { name: 'Add note' }).click();
    await expectText(page, 'Containment validated by E2E.', 6000);
    await page.getByRole('button', { name: /^Move to/ }).click();
    await page.waitForTimeout(1600);
    await closeAll(page);
  });
  await step('Drag card between lanes', async () => {
    const card = page.locator('.lane', { hasText: 'Assigned' }).locator('.inc-card').first();
    const title = (await card.locator('.t').innerText()).trim();
    await card.dragTo(page.locator('.lane', { hasText: 'Contained' }).locator('.lane-body'));
    await page.locator('.lane', { hasText: 'Contained' }).getByText(title).waitFor({ timeout: 5000 });
  });
  await step('Simulated ServiceNow outage produces sync error + retry', async () => {
    await page.getByRole('button', { name: 'Configure' }).click();
    await page.getByRole('switch', { name: /Simulate outage/ }).click();
    await closeAll(page);
    await page.locator('.lane', { hasText: 'In Progress' }).locator('.inc-card').first().click();
    await page.getByLabel('Priority').selectOption('P4');
    await expectText(page, 'Sync failed', 8000).catch(async () => { await expectText(page, 'sync failed', 4000); });
    await page.waitForSelector('.drawer button:has-text("Retry sync")', { timeout: 6000 });
    await closeAll(page);
    await page.getByRole('button', { name: 'Configure' }).click();
    await page.getByRole('switch', { name: /Simulate outage/ }).click();
    const log = await page.locator('.modal .list-item').count();
    if (!log) throw new Error('integration log empty');
    await closeAll(page);
  });
  await step('Create incident from war room', async () => {
    await page.getByRole('button', { name: 'New incident' }).click();
    await page.getByLabel('Short description').fill('E2E manual incident creation');
    await page.locator('.callout button:has-text("Assign")').click();
    await page.getByRole('button', { name: 'Create & sync' }).click();
    await page.waitForSelector('.drawer h2:has-text("E2E manual incident creation")', { timeout: 8000 });
    await closeAll(page);
  });

  console.log('Asset intelligence');
  await go(page, 'assets');
  await step('Filter + empty state + clear', async () => {
    await page.getByPlaceholder('Hostname, user, serial').fill('zzzz-no-match');
    await expectText(page, 'No endpoints match');
    await page.locator('.state button:has-text("Clear filters")').click();
    await page.waitForSelector('.vt-row');
  });
  await step('Open device, isolate, release, generate script', async () => {
    await page.getByLabel('Risk band').selectOption('Critical');
    await page.locator('.vt-row').first().click();
    await page.getByRole('button', { name: 'Isolate device' }).click();
    await page.waitForSelector('.drawer .badge:has-text("Isolated")', { timeout: 6000 });
    await page.getByRole('button', { name: 'Release isolation' }).click();
    await page.waitForSelector('.drawer .badge:has-text("Isolated")', { state: 'detached', timeout: 6000 });
    await page.getByRole('tab', { name: /Vulnerabilities/ }).click();
    await page.getByRole('tab', { name: /Patching/ }).click();
    await page.getByRole('tab', { name: /Activity/ }).click();
    await page.getByRole('button', { name: 'Remediation script' }).click();
    const code = await page.locator('.modal pre').innerText();
    if (!code.includes('Step 5/5')) throw new Error('device script incomplete');
    await closeAll(page);
  });
  await step('Virtualised table scroll to end', async () => {
    await page.getByLabel('Risk band').selectOption('all');
    await page.locator('.vt-body').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(250);
    if (!(await page.locator('.vt-row').count())) throw new Error('no rows rendered after scroll');
  });

  console.log('Button fuzz (every visible button on every module)');
  const routes = ['overview', 'threats', 'vulns', 'patch', 'ai', 'infra', 'warroom', 'assets'];
  let clicked = 0;
  for (const r of routes) {
    await go(page, r);
    const total = await page.locator('main button:visible').count();
    const before = errors.length;
    for (let i = 0; i < total; i++) {
      await go(page, r);
      const btn = page.locator('main button:visible').nth(i);
      if (!(await btn.count())) continue;
      if (await btn.isDisabled()) continue;
      await btn.click({ timeout: 1500 }).catch(() => {});
      clicked++;
      await page.waitForTimeout(140);
    }
    await step(`Fuzz ${r}: ${total} buttons without runtime errors`, async () => {
      if (errors.length > before) throw new Error(errors.slice(before).join(' | '));
    });
  }
  console.log(`  clicked ${clicked} buttons`);

  await step('Responsive: 390px mobile has no horizontal overflow', async () => {
    const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
    m.on('pageerror', (e) => errors.push(`mobile pageerror: ${e.message}`));
    for (const r of routes) {
      await m.goto(BASE + '#/' + r);
      await m.waitForSelector('.app', { timeout: 15000 });
      await m.waitForTimeout(500);
      const w = await m.evaluate(() => document.documentElement.scrollWidth);
      if (w > 392) throw new Error(`${r} scrollWidth ${w}`);
      if (OUT) await m.screenshot({ path: `${OUT}/mobile-${r}.png` });
    }
    await m.close();
  });

  await step('No runtime errors captured', async () => {
    if (errors.length) throw new Error(errors.slice(0, 5).join(' | '));
  });

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})();
