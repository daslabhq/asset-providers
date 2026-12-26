import { defineTool } from "@daslabhq/integration";
import { domainOf, hasReading, listStates, request, type HomeAssistantCredential } from "../../../lib/client";

export default defineTool({
  name: "homeassistant_whoami",
  description: "Check the connection: Home Assistant's version, time zone and units, how many entities it has by domain, and how many have no reading.",
  readOnly: true,
  input: {},
  async run(_input, ctx: { credential: HomeAssistantCredential }) {
    const [config, states] = await Promise.all([
      request<Record<string, any>>(ctx.credential, "/api/config"),
      listStates(ctx.credential),
    ]);
    const domains: Record<string, number> = {};
    for (const s of states) domains[domainOf(s.entity_id)] = (domains[domainOf(s.entity_id)] ?? 0) + 1;
    return {
      name: config.location_name,
      version: config.version,
      time_zone: config.time_zone,
      units: config.unit_system,
      entities: states.length,
      entities_by_domain: domains,
      without_reading: states.filter((s) => !hasReading(s.state)).length,
    };
  },
});
