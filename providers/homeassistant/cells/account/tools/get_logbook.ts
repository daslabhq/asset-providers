import { defineTool } from "@daslabhq/integration";
import { checkEntityId, clamp, period, request, type HomeAssistantCredential } from "../../../lib/client";

export default defineTool({
  name: "homeassistant_get_logbook",
  description: "Read what happened, newest first: state changes and automations with their times. Covers the last 24 hours unless given a period of up to 7 days.",
  readOnly: true,
  input: {
    entity_id: { type: "string", description: "Only this entity." },
    start: { type: "string", description: "ISO 8601 with a time zone." },
    end: { type: "string", description: "ISO 8601 with a time zone. Default now." },
    limit: { type: "number", description: "Default 100, at most 500." },
  },
  async run(input: { entity_id?: string; start?: string; end?: string; limit?: number }, ctx: { credential: HomeAssistantCredential }) {
    const { start, end } = period(input, 7);
    const entries = await request<Record<string, any>[]>(ctx.credential, `/api/logbook/${encodeURIComponent(start.toISOString())}`, {
      query: { end_time: end.toISOString(), entity: input.entity_id ? checkEntityId(input.entity_id) : undefined },
    });
    const newest = [...entries].reverse().slice(0, clamp(input.limit, 100, 500));
    return {
      start: start.toISOString(),
      end: end.toISOString(),
      total: entries.length,
      returned: newest.length,
      entries: newest.map((e) => ({ when: e.when, name: e.name, entity_id: e.entity_id ?? null, state: e.state ?? null, message: e.message ?? null })),
    };
  },
});
