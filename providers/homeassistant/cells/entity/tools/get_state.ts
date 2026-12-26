import { defineTool } from "@daslabhq/integration";
import { describeEntity, getState, type HomeAssistantCredential } from "../../../lib/client";

export default defineTool({
  name: "homeassistant_get_state",
  description: "Read one entity now: its state, unit, when it last changed and last reported, and its attributes.",
  readOnly: true,
  input: { entity_id: { type: "string", description: "Such as sensor.still_temperature." } },
  required: ["entity_id"],
  async run(input: { entity_id: string }, ctx: { credential: HomeAssistantCredential }) {
    const state = await getState(ctx.credential, input.entity_id);
    // Both hold a token that opens the entity's picture without signing in.
    const { access_token: _token, entity_picture: _picture, ...attributes } = state.attributes;
    const { area: _area, ...entity } = describeEntity(state);
    return { ...entity, attributes };
  },
});
