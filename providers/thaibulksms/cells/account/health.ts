import { defineTool } from "@daslabhq/integration";
import { fetchCredits, type ThaiBulkSmsContext } from "../../lib/client";

/** role:"health" — verifies API Key & Secret via GET /credit and reports balances. */
export default defineTool({
  name: "thaibulksms_health",
  description: "Verify ThaiBulkSMS API credentials and read remaining Standard & Corporate SMS credit balances.",
  readOnly: true,
  input: {},
  async run(_input, ctx: ThaiBulkSmsContext) {
    const started = Date.now();
    try {
      const credits = await fetchCredits(ctx);
      const parts: string[] = [];
      if (credits.corporate != null) parts.push(`Corporate: ${credits.corporate}`);
      if (credits.standard != null) parts.push(`Standard: ${credits.standard}`);
      const summary = parts.length > 0 ? `Connected (${parts.join(" · ")} credits)` : "Connected to ThaiBulkSMS";
      return report("pass", summary, Date.now() - started);
    } catch (err) {
      return report("fail", err instanceof Error ? err.message : String(err), Date.now() - started);
    }
  },
});

function report(status: "pass" | "fail", output: string, latencyMs: number) {
  return {
    status,
    output,
    checks: {
      "thaibulksms:connection": [
        { status, observedValue: latencyMs, observedUnit: "ms", time: new Date().toISOString(), output },
      ],
    },
  };
}
