/* Pagination API smoke test — run with: node scripts/test-pagination.mjs */
const BASE = 'http://127.0.0.1:8000/api';

async function main() {
  // 1. Login
  const loginRes = await fetch(`${BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'password' }),
  });
  if (!loginRes.ok) throw new Error(`Login failed: ${loginRes.status}`);
  const { token } = await loginRes.json();
  const auth = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  console.log('✓ login OK');

  const get = async (path) => {
    const res = await fetch(`${BASE}${path}`, { headers: auth });
    const body = await res.json().catch(() => null);
    return { status: res.status, body };
  };

  const check = (label, cond, detail) => {
    console.log(`${cond ? '✓' : '✗ FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
    if (!cond) process.exitCode = 1;
  };

  // 2. Multi-page slicing: find an endpoint with >5 rows so page 2 is
  //    guaranteed non-empty; verify it returns exactly per_page records.
  const counts = {};
  for (const name of ['users', 'companies', 'company-info', 'about', 'services', 'impacts', 'faq', 'gallery', 'mission', 'vision', 'product-categories', 'products', 'contact-messages', 'testimonials']) {
    counts[name] = (await get(`/${name}?per_page=500`)).body?.meta?.total ?? 0;
  }
  const multiPage = Object.entries(counts).filter(([, n]) => n > 5).sort((a, b) => b[1] - a[1]);
  console.log('  row counts:', JSON.stringify(counts));
  let r;
  // Full-page slicing proof: the largest module, per_page = floor(total/2),
  // page 1 must return exactly per_page records.
  const [name, total] = multiPage[0] ?? ['vision', 6];
  const fullPagePer = Math.floor(counts[name] / 2);
  r = await get(`/${name}?page=1&per_page=${fullPagePer}`);
  check(`GET /${name}?page=1&per_page=${fullPagePer} returns exactly ${fullPagePer} records`,
    r.body?.data?.length === fullPagePer, `got ${r.body?.data?.length}`);
  let mm = r.body?.meta;
  check(`${name} page-1 meta (from=1, to=${fullPagePer}, last_page=${Math.ceil(counts[name] / fullPagePer)}, total=${counts[name]})`,
    mm?.from === 1 && mm?.to === fullPagePer && mm?.last_page === Math.ceil(counts[name] / fullPagePer) && mm?.total === counts[name],
    `last_page=${mm?.last_page} total=${mm?.total} from=${mm?.from} to=${mm?.to}`);
  r = await get(`/${name}?page=2&per_page=${fullPagePer}`);
  const expectedP2 = counts[name] - fullPagePer;
  check(`GET /${name}?page=2&per_page=${fullPagePer} returns exactly ${expectedP2} records`,
    r.body?.data?.length === expectedP2, `got ${r.body?.data?.length}`);
  mm = r.body?.meta;
  check(`${name} page-2 meta (current_page=2, from=${fullPagePer + 1}, to=${counts[name]})`,
    mm?.current_page === 2 && mm?.from === fullPagePer + 1 && mm?.to === counts[name],
    `current_page=${mm?.current_page} from=${mm?.from} to=${mm?.to}`);
  // Page 1 and page 2 must not overlap
  const ids1 = new Set((await get(`/${name}?page=1&per_page=${fullPagePer}`)).body.data.map((row) => Object.values(row)[0]));
  const ids2 = (await get(`/${name}?page=2&per_page=${fullPagePer}`)).body.data.map((row) => Object.values(row)[0]);
  check(`${name} page 1 & 2 rows do not overlap`, ids2.every((id) => !ids1.has(id)));

  // 2b. Users pagination with a per_page small enough for a 2nd page
  const userTotal = counts['users'];
  if (userTotal > 2) {
    const half = Math.ceil(userTotal / 2);
    r = await get(`/users?page=2&per_page=${half}`);
    check(`GET /users?page=2&per_page=${half} returns ${userTotal - half} records`,
      r.body?.data?.length === userTotal - half, `got ${r.body?.data?.length} (total=${userTotal})`);
    check(`users page-2 meta from=${half + 1} to=${userTotal}`,
      r.body?.meta?.from === half + 1 && r.body?.meta?.to === userTotal,
      `from=${r.body?.meta?.from} to=${r.body?.meta?.to}`);
  }

  // 3. Users default (no params) → per_page 10
  r = await get('/users');
  check('GET /users default per_page = 10', r.body?.meta?.per_page === 10, `got ${r.body?.meta?.per_page}`);
  check('GET /users default current_page = 1', r.body?.meta?.current_page === 1);
  check('GET /users data ≤ 10 rows', (r.body?.data?.length ?? 99) <= 10);

  // 4. Company filter scoping BEFORE pagination: pick a company id
  const companies = await get('/companies?per_page=5');
  check('GET /companies paginated', Array.isArray(companies.body?.data) && companies.body?.meta?.per_page === 5);
  const companyId = companies.body?.data?.[0]?.company_id;
  if (companyId !== undefined) {
    const scoped = await get(`/users?company_id=${companyId}&per_page=3`);
    check(`GET /users?company_id=${companyId} scoped+paginated`,
      scoped.status === 200 && Array.isArray(scoped.body?.data),
      `total=${scoped.body?.meta?.total}`);
    const allScoped = await get(`/users?company_id=${companyId}&per_page=500`);
    check('scoped total consistent with per_page=500 fetch',
      allScoped.body?.meta?.total === scoped.body?.meta?.total,
      `${allScoped.body?.meta?.total} vs ${scoped.body?.meta?.total}`);
  }

  // 5. Per-page cap: 1000 clamps to 500
  r = await get('/users?per_page=1000');
  check('per_page=1000 clamped to 500', r.body?.meta?.per_page === 500, `got ${r.body?.meta?.per_page}`);

  // 6. Invalid per_page falls back to 10
  r = await get('/users?per_page=abc');
  check('per_page=abc falls back to 10', r.body?.meta?.per_page === 10, `got ${r.body?.meta?.per_page}`);

  // 7. Page beyond last_page → empty data, no error
  const lastPage = (await get('/users?per_page=10')).body?.meta?.last_page ?? 1;
  r = await get(`/users?page=${lastPage + 5}&per_page=10`);
  check('page beyond last_page returns empty data', r.status === 200 && r.body?.data?.length === 0);

  // 8. Other endpoints return the same shape
  for (const [name, path] of [
    ['companies', '/companies?page=1&per_page=4'],
    ['company-info', '/company-info?page=1&per_page=4'],
    ['about', '/about?page=1&per_page=4'],
    ['services', '/services?page=1&per_page=4'],
    ['impacts', '/impacts?page=1&per_page=4'],
    ['faq', '/faq?page=1&per_page=4'],
    ['gallery', '/gallery?page=1&per_page=4'],
    ['mission', '/mission?page=1&per_page=4'],
    ['vision', '/vision?page=1&per_page=4'],
    ['product-categories', '/product-categories?page=1&per_page=4'],
    ['products', '/products?page=1&per_page=4'],
    ['contact-messages', '/contact-messages?page=1&per_page=4'],
    ['testimonials', '/testimonials?page=1&per_page=4'],
  ]) {
    r = await get(path);
    const ok = r.status === 200 && Array.isArray(r.body?.data)
      && r.body?.meta?.per_page === 4 && (r.body?.data?.length ?? 99) <= 4;
    check(`GET ${path}`, ok, `status=${r.status} rows=${r.body?.data?.length} meta=${JSON.stringify(r.body?.meta ?? null)}`);
  }

  console.log(process.exitCode ? '\nSOME CHECKS FAILED' : '\nALL CHECKS PASSED');
}

main().catch((err) => {
  console.error('Test error:', err.message);
  process.exit(1);
});
