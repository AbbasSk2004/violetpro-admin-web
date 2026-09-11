/* UI row-number verification via Chrome DevTools Protocol (no deps).
 * Verifies:
 *   1. About page (pool wrapper) "#" column shows sequential 1,2,… not raw ids
 *   2. Users page now HAS a "#" column showing 1..10 (was missing entirely)
 *   3. Users page 2 continues at 11,12,13… (continuous counter formula)
 *   4. Dashboard "Latest Companies Info" also numbered 1..4 (client mode)
 * Run: node scripts/test-row-numbers.mjs  (needs Vite on 5173, Chrome CDP 9222) */
import { setTimeout as sleep } from 'node:timers/promises';

const APP = 'http://localhost:5173';
const CDP_HTTP = 'http://127.0.0.1:9222';
let msgId = 0;

async function newTab(url) {
  const res = await fetch(`${CDP_HTTP}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  return res.json();
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    ws.addEventListener('open', () => resolve({
      send(method, params = {}) {
        const id = ++msgId;
        ws.send(JSON.stringify({ id, method, params }));
        return new Promise((res2, rej2) => {
          pending.set(id, { res2, rej2 });
          setTimeout(() => { if (pending.has(id)) { pending.delete(id); rej2(new Error(`CDP timeout: ${method}`)); } }, 20000);
        });
      },
    }));
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res2, rej2 } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? rej2(new Error(msg.error.message)) : res2(msg.result);
      }
    });
    ws.addEventListener('error', (e) => reject(new Error(`WS error: ${e.message ?? 'unknown'}`)));
  });
}

async function main() {
  const tab = await newTab('about:blank');
  const cdp = await connect(tab.webSocketDebuggerUrl);
  const { send } = cdp;
  await send('Network.enable');
  await send('Page.enable');

  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`JS error: ${r.exceptionDetails.text}`);
    return r.result?.value;
  };
  const check = (label, cond, detail) => {
    console.log(`${cond ? '✓' : '✗ FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
    if (!cond) process.exitCode = 1;
  };
  const navigate = async (url) => {
    await send('Page.navigate', { url });
    await sleep(2500);
  };
  /** First-cell text of every data row, skipping state rows (Loading/empty). */
  const firstCells = () => evalJs(`(() => {
    const rows = [...document.querySelectorAll('.vp-table tbody tr')]
      .filter((tr) => !tr.querySelector('.vp-table-state'));
    return rows.map((tr) => tr.querySelector('td')?.textContent.trim() ?? '');
  })()`);

  // ── 0. Seed 8 temp users (page 2 of users will hold 11,12,13) ──
  const loginRes = await fetch('http://127.0.0.1:8000/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'password' }),
  });
  if (!loginRes.ok) throw new Error('API login failed');
  const { token } = await loginRes.json();
  const auth = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  const withRetry = async (path, init = {}) => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`http://127.0.0.1:8000${path}`, { ...init, headers: { ...auth, ...(init.headers ?? {}) } });
      if (res.status !== 429 || attempt >= 6) return res;
      await sleep(10000);
    }
  };
  let seeded = 0;
  for (let i = 1; i <= 8; i++) {
    const res = await withRetry('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `ui_rownum_test_${i}`, email: `ui_rownum_test_${i}@example.com`,
        password: 'password123', user_type: 'employee', status: true,
      }),
    });
    if (res.ok) { await res.json(); seeded += 1; }
  }
  console.log(`✓ seeded ${seeded} temporary users`);
  const cleanup = async () => {
    const list = await (await withRetry('/api/users?per_page=500')).json();
    const targets = (list.data ?? []).filter((u) => u.username.startsWith('ui_rownum_test_'));
    let deleted = 0;
    for (const u of targets) {
      if ((await withRetry(`/api/users/${u.users_id}`, { method: 'DELETE' })).ok) deleted += 1;
    }
    console.log(`✓ cleanup removed ${deleted}/${targets.length} temporary users`);
  };

  try {
    // ── 1. Login via the real form (or reuse persisted session) ──
    await navigate(`${APP}/login`);
    if ((await evalJs('location.pathname')) === '/login') {
      await evalJs(`(() => {
        const user = document.querySelector('input[name="username"]');
        const pass = document.querySelector('input[name="password"]');
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(user, 'admin');
        user.dispatchEvent(new Event('input', { bubbles: true }));
        setter.call(pass, 'password');
        pass.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await evalJs(`document.querySelector('button[type="submit"]').click()`);
      for (let i = 0; i < 30; i++) {
        await sleep(500);
        if ((await evalJs('location.pathname')) !== '/login') break;
      }
    } else {
      console.log('✓ already logged in (persisted session)');
    }
    check('logged in', (await evalJs('location.pathname')) !== '/login', await evalJs('location.pathname'));

    // ── 2. About page: sequential numbers, no raw ids ──
    await navigate(`${APP}/about`);
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      const cells = await firstCells();
      if (cells.length > 0 && !cells[0].includes('Loading') && cells[0] !== '') break;
    }
    let cells = await firstCells();
    const aboutHeaders = await evalJs(`[...document.querySelectorAll('.vp-table th')].map((th) => th.textContent.trim())`);
    check('About: first header is "#"', aboutHeaders[0] === '#', JSON.stringify(aboutHeaders.slice(0, 3)));
    const seq = (arr) => arr.every((v, i) => Number(v) === i + 1);
    check(`About: "#" shows sequential 1..${cells.length} (not raw ids)`, cells.length > 0 && seq(cells), JSON.stringify(cells));

    // ── 3. Users page: # column exists, 1..10 on page 1 ──
    await navigate(`${APP}/users`);
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      const c = await firstCells();
      if (c.length >= 5 && !c.includes('')) break;
    }
    cells = await firstCells();
    const usersHeaders = await evalJs(`[...document.querySelectorAll('.vp-table th')].map((th) => th.textContent.trim())`);
    check('Users: first header is "#"', usersHeaders[0] === '#', JSON.stringify(usersHeaders.slice(0, 3)));
    check(`Users: page 1 numbers 1..${cells.length} sequential`, cells.length >= 5 && seq(cells), JSON.stringify(cells));

    // ── 4. Users page 2: continues at 11,12,13… ──
    const nextBtn = await evalJs(`(() => {
      const btn = [...document.querySelectorAll('.vp-pagination button')].find((b) => b.textContent.trim() === 'Next');
      if (!btn || btn.disabled) return 'disabled-or-missing';
      btn.click();
      return 'clicked';
    })()`);
    check('Users: Next button clickable', nextBtn === 'clicked', String(nextBtn));
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      const c = await firstCells();
      const status = await evalJs(`document.querySelector('.vp-pagination-status')?.textContent.trim()`);
      if (status === '2 / 2' && c.length > 0 && !c.includes('')) break;
    }
    cells = await firstCells();
    const expected = cells.map((_, i) => String(10 + i + 1)); // offset 10 + idx + 1
    check(`Users: page 2 continues at ${expected[0]}, ${expected[1]}… (offset formula)`,
      cells.length > 0 && cells.every((v, i) => v === expected[i]),
      JSON.stringify(cells));

    // ── 5. Dashboard (client-mode table): numbered 1..4 ──
    await navigate(`${APP}/`);
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      const c = await firstCells();
      if (c.length > 0 && !c.includes('')) break;
    }
    cells = await firstCells();
    check(`Dashboard: latest-sites numbered 1..${cells.length}`, cells.length > 0 && seq(cells), JSON.stringify(cells));

    console.log(process.exitCode ? '\nSOME UI CHECKS FAILED' : '\nALL ROW-NUMBER CHECKS PASSED');
  } finally {
    await cleanup();
    await fetch(`${CDP_HTTP}/json/close/${tab.id}`).catch(() => {});
  }
  process.exit(process.exitCode ?? 0);
}

main().catch((err) => { console.error('UI test error:', err.message); process.exit(1); });
