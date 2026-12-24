import { defineTool } from "@daslabhq/integration";
import { environment, field, request, type PeakContext } from "../../lib/client";

/** role:"health" — one authenticated read, reported as application/health+json. */
export default defineTool({
  name: "peak_health",
  description: "Verify the PEAK credentials and name the connected business.",
  readOnly: true,
  input: {},
  async run(_input, ctx: PeakContext) {
    const started = Date.now();
    try {
      const body = await request(ctx, "/User/detail");
      const business = field(body, "PeakUser")?.userMerchant?.merchant?.name ?? "PEAK business";
      return report("pass", `Connected to ${business} (${environment(ctx.credential)})`, Date.now() - started);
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
      "peak:connection": [{ status, observedValue: latencyMs, observedUnit: "ms", time: new Date().toISOString(), output }],
    },
  };
}
