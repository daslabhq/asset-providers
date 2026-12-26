import { defineTool } from "@daslabhq/integration";
import { clamp, describeEntity, domainOf, listAreas, listStates, type HomeAssistantCredential } from "../../../lib/client";

type Input = { domain?: string; device_class?: string; area?: string; search?: string; without_reading?: boolean; limit?: number };

export default defineTool({
  name: "homeassistant_list_entities",
  description: "Find entities and their current state, unit, area and last report. Filters combine.",
  readOnly: true,
  input: {
    domain: { type: "string", description: "The part before the dot: sensor, binary_sensor, switch, climate, camera…" },
    device_class: { type: "string", description: "temperature, humidity, pressure, power, energy, door…" },
    area: { type: "string", description: "Area name, or part of it." },
    search: { type: "string", description: "Part of the name or entity id." },
    without_reading: { type: "boolean", description: "True for only entities that are unavailable or unknown." },
    limit: { type: "number", description: "Default 100, at most 500." },
  },
  async run(input: Input, ctx: { credential: HomeAssistantCredential }) {
    const [states, areas] = await Promise.all([listStates(ctx.credential), listAreas(ctx.credential)]);
    if (input.area && !areas) throw new Error("This Home Assistant user may not read areas. Filter by search instead.");
    const has = (value: string | null, part?: string) => !part || !!value?.toLowerCase().includes(part.trim().toLowerCase());
    const found = states
      .map((s) => describeEntity(s, areas?.get(s.entity_id)))
      .filter((e) => !input.domain || domainOf(e.entity_id) === input.domain.trim().toLowerCase())
      .filter((e) => !input.device_class || e.device_class === input.device_class.trim().toLowerCase())
      .filter((e) => has(e.area, input.area))
      .filter((e) => has(e.name, input.search) || has(e.entity_id, input.search))
      .filter((e) => !input.without_reading || !e.has_reading);
    const entities = found.slice(0, clamp(input.limit, 100, 500));
    return { total: found.length, returned: entities.length, areas_readable: areas !== null, entities };
  },
});
