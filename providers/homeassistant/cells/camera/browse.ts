import { defineBrowse } from "@daslabhq/integration";
import { describeEntity, domainOf, listAreas, listStates, type HomeAssistantCredential } from "../../lib/client";

export default defineBrowse(async ({ search }, ctx: { credential: HomeAssistantCredential }) => {
  const [states, areas] = await Promise.all([listStates(ctx.credential), listAreas(ctx.credential)]);
  const q = String(search ?? "").trim().toLowerCase();
  return {
    items: states
      .filter((s) => domainOf(s.entity_id) === "camera")
      .map((s) => describeEntity(s, areas?.get(s.entity_id)))
      .filter((c) => !q || [c.entity_id, c.name, c.area].some((v) => v?.toLowerCase().includes(q)))
      .map((c) => ({
        id: c.entity_id,
        name: c.name,
        description: [c.state, c.area, c.entity_id].filter(Boolean).join(" · "),
        metadata: { entity_id: c.entity_id, area: c.area ?? "" },
      })),
  };
});
