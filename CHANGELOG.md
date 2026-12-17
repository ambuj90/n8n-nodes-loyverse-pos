# Changelog

## 0.1.0

- First version of the Loyverse node.
- Loyverse API credential (personal access token) with a connection test.
- Customer: create, get, get many, update (keeps unchanged fields).
- Inventory: get many stock levels, set stock.
- Item, Receipt, Store, Variant: get and get many.
- Cursor pagination with Return All / Limit on all list operations (250 per page, falls back to 50 if refused).
- Retries HTTP 429 up to 3 times, honouring Retry-After.
- Mock tests (`test/mock-run.js`) and read-only live checks (`test/live-check.mjs`).
