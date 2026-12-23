---
title: Odoo ORM, Domains & Custom Models
summary: How Odoo models, Polish-notation domains, relational fields, and Studio x_* extensions work.
---

# Odoo ORM, Domains & Custom Models

Every app in Odoo — Contacts, Sales, Invoicing, Inventory, Purchase,
Manufacturing, CRM, Projects, Helpdesk, HR, and Odoo Studio — sits on one
uniform ORM. The typed tools cover the six everyday entities (`res.partner`,
`product.template`, `sale.order`, `account.move`, `crm.lead`, `project.task`),
and the generic tools (`odoo_list_models`, `odoo_describe_model`,
`odoo_search_read`, `odoo_count`, `odoo_create_record`, `odoo_update_record`,
`odoo_call_method`, `odoo_post_note`) reach everything else.

## Discovering custom apps and Studio fields

Odoo tenants heavily customize schemas with Odoo Studio (`x_*` models and
`x_studio_*` fields) and install different subsets of apps.

1. Call `odoo_list_models` (pass `custom_only: true` for Studio models, or
   `search: "mrp"` for manufacturing).
2. Call `odoo_describe_model` with the model name to inspect field names,
   types, required flags, selection options, and target relations before
   writing a query or mutation.
3. Always pass an explicit `fields` array to `odoo_search_read` — omitting
   `fields` asks Odoo to serialize every computed field on the model.

## Domain syntax (Polish prefix notation)

An Odoo domain is a JSON array of `[field, operator, value]` triples joined
by implicit `AND`. Prefix operators (`"&"`, `"|"`, `"!"`) apply to the
immediately following operands:

```json
[
  ["state", "=", "posted"],
  ["payment_state", "in", ["not_paid", "partial"]],
  "|",
  ["partner_id.name", "ilike", "acme"],
  ["ref", "ilike", "PO-2026"]
]
```

Common operators: `=`, `!=`, `>`, `>=`, `<`, `<=`, `ilike` (case-insensitive
substring), `in`, `not in`, `child_of`.

## Value conventions to watch for

- **Empty values are `false`**, not `null` or `""`.
- **Many2one fields** return `[id, "Display Name"]` (e.g. `[10, "Acme Corporation"]`)
  when reading, and take a plain numeric `id` (or `false` to clear) when writing.
- **One2many / Many2many writes** use Odoo command tuples:
  - `[0, 0, { ...vals }]` — create a new linked line
  - `[1, id, { ...vals }]` — update an existing line
  - `[2, id, 0]` — delete a linked line
  - `[4, id, 0]` — link an existing record
  - `[6, 0, [id1, id2]]` — replace the full linked set
- **Products vs. Variants:** `product.template` is the catalog item shown in
  Odoo's product list; `sale.order.line.product_id` expects the
  `product.product` **variant** ID. Call `odoo_get_product` to read
  `variant_ids` before creating a sales order line.
