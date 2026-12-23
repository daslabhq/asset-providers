import { defineTool } from "@daslabhq/integration";
import {
  getServerVersion,
  m2oName,
  normalizeBaseUrl,
  protocolMode,
  searchRead,
  str,
  type OdooCredential,
} from "../../../lib/client";

export default defineTool({
  name: "odoo_whoami",
  description:
    "Verify the Odoo connection and return server version, protocol (json2 vs jsonrpc), active user/company, and installed business apps. Fails loudly if credentials are invalid or the database is unreachable.",
  readOnly: true,
  input: {},
  async run(_input, ctx: { credential: OdooCredential }) {
    // Run an authenticated read without swallowing errors so expired DBs or
    // invalid API keys surface immediately instead of returning empty arrays.
    const companies = await searchRead(ctx.credential, "res.company", [], {
      fields: ["id", "name", "currency_id", "country_id"],
      limit: 10,
    });

    const [version, users, apps] = await Promise.all([
      getServerVersion(ctx.credential),
      searchRead(
        ctx.credential,
        "res.users",
        ctx.credential.username ? [["login", "=", ctx.credential.username]] : [["active", "=", true]],
        { fields: ["id", "name", "login", "email", "company_id", "tz", "lang"], limit: 1 },
      ).catch(() => []),
      searchRead(
        ctx.credential,
        "ir.module.module",
        [
          ["state", "=", "installed"],
          ["application", "=", true],
        ],
        { fields: ["name", "shortdesc"], order: "name asc", limit: 100 },
      ).catch(() => []),
    ]);

    const user = users[0];
    return {
      connected: true,
      base_url: normalizeBaseUrl(ctx.credential),
      database: ctx.credential.database || null,
      protocol: protocolMode(ctx.credential),
      server_version: version?.server_version ?? null,
      user: user
        ? {
            id: user.id,
            name: str(user.name),
            login: str(user.login),
            email: str(user.email),
            company: m2oName(user.company_id),
            tz: str(user.tz),
            lang: str(user.lang),
          }
        : null,
      companies: companies.map((c: any) => ({
        id: c.id,
        name: str(c.name),
        currency: m2oName(c.currency_id),
        country: m2oName(c.country_id),
      })),
      installed_apps: apps.map((a: any) => ({ module: a.name, title: str(a.shortdesc) })),
    };
  },
});
