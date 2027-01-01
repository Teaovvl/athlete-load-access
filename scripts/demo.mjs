/**
 * Demonstration and measurements for Assignment 3.
 *
 * Usage: npm run build && npm run preview      (production build, port 4173)
 *        npm run demo                          (in another terminal)
 *
 * The script drives the real application in Chromium and
 *  1. signs in with each of the three roles and takes screenshots;
 *  2. opens every protected route with every role and records the result
 *     (access matrix = test of unauthorized access scenarios);
 *  3. records which JavaScript chunks each role downloads (lazy routes);
 *  4. measures the reactive search: keystrokes vs. requests (debounce),
 *     cancelled requests (switchMap), cache hits after "Back";
 *  5. measures fast switching between athletes (:athleteId parameter).
 * Results: docs/demo/results.json, screenshots: docs/screenshots/*.png
 *
 * The production build is used on purpose: React StrictMode runs every effect
 * twice in development, which would double the request counts.
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const BASE = process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : 'http://localhost:4173';
const SHOTS = 'docs/screenshots';
const RUNS = 10;

const ACCOUNTS = {
  admin: { email: 'admin@team.io', password: 'admin123' },
  manager: { email: 'coach@team.io', password: 'coach123' },
  user: { email: 'athlete@team.io', password: 'athlete123' },
};

/** Routes probed with every role; the athlete account belongs to athlete a4. */
const PROBES = [
  '/',
  '/athletes',
  '/athletes?risk=high&sort=acwr',
  '/athletes/a4',
  '/athletes/a4/load',
  '/athletes/a1',
  '/athletes/a1/sessions',
  '/sessions',
  '/sessions/new',
  '/sensor-log',
  '/settings/profile',
  '/settings/workload',
  '/settings/system',
  '/admin/users',
  '/admin/roles',
  '/admin/audit',
];

const ADMIN_CHUNKS = ['AdminLayout', 'UsersPage', 'UserDetailPage', 'RolesPage', 'AuditPage'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Wraps fetch() inside the page to log every API call and how it ended. */
const FETCH_PROBE = () => {
  window.__api = [];
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    const entry = { url, start: performance.now(), outcome: 'pending' };
    if (url.includes('/api/')) window.__api.push(entry);
    return original(input, init).then(
      (response) => {
        entry.outcome = `HTTP ${response.status}`;
        entry.end = performance.now();
        return response;
      },
      (error) => {
        entry.outcome = error?.name === 'AbortError' ? 'aborted' : 'error';
        entry.end = performance.now();
        throw error;
      },
    );
  };
};

async function newPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  await page.addInitScript(FETCH_PROBE);
  const scripts = new Set();
  page.on('response', (r) => {
    const url = r.url();
    if (url.endsWith('.js')) scripts.add(url.split('/').pop().replace(/-[\w-]{8}\.js$/, ''));
  });
  return { context, page, scripts };
}

async function login(page, role) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email').fill(ACCOUNTS[role].email);
  await page.getByLabel('Password').fill(ACCOUNTS[role].password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  await page.waitForLoadState('networkidle');
}

/** Signs in through the form without reloading the page (the mock server keeps its memory). */
async function formLogin(page, role, password = ACCOUNTS[role].password) {
  await page.getByLabel('Email').fill(ACCOUNTS[role].email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

async function logout(page) {
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.waitForURL(/\/login/);
}

/** Client-side navigation (keeps the store, like clicking a link). */
async function go(page, path) {
  await page.evaluate((p) => {
    window.history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
  await page.waitForLoadState('networkidle');
  await sleep(300);
}

async function classify(page, requested) {
  const url = new URL(page.url());
  if (url.pathname.startsWith('/login')) return 'login';
  if (await page.getByRole('heading', { name: 'Access denied' }).count()) return 'denied';
  if (await page.getByRole('heading', { name: 'Page not found' }).count()) return 'not found';
  const landed = url.pathname + url.search;
  return landed === requested ? 'allowed' : `redirect ${landed}`;
}

async function shot(page, name) {
  await sleep(500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const apiLog = (page) => page.evaluate(() => window.__api.map((e) => ({ url: e.url.replace(location.origin, ''), outcome: e.outcome })));
const resetApiLog = (page) => page.evaluate(() => (window.__api.length = 0));
const monitorText = (page) => page.locator('.request-monitor summary').innerText();

async function main() {
  await mkdir(SHOTS, { recursive: true });
  await mkdir('docs/demo', { recursive: true });
  const browser = await chromium.launch();
  const results = { base: BASE, date: new Date().toISOString(), access: {}, chunks: {}, search: {}, detail: {} };

  // ---------- login page ----------
  {
    const { context, page } = await newPage(browser);
    await page.goto(`${BASE}/login`);
    await shot(page, '01-login');
    // guest -> protected page
    await page.goto(`${BASE}/admin/users?role=manager`);
    await page.waitForURL(/\/login/);
    results.access.guest = { '/admin/users?role=manager': 'login' };
    await context.close();
  }

  // ---------- access matrix and chunks, per role ----------
  for (const role of ['user', 'manager', 'admin']) {
    const { context, page, scripts } = await newPage(browser);
    await login(page, role);
    results.access[role] = {};
    for (const path of PROBES) {
      await go(page, path);
      results.access[role][path] = await classify(page, path);
    }
    results.chunks[role] = {
      adminChunksDownloaded: ADMIN_CHUNKS.filter((c) => scripts.has(c)),
      totalChunks: scripts.size,
    };

    // screenshots of this role
    if (role === 'user') {
      await go(page, '/');
      await shot(page, 'user-01-start-own-profile');
      await go(page, '/athletes/a4/load');
      await page.waitForSelector('.recharts-wrapper');
      await shot(page, 'user-02-own-workload');
      await go(page, '/sessions');
      await shot(page, 'user-03-my-sessions');
      await go(page, '/athletes/a1');
      await shot(page, 'user-04-denied-other-athlete');
      await go(page, '/admin/users');
      await shot(page, 'user-05-denied-admin');
    }
    if (role === 'manager') {
      await go(page, '/');
      await page.waitForSelector('.recharts-wrapper');
      await shot(page, 'manager-01-dashboard');
      await go(page, '/athletes?position=Defender&sort=acwr');
      await page.waitForSelector('tbody tr');
      await page.locator('.request-monitor').evaluate((el) => (el.open = true));
      await shot(page, 'manager-02-athlete-search');
      await go(page, '/athletes/a4');
      await page.getByText('ACWR (server)').waitFor();
      await shot(page, 'manager-03-athlete-overview');
      await go(page, '/sessions?type=match');
      await shot(page, 'manager-04-sessions-filtered');
      const firstMatch = page.locator('tbody a').first();
      await firstMatch.click();
      await page.getByText('Sensor summary by participant').waitFor();
      await shot(page, 'manager-05-session-detail');
      await go(page, '/settings/workload');
      await shot(page, 'manager-06-settings-workload');
      await go(page, '/admin/users');
      await shot(page, 'manager-07-denied-admin');
    }
    if (role === 'admin') {
      // The mock server lives in the browser tab, so the attempts that should
      // appear in the audit log are made in this same tab, without a reload.
      await logout(page);
      await formLogin(page, 'user', 'wrong-password');
      await page.getByText('Invalid email or password').waitFor();
      await formLogin(page, 'user');
      await page.waitForURL(/\/athletes\/a4/);
      for (const path of ['/athletes/a1', '/admin/users', '/sensor-log']) await go(page, path);
      await page.evaluate(async () => {
        const token = JSON.parse(localStorage.getItem('alm:token'));
        await fetch('/api/sensor-log', { headers: { Authorization: `Bearer ${token}` } });
        await fetch('/api/athletes/a1', { headers: { Authorization: `Bearer ${token}` } });
      });
      await logout(page);
      await formLogin(page, 'admin');
      await page.waitForURL((url) => !url.pathname.startsWith('/login'));
      await page.evaluate(async () => {
        const token = JSON.parse(localStorage.getItem('alm:token'));
        const patch = (role) =>
          fetch('/api/admin/users/u5', {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ role }),
          });
        await patch('manager');
        await patch('user');
      });
      await go(page, '/admin/users');
      await page.waitForSelector('tbody tr');
      await shot(page, 'admin-01-users');
      await go(page, '/admin/users/u4');
      await page.getByText('Permissions of the selected role').waitFor();
      await shot(page, 'admin-02-user-role');
      await go(page, '/admin/roles');
      await shot(page, 'admin-03-permission-matrix');
      await go(page, '/admin/audit');
      await page.waitForSelector('tbody tr');
      await shot(page, 'admin-04-audit-log');
      await go(page, '/settings/system');
      await shot(page, 'admin-05-settings-system');
    }
    await context.close();
  }

  // ---------- reactive search ----------
  {
    const { context, page } = await newPage(browser);
    await login(page, 'manager');
    const runs = [];
    for (let run = 0; run < RUNS; run++) {
      // A reload empties the Redux store (and its cache): every run starts cold.
      await page.goto(`${BASE}/athletes`);
      await page.waitForLoadState('networkidle');
      await page.waitForSelector('tbody tr');
      const box = page.getByLabel('Search athletes');

      // A) fast typing: 5 keystrokes, 60 ms apart (faster than the 300 ms debounce)
      await box.fill('');
      await sleep(600);
      await resetApiLog(page);
      await box.pressSequentially('mason', { delay: 60 });
      await sleep(2500);
      const fast = (await apiLog(page)).filter((e) => e.url.includes('/athletes/search'));

      // B) slow typing with pauses longer than the debounce: each pause sends a
      //    request, the next keystroke cancels it if it has not answered yet.
      await box.fill('');
      await sleep(1800);
      await resetApiLog(page);
      for (const ch of ['d', 'a', 'n']) {
        await box.pressSequentially(ch);
        await sleep(380);
      }
      await sleep(2500);
      const slow = (await apiLog(page)).filter((e) => e.url.includes('/athletes/search'));
      const shown = await page.locator('tbody tr td:nth-child(2)').allInnerTexts();

      // C) open an athlete and come back: the list must come from the cache
      await page.locator('tbody a').first().click();
      await page.getByText('ACWR (server)').waitFor();
      await resetApiLog(page);
      const t0 = Date.now();
      await page.getByRole('link', { name: '← Back to the list' }).click();
      await page.waitForSelector('tbody tr');
      const backMs = Date.now() - t0;
      const back = (await apiLog(page)).filter((e) => e.url.includes('/athletes/search'));

      runs.push({
        fastTyping: { keystrokes: 5, requests: fast.length, outcomes: fast.map((e) => e.outcome) },
        slowTyping: {
          keystrokes: 3,
          requests: slow.length,
          aborted: slow.filter((e) => e.outcome === 'aborted').length,
          completed: slow.filter((e) => e.outcome.startsWith('HTTP')).length,
          finalUrl: new URL(page.url()).search,
          shownNames: shown,
        },
        backToList: { requests: back.length, ms: backMs },
      });
    }
    results.search.runs = runs;
    const sum = (f) => runs.reduce((s, r) => s + f(r), 0);
    results.search.summary = {
      runs: RUNS,
      fastTyping: { keystrokes: sum((r) => r.fastTyping.keystrokes), requests: sum((r) => r.fastTyping.requests) },
      slowTyping: {
        keystrokes: sum((r) => r.slowTyping.keystrokes),
        requests: sum((r) => r.slowTyping.requests),
        aborted: sum((r) => r.slowTyping.aborted),
        completed: sum((r) => r.slowTyping.completed),
        correctResultEveryRun: runs.every((r) => r.slowTyping.shownNames.join() === 'Daniel Kim'),
      },
      backToList: { requests: sum((r) => r.backToList.requests), medianMs: [...runs.map((r) => r.backToList.ms)].sort((a, b) => a - b)[Math.floor(RUNS / 2)] },
    };
    results.search.monitor = await monitorText(page);
    await context.close();
  }

  // ---------- switching the :athleteId parameter quickly ----------
  {
    const { context, page } = await newPage(browser);
    await login(page, 'manager');
    const runs = [];
    for (let run = 0; run < RUNS; run++) {
      await page.goto(`${BASE}/athletes/a${(run % 8) + 2}`);
      await page.getByText('ACWR (server)').waitFor();
      await resetApiLog(page);
      const next = page.getByRole('button', { name: 'Next →' });
      for (let i = 0; i < 4; i++) {
        await next.click();
        await sleep(100);
      }
      await sleep(2000);
      const log = (await apiLog(page)).filter((e) => /\/api\/athletes\/a\d+$/.test(e.url));
      runs.push({
        clicks: 4,
        requests: log.length,
        aborted: log.filter((e) => e.outcome === 'aborted').length,
        completed: log.filter((e) => e.outcome.startsWith('HTTP')).length,
        finalPath: new URL(page.url()).pathname,
        header: await page.locator('h1').first().innerText(),
      });
    }
    results.detail.runs = runs;
    results.detail.summary = {
      runs: RUNS,
      clicks: RUNS * 4,
      requests: runs.reduce((s, r) => s + r.requests, 0),
      aborted: runs.reduce((s, r) => s + r.aborted, 0),
      completed: runs.reduce((s, r) => s + r.completed, 0),
      headerMatchesUrlEveryRun: runs.every((r) => r.header.startsWith(`${r.finalPath.replace('/athletes/a', '')}.`)),
    };
    await context.close();
  }

  await browser.close();
  await writeFile('docs/demo/results.json', JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
