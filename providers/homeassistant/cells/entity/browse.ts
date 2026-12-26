import { defineBrowse } from "@daslabhq/integration";
import { describeEntity, listAreas, listStates, readingText, type HomeAssistantCredential } from "../../lib/client";

export default defineBrowse(async ({ search }, ctx: { credential: HomeAssistantCredential }) => {
  const [states, areas] = await Promise.all([listStates(ctx.credential), listAreas(ctx.credential)]);
  const q = String(search ?? "").trim().toLowerCase();
  const items = states
    .map((s) => ({ ...describeEntity(s, areas?.get(s.entity_id)), reading: readingText(s) }))
    .filter((e) => !q || [e.entity_id, e.name, e.area, e.device_class].some((v) => v?.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 100);
  return {
    items: items.map((e) => ({
      id: e.entity_id,
      name: e.name,
      description: [e.reading, e.area, e.entity_id].filter(Boolean).join(" · "),
      metadata: { entity_id: e.entity_id, reading: e.reading, device_class: e.device_class ?? "", area: e.area ?? "" },
    })),
  };
});
