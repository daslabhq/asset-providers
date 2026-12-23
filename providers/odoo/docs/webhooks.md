---
title: Real-Time Webhooks & Event Streams
summary: Trigger scenes and Blueprints in real time from Odoo Automated Actions (Odoo 17–20+)
---

# Real-Time Webhooks & Event Streams

Odoo 17+ natively sends real-time JSON webhooks through **Automation Rules** (`base.automation` + `ir.actions.server` with `state = "webhook"`). Daslab receives these events on `POST /webhooks/odoo/events` and routes them straight into your scene's event stream.

## Blueprint Subscriptions (Auto-Provisioned)

When a Blueprint subscribes to an Odoo stream, Daslab automatically mints a per-account webhook secret and creates (or adopts) the corresponding Odoo Automation Rule on your connected `odoo/account`:

```json
{
  "id": "on-sales-order-confirmed",
  "on": "odoo:record:sale.order",
  "graders": ["cel:payload.state == \"sale\""],
  "run": {
    "prompt": "A sales order was confirmed in Odoo. Check stock availability and prepare dispatch."
  }
}
```

Supported stream patterns:

| Pattern | Matches |
|---|---|
| `odoo:record:sale.order` | Any create/update on `sale.order` (auto-provisions webhook rule) |
| `odoo:record:stock.picking` | Warehouse receipts, deliveries, and transfers |
| `odoo:record:crm.lead` | New leads and pipeline stage transitions |
| `odoo:record:helpdesk.ticket` | Support tickets created or moved across stages |
| `odoo:record:account.move` | Invoices and vendor bills |
| `odoo:record:purchase.order` | RFQs and confirmed purchase orders |
| `odoo:record:project.task` | Project and field-service tasks |
| `odoo` | Every Odoo webhook event for the connected account |

## Managing Webhooks via Tools

You can also inspect, create, or remove Odoo webhook rules directly from any scene:

- `odoo_list_webhooks` — lists active `base.automation` webhook rules and their target URLs.
- `odoo_create_webhook` — creates an Odoo Automation Rule + webhook action with an optional `filter_domain` and curated payload `fields`, returning Odoo's live `sample_payload`.
- `odoo_delete_webhook` — archives (`archive_only: true`) or deletes an automation rule.

## Endpoint & Authentication

```
POST https://daslab.run/webhooks/odoo/events?account=<odoo_account_cell_id>&secret=<webhook_secret>
```

- Because Odoo's built-in webhook action sends JSON without custom HMAC headers, authentication uses the unguessable per-account `webhook_secret` stored on the `odoo/account` cell (verified in constant time, fail-closed).
- Duplicate deliveries with the same record payload hash are deduplicated automatically, while every distinct state change (`draft` → `sale` → `done`) triggers cleanly.

## Prerequisites in Odoo

- **Odoo 17, 18, 19, or 20+** (Online, Odoo.sh, or Self-Hosted).
- The **Automation Rules** (`base_automation`) module installed (included by default in Odoo Enterprise / Online; installable in Odoo Community).
- API user needs permission to read/write `base.automation` and `ir.actions.server` for automatic provisioning (otherwise configure the Automation Rule manually in **Settings → Technical → Automation → Automation Rules** pointing at the URL above).
