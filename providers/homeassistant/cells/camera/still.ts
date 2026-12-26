import { defineStill } from "@daslabhq/integration";
import { domainOf, getPicture, HomeAssistantError, type HomeAssistantCredential } from "../../lib/client";

/** The camera's picture now. What it throws is what the camera's cell says. */
export default defineStill(async ({ external_id }, ctx: { credential: HomeAssistantCredential }) => {
  if (domainOf(external_id) !== "camera") throw new Error("This cell does not point at a camera.");
  try {
    const { type, bytes } = await getPicture(ctx.credential, external_id);
    return { picture: `data:${type};base64,${Buffer.from(bytes).toString("base64")}` };
  } catch (err) {
    if (!(err instanceof HomeAssistantError)) {
      throw err instanceof Error && err.name === "TimeoutError" ? new Error("The camera took too long to answer.") : err;
    }
    if (err.status === 404) throw new Error("Home Assistant has no such camera any more.");
    if (err.status >= 500) throw new Error("The camera is not answering Home Assistant.");
    throw err;
  }
});
