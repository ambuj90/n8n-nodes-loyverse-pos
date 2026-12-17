# n8n-nodes-loyverse-pos

An [n8n](https://n8n.io) community node for [Loyverse POS](https://loyverse.com). Use it to read receipts, items, variants, customers, stock levels and stores, and to create or update customers and set stock, from your n8n workflows.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Example workflows](#example-workflows) · [Compatibility](#compatibility) · [Resources](#resources)

## Installation

Follow the [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n docs. In n8n, go to **Settings → Community Nodes → Install** and enter:

```
n8n-nodes-loyverse-pos
```

## Credentials

The node uses a Loyverse **personal access token**.

1. Sign in to the Loyverse Back Office.
2. Go to **Integrations → Access tokens** and click **+ Add access token**.
3. Give it a name, optionally set an expiry date, and save.
4. In n8n, create a **Loyverse API** credential and paste the token.

The token gives full access to your Loyverse account, so store it only in n8n credentials and never in workflow fields.

## Operations

| Resource | Operations |
| --- | --- |
| Customer | Create, Get, Get Many, Update |
| Inventory | Get Many (stock levels), Set Stock |
| Item | Get, Get Many |
| Receipt | Get, Get Many |
| Store | Get, Get Many |
| Variant | Get, Get Many |

- **Get Many** supports **Return All** (follows Loyverse's cursor pagination) or a **Limit**, plus filters such as created/updated date ranges, store, IDs and SKU.
- **Customer → Update** reads the current customer first and sends the full record back with your changes, so fields you don't change are kept.
- **Inventory → Set Stock** replaces the stock level (`stock_after`); it does not add to it.
- **Pagination:** list operations request up to 250 records per page and follow Loyverse's `cursor`. If the API refuses that page size, the node falls back to 50 automatically.
- **Rate limits:** if Loyverse answers HTTP 429, the node waits (using `Retry-After` when sent) and retries up to 3 times.

## Example workflows

- **Daily sales to Google Sheets:** Schedule Trigger → Loyverse (Receipt → Get Many, Created After = start of yesterday) → Google Sheets.
- **Low-stock alert:** Schedule Trigger → Loyverse (Inventory → Get Many) → Filter (stock below your level) → Slack or email.
- **Sync new web sign-ups as customers:** Form or Webhook → Loyverse (Customer → Create).

## Compatibility

Built with the official n8n node starter (`@n8n/node-cli`). Requires Node.js 22 or later for development.

## Development

```bash
npm install
npm run build
npm run lint
node test/mock-run.js   # runs the node against a fake Loyverse API
npm run dev             # starts n8n locally with this node loaded
```

### Live checks against a real Loyverse account

`test/live-check.mjs` runs read-only requests against the real API (page size, pagination, empty results, auth errors, list keys). Keep the token in your shell only:

```bash
LOYVERSE_TOKEN=your_token node test/live-check.mjs
```

Never commit a token. `.env` files are git-ignored.

## Resources

- [Loyverse API reference](https://developer.loyverse.com/docs/)
- [Creating Loyverse API tokens](https://help.loyverse.com/help/loyverse-api)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)

## License

[MIT](LICENSE.md)
