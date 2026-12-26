import { defineRead } from "@daslabhq/integration";
import { domainOf, getPicture, HomeAssistantError, type HomeAssistantCredential } from "../../lib/client";

/** The camera's picture now, for the page that shows the cell. What it throws is what the page says. */
export default defineRead(async ({ external_id, fields }, ctx: { credential: HomeAssistantCredential }) => {
  const entityId = String(external_id || fields.entity_id || "");
  if (domainOf(entityId) !== "camera") throw new Error("This cell does not point at a camera.");
  try {
    const { type, bytes } = await getPicture(ctx.credential, entityId);
    return { picture: `data:${type};base64,${Buffer.from(bytes).toString("base64")}`, taken_at: new Date().toISOString() };
  } catch (err) {
    if (!(err instanceof HomeAssistantError)) throw err;
    if (err.status === 404) throw new Error("Home Assistant has no such camera any more.");
    if (err.status >= 500) throw new Error("The camera is not answering Home Assistant.");
    throw err;
  }
});
