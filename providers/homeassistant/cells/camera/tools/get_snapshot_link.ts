import { defineTool } from "@daslabhq/integration";
import { checkEntityId, domainOf, getState, hasReading, normalizeBaseUrl, type HomeAssistantCredential } from "../../../lib/client";

export default defineTool({
  name: "homeassistant_get_snapshot_link",
  description:
    "Get a short-lived link to a camera's current still. Anyone who has the link and can reach Home Assistant can open it until it expires within minutes, so do not post it publicly.",
  readOnly: true,
  input: { entity_id: { type: "string", description: "Such as camera.fermenter." } },
  required: ["entity_id"],
  async run(input: { entity_id: string }, ctx: { credential: HomeAssistantCredential }) {
    const entityId = checkEntityId(input.entity_id);
    if (domainOf(entityId) !== "camera") throw new Error(`${entityId} is not a camera.`);
    const camera = await getState(ctx.credential, entityId);
    const picture = camera.attributes.entity_picture;
    if (!hasReading(camera.state) || !picture) throw new Error(`${entityId} has no picture right now (state: ${camera.state}).`);
    return { entity_id: entityId, state: camera.state, url: new URL(picture, `${normalizeBaseUrl(ctx.credential)}/`).toString() };
  },
});
