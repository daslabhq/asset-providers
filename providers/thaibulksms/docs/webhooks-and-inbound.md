# Live Webhooks — Inbound SMS & Delivery Reports

Daslab exposes three real-time webhook endpoints for ThaiBulkSMS, authenticated fail-closed with the per-account `webhook_secret` stored on your `thaibulksms/account` cell:

| Endpoint | Methods | Event Stream | Payload |
|---|---|---|---|
| `POST /webhooks/thaibulksms/inbound?account=<id>&secret=<secret>` | `POST` | `thaibulksms:sms.received:<account>` | `{ from, to, message, keyword, message_id, received_at }` |
| `POST\|GET /webhooks/thaibulksms/delivery?account=<id>&secret=<secret>` | `POST`, `GET` | `thaibulksms:sms.delivery:<account>` | `{ message_id, status, recipient, timestamp }` |
| `POST /webhooks/thaibulksms/line?account=<id>&secret=<secret>` | `POST` | `thaibulksms:line.event:<account>` | `{ event_id, timestamp, ... }` |

## Setup

1. Set a random `webhook_secret` on your `thaibulksms/account` cell in Daslab.
2. Call `thaibulksms_webhook_info` with your account asset id to copy the exact URLs.
3. Paste the **Delivery Report** URL onto your API Key at `https://dashboard.thaibulksms.com/developer-settings/` (requires Corporate SMS credits).
4. Paste the **Inbound SMS** URL onto your Incoming SMS app in ThaiBulkSMS Console (requires an Incoming SMS number/keyword add-on).

## Using Events in Automations & `await_event`

- **Subscribe to customer SMS replies:** subscribe a scene automation or Living Cell to `thaibulksms:sms.received` (or scoped `thaibulksms:sms.received:<account_id>`), optionally narrowed by CEL grader (e.g. `cel:payload.keyword == "CONFIRM"`).
- **Await a reply in CellScript:** park a plan on `await_event({ on: "thaibulksms:sms.received", match: { "payload.from": "+66812345678" }, within: "24h" })`.
- **Auto-fallback on failed delivery:** subscribe to `thaibulksms:sms.delivery` with `cel:payload.status == "FAILED"` to notify ops or retry on another channel.
