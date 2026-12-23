---
title: Connecting Odoo
summary: Generate an API key in Odoo and connect Odoo 19+ (JSON-2) or Odoo 14–18 (JSON-RPC).
---

# Connecting Odoo

Odoo exposes its full ORM over HTTP. This provider supports both the modern
**JSON-2 API** introduced in Odoo 19 and the classic **JSON-RPC** endpoint
used across Odoo 14–20, selecting the right protocol from your account fields.

## Generating an API key

Create a dedicated integration user rather than reusing a personal admin login
— every API key inherits the exact access rights and record rules of the user
who created it.

1. Sign in to Odoo as the integration user.
2. Click your avatar in the top-right corner and open **My Profile** (or **Preferences**).
3. Switch to the **Account Security** tab.
4. Under **API Keys**, click **New API Key**, enter a label such as `Daslab`,
   and confirm your password.
5. Copy the generated key immediately — Odoo only displays it once.

## Odoo 19+ (recommended: JSON-2 Bearer API)

Fill in:

- **Instance URL:** `https://mycompany.odoo.com`
- **API Key:** the key copied above
- **Database name:** leave blank on single-database Odoo Online hosts; fill it in on multi-database servers (sent as `X-Odoo-Database`)
- **Username:** **leave blank** — omitting username activates direct `/json/2/<model>/<method>` Bearer requests with zero login handshake.

## Odoo 14–18 or multi-database demo instances (JSON-RPC)

Fill in:

- **Instance URL:** `https://mycompany.odoo.com`
- **API Key:** your API key (or user password on local/demo databases)
- **Database name:** exact database name (e.g. `mycompany`)
- **Username:** the user's Odoo login email (e.g. `integration@mycompany.com`)

Setting **Username** routes calls through `/jsonrpc` with `X-Odoo-Database`
and caches the authenticated `uid`.

## Plan requirements

External API access is built into every **self-hosted** (Community or
Enterprise) and **Odoo.sh** deployment. On **Odoo Online (SaaS)**, Odoo
enables the External API on the **Custom** plan — Standard and One App Free
databases reject external API calls.

## Verifying the connection

Run `odoo_whoami` after connecting. It returns the Odoo server version,
protocol mode (`json2` or `jsonrpc`), active company and currency, and the
list of installed business apps so you know immediately which models are
available.
