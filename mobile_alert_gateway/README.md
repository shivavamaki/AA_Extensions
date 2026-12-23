# BKN LINE alert gateway

The existing Cloudflare Worker `bkn-mobile-alert-gateway` is now a LINE-only webhook and private acknowledgement bridge. The public mobile receiver was retired. Previous device registrations and pending push jobs are revoked by `0003_retire_mobile_receivers.sql`; the old tables remain for retention and audit.

## Routes

- `POST /line/webhook` verifies the raw LINE request signature, pairs the approved group, records acknowledgement button actions, and replies only to explicit self-mentions in that group.
- `POST /bridge/line-pair` creates a ten-minute pairing code.
- `GET /bridge/line-state` returns the linked group and first acknowledgement times.
- `POST /bridge/heartbeat` records server connectivity.
- `GET /api/health` reports gateway readiness. Prior mobile routes return HTTP 410.

All bridge endpoints require `ALERT_BRIDGE_SECRET`. The webhook uses `LINE_CHANNEL_SECRET` and the configured `LINE_CHANNEL_ID`. Ordinary group conversation and user identities are discarded. No patient or staff account details are sent through the bridge.

## Deployment

The Worker and D1 database already exist. Use a local checkout with `npm ci`, then `npm test`, `npx wrangler d1 migrations apply bkn-mobile-alert-gateway --remote`, and `npx wrangler deploy`. Retain the existing D1 binding and Worker secrets. The deployed HTTPS webhook is `https://bkn-mobile-alert-gateway.bknpharmacy555-fa7.workers.dev/line/webhook`.

For LINE setup and server use, see [Alert Center technical setup](../pharmacy_server/docs/pharmacy-alerts.md).
