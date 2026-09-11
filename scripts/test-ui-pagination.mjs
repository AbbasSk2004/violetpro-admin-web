/* UI pagination test via Chrome DevTools Protocol (no external deps).
 * Verifies: login → users page renders server-paginated table → changing
 * "Entries per page" and clicking "Next" fire network requests with the
 * right query params and update the table WITHOUT a full page reload.
 * Run: node scripts/test-ui-pagination.mjs */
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
    const events = [];
    ws.addEventListener('open', () => {
      resolve({
        ws,
        events,
        send(method, params = {}) {
          const id = ++msgId;
          ws.send(JSON.stringify({ id, method, params }));
          return new Promise((res2, rej2) => {
            pending.set(id, { res2, rej2, method });
            setTimeout(() => {
              if (pending.has(id)) {
                pending.delete(id);
                rej2(new Error(`CDP timeout: ${method}`));
              }
            }, 20000);
          });
        },
      });
    });
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res2, rej2 } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej2(new Error(`${msg.error.message} (${msg.error.data ?? ''})`));
        else res2(msg.result);
      } else if (msg.method) {
        events.push(msg);
      }
    });
    ws.addEventListener('error', (e) => reject(new Error(`WS error: ${e.message ?? 'unknown'}`)));
  });
}

async function main() {
  const tab = await newTab('about:blank');
  const cdp = await connect(tab.webSocketDebuggerUrl);
  const { send, events } = cdp;

  // Collect network requests
  await send('Network.enable');
  await send('Page.enable');
  const requests = [];
  events.push; // (events array is shared)

  // Hook Network.requestWillBeSent via polling the shared events array
  const originalPush = events.push.bind(events);
  // We simply poll events after actions instead of hooking push.

  const requestUrls = () =>
    events
      .filter((e) => e.method === 'Network.requestWillBeSent')
      .map((e) => e.params.request.url);

  const navigate = async (url) => {
    await send('Page.navigate', { url });
    // wait for load
    for (let i = 0; i < 60; i++) {
      await sleep(500);
      if (events.some((e) => e.method === 'Page.loadEventFired')) {
        // consume it
        const idx = events.findIndex((e) => e.method === 'Page.loadEventFired');
        events.splice(idx, 1);
        break;
      }
    }
    await sleep(800);
  };

  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) throw new Error(`JS error: ${r.exceptionDetails.text}`);
    return r.result?.value;
  };

  const check = (label, cond, detail) => {
    console.log(`${cond ? '✓' : '✗ FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
    if (!cond) process.exitCode = 1;
  };

  // ── 0. Seed temporary users so pagination has >10 rows (cleaned up at end) ──
  const loginRes = await fetch('http://127.0.0.1:8000/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'password' }),
  });
  if (!loginRes.ok) throw new Error('API login failed for seeding');
  const { token } = await loginRes.json();
  const apiAuth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' };

  let seeded = 0;
  for (let i = 1; i <= 8; i++) {
    const res = await fetch('http://127.0.0.1:8000/api/users', {
      method: 'POST',
      headers: apiAuth,
      body: JSON.stringify({
        username: `ui_pag_test_${i}`,
        email: `ui_pag_test_${i}@example.com`,
        password: 'password123',
        user_type: 'employee',
        status: true,
      }),
    });
    if (res.ok) { await res.json(); seeded += 1; }
  }
  console.log(`✓ seeded ${seeded} temporary users for pagination`);

  // Cleanup by username prefix (not by captured ids) so leftovers from a
  // previously crashed run are also removed. The app shares a 60/min
  // throttle bucket per user between the browser and this script, so every
  // request retries on 429 with a fresh login.
  const apiWithRetry = async (path, init = {}) => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`http://127.0.0.1:8000${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init.headers ?? {}) },
      });
      if (res.status !== 429 || attempt >= 6) return res;
      await sleep(10000);
    }
  };
  const cleanupSeed = async () => {
    const listRes = await apiWithRetry('/api/users?per_page=500');
    const list = await listRes.json().catch(() => ({ data: [] }));
    const targets = (list.data ?? []).filter((u) => u.username.startsWith('ui_pag_test_'));
    let deleted = 0;
    for (const u of targets) {
      const res = await apiWithRetry(`/api/users/${u.users_id}`, { method: 'DELETE' });
      if (res.ok) deleted += 1;
      else console.log(`  cleanup: DELETE ${u.users_id} → ${res.status}`);
    }
    console.log(`✓ cleanup removed ${deleted}/${targets.length} temporary users`);
  };

  // ── 1. Login via the real form (skip if a session already exists) ──
  await navigate(`${APP}/login`);
  await sleep(1500);
  if ((await evalJs('location.pathname')) === '/login') {
    const loginOk = await evalJs(`(() => {
      const user = document.querySelector('input[name="username"]');
      const pass = document.querySelector('input[name="password"]');
      if (!user || !pass) return 'no-form';
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(user, 'admin');
      user.dispatchEvent(new Event('input', { bubbles: true }));
      setter.call(pass, 'password');
      pass.dispatchEvent(new Event('input', { bubbles: true }));
      return 'ok';
    })()`);
    check('login form found', loginOk === 'ok', String(loginOk));

    await evalJs(`document.querySelector('button[type="submit"]').click()`);
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      if ((await evalJs('location.pathname')) !== '/login') break;
    }
  } else {
    console.log('✓ already logged in (persisted session)');
  }
  check('login redirected away from /login', (await evalJs('location.pathname')) !== '/login',
    await evalJs('location.pathname'));

  // ── 2. Users page: server-paginated table renders (wait for data, not
  // the loading placeholder — total must appear in the footer) ──
  await navigate(`${APP}/users`);
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    const footer = await evalJs(`document.querySelector('.vp-table-footer')?.textContent ?? ''`);
    if (/Showing 1 to \d+ of \d+ entries/.test(footer) && !footer.includes('of 0 ')) break;
  }
  await sleep(500);
  const usersInfo = await evalJs(`(() => {
    const footer = document.querySelector('.vp-table-footer');
    const showing = footer ? footer.textContent : '';
    const rows = document.querySelectorAll('.vp-table tbody tr').length;
    const select = footer ? footer.querySelector('select') : null;
    return { showing, rows, hasSelect: Boolean(select), selectValue: select ? select.value : null };
  })()`);
  check('users table renders rows', usersInfo.rows > 0, `rows=${usersInfo.rows}`);
  check('users footer has "Entries per page" dropdown', usersInfo.hasSelect);
  check('users footer shows "Showing 1 to N of N entries"',
    /Showing 1 to \d+ of \d+ entries/.test(usersInfo.showing), usersInfo.showing);

  // ── 3. Change per-page → new network request, no full reload ──
  const navCountBefore = await evalJs('performance.getEntriesByType("navigation").length');
  const marker = await evalJs(`(() => { window.__paginationTest = 'alive'; return window.__paginationTest; })()`);

  // Select per-page = 25 (13 seeded+real users fit on one page then)
  await evalJs(`(() => {
    const select = document.querySelector('.vp-table-footer select');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(select, '25');
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(1500);

  const perPageRequests = requestUrls().filter((u) => u.includes('/api/users'));
  check('per-page change fired /api/users?per_page=25', perPageRequests.some((u) => u.includes('per_page=25')),
    perPageRequests.at(-1));
  check('no full page reload after per-page change',
    (await evalJs('performance.getEntriesByType("navigation").length')) === navCountBefore
      && (await evalJs('window.__paginationTest')) === marker);
  const showing25 = await evalJs(`document.querySelector('.vp-table-footer').textContent`);
  check('footer reflects per_page=25 (all rows, one page)',
    /Showing 1 to 13 of 13 entries/.test(showing25), showing25);

  // ── 4. Back to per_page=10 → two pages; Next fires a page=2 request ──
  await evalJs(`(() => {
    const select = document.querySelector('.vp-table-footer select');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(select, '10');
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(1500);

  const navBtnState = await evalJs(`(() => {
    const btns = [...document.querySelectorAll('.vp-pagination button')];
    const next = btns.find((b) => b.textContent.trim() === 'Next');
    const status = document.querySelector('.vp-pagination-status')?.textContent.trim();
    return { hasNext: Boolean(next), nextDisabled: next ? next.disabled : null, status };
  })()`);
  check('per_page=10 shows "1 / 2" pagination status', navBtnState.status === '1 / 2', navBtnState.status);
  check('Next button enabled', navBtnState.nextDisabled === false);

  await evalJs(`(() => {
    const btns = [...document.querySelectorAll('.vp-pagination button')];
    btns.find((b) => b.textContent.trim() === 'Next').click();
  })()`);
  await sleep(1500);

  const page2Requests = requestUrls().filter((u) => u.includes('/api/users'));
  check('Next click fired /api/users?page=2&per_page=10',
    page2Requests.some((u) => /[?&]page=2/.test(u) && /[?&]per_page=10/.test(u)),
    page2Requests.at(-1));
  const status2 = await evalJs(`document.querySelector('.vp-pagination-status')?.textContent.trim()`);
  check('pagination status advanced to "2 / 2"', status2 === '2 / 2', status2);
  const showing2 = await evalJs(`document.querySelector('.vp-table-footer').textContent`);
  check('footer shows "Showing 11 to 13 of 13 entries"', /Showing 11 to 13 of 13 entries/.test(showing2), showing2);
  const rowsOnPage2 = await evalJs(`document.querySelectorAll('.vp-table tbody tr').length`);
  check('page 2 renders exactly 3 rows', rowsOnPage2 === 3, `rows=${rowsOnPage2}`);

  // marker still alive → SPA navigation, no reload
  check('still no full page reload (SPA intact)',
    (await evalJs('window.__paginationTest')) === marker);

  // ── 5. Previous button goes back to page 1 ──
  await evalJs(`(() => {
    const btns = [...document.querySelectorAll('.vp-pagination button')];
    btns.find((b) => b.textContent.trim() === 'Previous').click();
  })()`);
  await sleep(1500);
  const status3 = await evalJs(`document.querySelector('.vp-pagination-status')?.textContent.trim()`);
  check('Previous click returns to "1 / 2"', status3 === '1 / 2', status3);
  const prevRequest = requestUrls().filter((u) => /[?&]page=1&/.test(u) && u.includes('/api/users')).at(-1);
  check('Previous click fired a page=1 request', Boolean(prevRequest), prevRequest);

  console.log(process.exitCode ? '\nSOME UI CHECKS FAILED' : '\nALL UI CHECKS PASSED');

  // cleanup seeded users, close tab
  await cleanupSeed();
  await fetch(`${CDP_HTTP}/json/close/${tab.id}`).catch(() => {});
  process.exit(process.exitCode ?? 0);
}

main().catch(async (err) => {
  console.error('UI test error:', err.message);
  process.exit(1);
});
