---
title: Order-to-Cash, Dispatch & Service Workflows
summary: Standard read-verify-approve workflows across CRM, Sales, Inventory/Dispatch, Purchasing, Helpdesk, and Accounting.
---

# Order-to-Cash, Dispatch & Service Workflows

All read, discovery, aggregation, and chatter-read tools in this provider run
automatically (`readOnly: true`). Every state-mutating tool — creating or
updating records, confirming sales or purchase orders, validating deliveries,
posting invoices, invoking workflow methods, or posting a chatter note — pauses
for human approval (`requiresApproval: true`).

## Quoting, confirming, and dispatching an order

1. **Resolve the customer** with `odoo_list_partners` (or create one with
   `odoo_create_partner`).
2. **Resolve products & stock** with `odoo_list_products` → `odoo_get_product`
   (note `variant_ids[0]` for order line `product_id`) and
   `odoo_get_stock_levels` to check available inventory per warehouse.
3. **Draft and confirm the order** with `odoo_create_sales_order` →
   `odoo_confirm_sales_order` (`action_confirm`).
4. **Track dispatch & serial numbers** with `odoo_list_deliveries`
   (`direction: "outgoing"`, filter by `origin` such as `S00073`),
   `odoo_get_delivery` to inspect move lines and assigned lots/serials, and
   `odoo_validate_delivery` (`button_validate`) when ready to mark shipped.

## Equipment traceability & customer support

1. **Trace hardware by serial number** with `odoo_lookup_serial` — returns the
   matching `stock.lot`, on-hand stock, and warehouse/customer transfer history.
2. **Inspect full context before replying** with `odoo_list_messages` (chatter
   notes and emails on any record) and `odoo_list_activities` (scheduled and
   overdue follow-ups).
3. **Triage service tickets** with `odoo_list_tickets`, `odoo_get_ticket`,
   `odoo_create_ticket`, and `odoo_update_ticket`, and leave an internal audit
   trail via `odoo_post_note` (`mail.mt_note`, never emailed to customers).

## Purchasing & replenishment

1. **Aggregate pipeline or inventory rollups** in one fast server-side query
   with `odoo_read_group` (e.g. `model: "crm.lead"`, `groupby: ["stage_id"]`,
   `aggregates: ["__count", "expected_revenue:sum"]`).
2. **Replenish stock** with `odoo_create_purchase_order` →
   `odoo_confirm_purchase_order` (`button_confirm`), then track incoming
   warehouse receipts via `odoo_list_deliveries` (`direction: "incoming"`).

## Invoicing (or pairing with an external accounting system)

When accounting runs in Odoo, use `odoo_list_invoices` (`unpaid_only: true`),
`odoo_create_invoice`, and `odoo_post_invoice` (`action_post`). When statutory
accounting runs in another system (such as PEAK, Xero, or QuickBooks), match
records across both providers on customer/partner reference, order number, and
tax ID while running CRM, sales, inventory, and field service in Odoo.
