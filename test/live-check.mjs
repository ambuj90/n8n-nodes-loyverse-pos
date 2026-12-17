// Live checks against the real Loyverse API. Read-only: it never creates or changes data.
//
// Usage (token stays in your shell, never in a file):
//   LOYVERSE_TOKEN=xxxx node test/live-check.mjs
//
// Tip: add at least 3 items in your Loyverse test account first, so pagination can be checked.

const BASE = 'https://api.loyverse.com/v1.0';
const token = process.env.LOYVERSE_TOKEN;
if (!token) {
	console.error('Set LOYVERSE_TOKEN in your shell first. Do not put it in any file.');
	process.exit(1);
}

let failures = 0;
const ok = (msg) => console.log(`  ok    ${msg}`);
const info = (msg) => console.log(`  info  ${msg}`);
const fail = (msg) => {
	failures++;
	console.log(`  FAIL  ${msg}`);
};

async function call(path, auth = token) {
	const res = await fetch(`${BASE}${path}`, {
		headers: { Authorization: `Bearer ${auth}`, Accept: 'application/json' },
	});
	let body = null;
	try {
		body = await res.json();
	} catch {
		body = null;
	}
	return { status: res.status, body, headers: res.headers };
}

console.log('\n1. Credential test (GET /merchant/)');
{
	const r = await call('/merchant/');
	if (r.status === 200) ok(`token works, merchant: ${r.body?.business_name ?? r.body?.id ?? '(no name)'}`);
	else fail(`expected 200, got ${r.status} ${JSON.stringify(r.body)}`);
}

console.log('\n2. Authentication error (bad token)');
{
	const r = await call('/merchant/', 'invalid-token-for-testing');
	if (r.status === 401) ok(`bad token gives 401: ${JSON.stringify(r.body)}`);
	else fail(`expected 401, got ${r.status} ${JSON.stringify(r.body)}`);
}

console.log('\n3. Page size');
let maxPage = 250;
{
	const r250 = await call('/items?limit=250');
	if (r250.status === 200) ok(`limit=250 accepted (${r250.body?.items?.length ?? 0} items returned)`);
	else {
		fail(`limit=250 refused: ${r250.status} ${JSON.stringify(r250.body)}  -> node will fall back to 50`);
		maxPage = 50;
	}
	const r251 = await call('/items?limit=251');
	info(`limit=251 -> HTTP ${r251.status}${r251.status !== 200 ? ' ' + JSON.stringify(r251.body) : ' (accepted or capped)'}`);
	const r1000 = await call('/items?limit=1000');
	info(`limit=1000 -> HTTP ${r1000.status}, ${r1000.body?.items?.length ?? 0} items`);
}

console.log('\n4. Multi-page pagination (limit=1, follow cursor)');
{
	const seen = new Set();
	let cursor;
	let pages = 0;
	do {
		const q = `/items?limit=1${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
		const r = await call(q);
		if (r.status !== 200) {
			fail(`page ${pages + 1} failed: ${r.status} ${JSON.stringify(r.body)}`);
			break;
		}
		pages++;
		for (const it of r.body.items ?? []) seen.add(it.id);
		cursor = r.body.cursor || undefined;
	} while (cursor && pages < 20);
	const all = await call(`/items?limit=${maxPage}`);
	const total = all.body?.items?.length ?? 0;
	if (pages >= 2 && seen.size === Math.min(total, 20)) ok(`${pages} pages, ${seen.size} unique items, no duplicates`);
	else if (pages < 2) info(`only ${pages} page(s): add at least 2 items to the test account to check this`);
	else fail(`pages=${pages}, unique=${seen.size}, items in one call=${total}`);
}

console.log('\n5. Empty result');
{
	const r = await call('/customers?email=' + encodeURIComponent('no-such-customer-check@example.com'));
	if (r.status === 200 && Array.isArray(r.body?.customers) && r.body.customers.length === 0)
		ok(`empty list returned as { customers: [] }${r.body.cursor ? ' (cursor present!)' : ''}`);
	else fail(`unexpected: ${r.status} ${JSON.stringify(r.body)}`);
}

console.log('\n6. Other list keys used by the node');
for (const [path, key] of [
	['/stores', 'stores'],
	['/variants?limit=5', 'variants'],
	['/receipts?limit=5', 'receipts'],
	['/inventory?limit=5', 'inventory_levels'],
	['/customers?limit=5', 'customers'],
]) {
	const r = await call(path);
	if (r.status === 200 && Array.isArray(r.body?.[key])) ok(`${path} -> "${key}" (${r.body[key].length})`);
	else fail(`${path}: expected array "${key}", got ${r.status} keys=${Object.keys(r.body ?? {})}`);
}

console.log('\n7. Not found error');
{
	const r = await call('/items/00000000-0000-0000-0000-000000000000');
	info(`missing item -> HTTP ${r.status} ${JSON.stringify(r.body)}`);
}

console.log('\n8. Rate-limit headers (informational)');
{
	const r = await call('/merchant/');
	const rl = [...r.headers.entries()].filter(([k]) => /rate|retry|limit/i.test(k));
	info(rl.length ? rl.map(([k, v]) => `${k}: ${v}`).join(', ') : 'no rate-limit headers sent');
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nAll live checks passed.');
process.exit(failures ? 1 : 0);
