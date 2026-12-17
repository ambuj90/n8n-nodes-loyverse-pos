// Runs the built node against a fake Loyverse API to check request building,
// cursor pagination, customer update merging and the stock update body.
// Usage: npm run build && node test/mock-run.js
const assert = require('node:assert/strict');
const { Loyverse } = require('../dist/nodes/Loyverse/Loyverse.node.js');

function makeContext(params, handler) {
	const calls = [];
	const ctx = {
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getNode: () => ({ name: 'Loyverse', type: 'loyverse', typeVersion: 1, parameters: {} }),
		continueOnFail: () => false,
		helpers: {
			httpRequestWithAuthentication: async (cred, opts) => {
				assert.equal(cred, 'loyverseApi');
				calls.push(opts);
				return handler(opts, calls.length);
			},
			returnJsonArray: (d) => (Array.isArray(d) ? d : [d]).map((json) => ({ json })),
			constructExecutionMetaData: (items, meta) =>
				items.map((it) => ({ ...it, pairedItem: meta.itemData })),
		},
	};
	return { ctx, calls };
}

async function run(params, handler) {
	const node = new Loyverse();
	const { ctx, calls } = makeContext(params, handler);
	const out = await node.execute.call(ctx);
	return { out: out[0].map((o) => o.json), calls };
}

(async () => {
	// 1. Receipts, return all: follows the cursor across 3 pages
	{
		const pages = [
			{ receipts: [{ receipt_number: '1-3' }, { receipt_number: '1-2' }], cursor: 'c2' },
			{ receipts: [{ receipt_number: '1-1' }], cursor: 'c3' },
			{ receipts: [{ receipt_number: '1-0' }] },
		];
		const { out, calls } = await run(
			{
				resource: 'receipt',
				operation: 'getAll',
				returnAll: true,
				filters: { store_id: 'S1', created_at_min: '2026-12-01T00:00:00.000Z', receipt_numbers: ' 1-1, 1-2 ,' },
			},
			(_o, n) => pages[n - 1],
		);
		assert.equal(out.length, 4);
		assert.equal(calls.length, 3);
		assert.equal(calls[0].url, 'https://api.loyverse.com/v1.0/receipts');
		assert.equal(calls[0].qs.limit, 250);
		assert.equal(calls[0].qs.cursor, undefined);
		assert.equal(calls[1].qs.cursor, 'c2');
		assert.equal(calls[2].qs.cursor, 'c3');
		assert.equal(calls[0].qs.receipt_numbers, '1-1,1-2');
		assert.equal(calls[0].qs.store_id, 'S1');
		console.log('ok  receipts getAll paginates with cursor');
	}

	// 2. Items with a limit: asks only for what it needs and stops early
	{
		const { out, calls } = await run(
			{ resource: 'item', operation: 'getAll', returnAll: false, limit: 3, filters: {} },
			() => ({ items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], cursor: 'next' }),
		);
		assert.equal(out.length, 3);
		assert.equal(calls.length, 1);
		assert.equal(calls[0].qs.limit, 3);
		console.log('ok  items getAll respects limit and stops');
	}

	// 3. Customer update keeps existing fields and only changes the given ones
	{
		const existing = { id: 'C1', name: 'Ravi', email: 'ravi@x.in', phone_number: '999', total_points: 50 };
		const { calls } = await run(
			{ resource: 'customer', operation: 'update', customerId: 'C1', updateFields: { email: 'new@x.in', note: '' } },
			(o) => (o.method === 'GET' ? existing : { ...existing, email: 'new@x.in' }),
		);
		assert.equal(calls.length, 2);
		assert.equal(calls[0].method, 'GET');
		assert.equal(calls[1].method, 'POST');
		assert.deepEqual(calls[1].body, { id: 'C1', name: 'Ravi', email: 'new@x.in', phone_number: '999' });
		console.log('ok  customer update merges with existing record');
	}

	// 4. Customer create sends name plus non-empty fields only
	{
		const { calls } = await run(
			{ resource: 'customer', operation: 'create', name: 'Asha', additionalFields: { email: 'a@x.in', city: '' } },
			() => ({ id: 'C9', name: 'Asha' }),
		);
		assert.deepEqual(calls[0].body, { email: 'a@x.in', name: 'Asha' });
		console.log('ok  customer create body');
	}

	// 5. Set stock body and output
	{
		const { out, calls } = await run(
			{ resource: 'inventory', operation: 'setStock', storeId: 'S1', variantId: 'V1', stockAfter: 12 },
			() => ({ inventory_levels: [{ variant_id: 'V1', store_id: 'S1', in_stock: 12 }] }),
		);
		assert.deepEqual(calls[0].body, { inventory_levels: [{ variant_id: 'V1', store_id: 'S1', stock_after: 12 }] });
		assert.equal(out[0].in_stock, 12);
		console.log('ok  inventory setStock');
	}

	// 6. Stores getAll is not paginated (no limit or cursor sent)
	{
		const { out, calls } = await run(
			{ resource: 'store', operation: 'getAll', returnAll: true, filters: {} },
			() => ({ stores: [{ id: 'S1', name: 'Main' }] }),
		);
		assert.equal(out.length, 1);
		assert.equal(calls[0].qs.limit, undefined);
		console.log('ok  stores getAll');
	}

	// 7. Update with no fields fails with a clear message
	{
		await assert.rejects(
			run({ resource: 'customer', operation: 'update', customerId: 'C1', updateFields: {} }, () => ({})),
			/at least one field/,
		);
		console.log('ok  customer update without fields is rejected');
	}

	const httpError = (status, headers = {}) =>
		Object.assign(new Error(`Request failed with status code ${status}`), {
			httpCode: String(status),
			response: { status, headers },
		});

	// 8. Empty list returns no items and makes one call
	{
		const { out, calls } = await run(
			{ resource: 'customer', operation: 'getAll', returnAll: true, filters: { email: 'none@x.in' } },
			() => ({ customers: [] }),
		);
		assert.equal(out.length, 0);
		assert.equal(calls.length, 1);
		assert.equal(calls[0].qs.email, 'none@x.in');
		console.log('ok  empty list');
	}

	// 9. HTTP 429 is retried (honours Retry-After), then succeeds
	{
		const { out, calls } = await run(
			{ resource: 'item', operation: 'get', itemId: 'I1' },
			(_o, n) => {
				if (n === 1) throw httpError(429, { 'retry-after': '1' });
				return { id: 'I1' };
			},
		);
		assert.equal(out[0].id, 'I1');
		assert.equal(calls.length, 2);
		console.log('ok  429 retried then succeeded');
	}

	// 10. If the API refuses limit=250 with HTTP 400, the node falls back to 50
	{
		const { out, calls } = await run(
			{ resource: 'item', operation: 'getAll', returnAll: true, filters: {} },
			(o) => {
				if (o.qs.limit > 50) throw httpError(400);
				return o.qs.cursor ? { items: [{ id: 'b' }] } : { items: [{ id: 'a' }], cursor: 'c2' };
			},
		);
		assert.equal(out.length, 2);
		assert.deepEqual(calls.map((c) => c.qs.limit), [250, 50, 50]);
		console.log('ok  page size falls back to 50 when 250 is refused');
	}

	// 11. Auth errors (401) are not retried and surface as an error
	{
		let n = 0;
		await assert.rejects(
			run({ resource: 'store', operation: 'getAll', returnAll: true, filters: {} }, () => {
				n++;
				throw httpError(401);
			}),
		);
		assert.equal(n, 1);
		console.log('ok  401 is not retried');
	}

	console.log('\nAll mock checks passed.');
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
