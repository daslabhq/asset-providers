import { defineTool } from "@daslabhq/integration";
import { checkEntityId, clamp, getState, period, request, type HomeAssistantCredential } from "../../../lib/client";
import { numericPoints, summarize, thin, type Change } from "../../../lib/history";

export default defineTool({
  name: "homeassistant_get_history",
  description:
    "Show how one entity changed over a period of up to 31 days (default: the last 24 hours). Numbers come with lowest, highest, time-weighted mean and coverage over every change; the points are thinned, keeping spikes. Other states come as a list of changes. Home Assistant keeps 10 days unless set otherwise.",
  readOnly: true,
  input: {
    entity_id: { type: "string", description: "Such as sensor.still_temperature." },
    start: { type: "string", description: "ISO 8601 with a time zone." },
    end: { type: "string", description: "ISO 8601 with a time zone. Default now." },
    max_points: { type: "number", description: "Default 100, at most 1000." },
  },
  required: ["entity_id"],
  async run(input: { entity_id: string; start?: string; end?: string; max_points?: number }, ctx: { credential: HomeAssistantCredential }) {
    const entityId = checkEntityId(input.entity_id);
    const { start, end } = period(input, 31);
    const max = clamp(input.max_points, 100, 1000);
    const [now, history] = await Promise.all([
      getState(ctx.credential, entityId),
      request<Change[][]>(ctx.credential, `/api/history/period/${encodeURIComponent(start.toISOString())}`, {
        query: { filter_entity_id: entityId, end_time: end.toISOString(), minimal_response: "", no_attributes: "", significant_changes_only: "0" },
      }),
    ]);
    const changes = history[0] ?? [];
    const base = { entity_id: entityId, unit: now.attributes.unit_of_measurement ?? null, start: start.toISOString(), end: end.toISOString(), changes: changes.length };
    const statistics = summarize(changes, start, end);
    if (statistics) {
      const points = thin(numericPoints(changes), max);
      return { ...base, statistics, points_returned: points.length, points };
    }
    const latest = changes.slice(-max);
    return { ...base, statistics: null, states_returned: latest.length, states: latest.map((c) => ({ at: c.last_changed, state: c.state })) };
  },
});
