import { defineTool } from "@daslabhq/integration";
import {
  getServerVersion,
  normalizeBaseUrl,
  protocolMode,
  searchRead,
  str,
  type OdooCredential,
} from "../../lib/client";

/**
 * role:"health" — 1-call connection liveness probe (IETF application/health+json).
 * Verifies the instance URL, database header, and API key against a live
 * authenticated read on res.company without swallowing errors.
 */
export default defineTool({
  name: "odoo_health",
  description: "Verify Odoo credentials, database reachability, and server version.",
  readOnly: true,
  input: {},
  async run(_input, ctx: { credential: OdooCredential }) {
    const started = Date.now();
    try {
      const [version, companies] = await Promise.all([
        getServerVersion(ctx.credential),
        searchRead(ctx.credential, "res.company", [], { fields: ["id", "name"], limit: 5 }),
      ]);
      const latencyMs = Date.now() - started;
      const serverVersion = str(version?.server_version) || "unknown";
      return {
        status: "pass",
        output: `Connected to Odoo ${serverVersion} (${protocolMode(ctx.credential)}, ${companies.length} ${companies.length === 1 ? "company" : "companies"})`,
        checks: {
          "odoo:connection": [
            {
              status: "pass",
              observedValue: latencyMs,
              observedUnit: "ms",
              time: new Date().toISOString(),
              output: `${normalizeBaseUrl(ctx.credential)} · ${serverVersion}`,
            },
          ],
        },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        status: "fail",
        output: message,
        checks: {
          "odoo:connection": [
            {
              status: "fail",
              time: new Date().toISOString(),
              output: message,
            },
          ],
        },
      };
    }
  },
});
