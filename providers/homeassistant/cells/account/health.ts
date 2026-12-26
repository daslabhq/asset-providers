import { defineTool } from "@daslabhq/integration";
import { request, type HomeAssistantCredential } from "../../lib/client";

export default defineTool({
  name: "homeassistant_health",
  description: "Verify the Home Assistant address and access token.",
  readOnly: true,
  input: {},
  async run(_input, ctx: { credential: HomeAssistantCredential }) {
    const started = Date.now();
    const time = new Date().toISOString();
    try {
      const config = await request<{ version?: string }>(ctx.credential, "/api/config");
      if (!config?.version) throw new Error("Something answers at that address, but it is not Home Assistant.");
      const output = `Connected to Home Assistant ${config.version}`;
      return { status: "pass", output, checks: { "homeassistant:connection": [{ status: "pass", observedValue: Date.now() - started, observedUnit: "ms", time, output }] } };
    } catch (err) {
      const output = err instanceof Error ? err.message : String(err);
      return { status: "fail", output, checks: { "homeassistant:connection": [{ status: "fail", time, output }] } };
    }
  },
});
