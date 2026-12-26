import { defineEnrich } from "@daslabhq/integration";
import { getState, hasReading, readingText, HomeAssistantError, type HomeAssistantCredential } from "../../lib/client";

/** Sooner than a host gives up on a tile, so the tile says it instead of keeping an old reading. */
const ANSWER_WITHIN_MS = 6_000;

/** The entity's reading now. One that cannot be read says so: an old temperature must not pass for a current one. */
export default defineEnrich(async ({ external_id, fields }, ctx: { credential: HomeAssistantCredential }) => {
  const entity_id = String(external_id || fields.entity_id || "");
  try {
    const state = await Promise.race([getState(ctx.credential, entity_id), late()]);
    return { entity_id, reading: hasReading(state.state) ? words(readingText(state)) : "No reading" };
  } catch (err) {
    return { entity_id, reading: err instanceof HomeAssistantError && err.status === 404 ? "Not found" : "Not reachable" };
  }
});

/** `not_home` as a person reads it; a number with its unit, and a time, as they are. */
function words(reading: string): string {
  if (!/^[a-z][a-z_ ]*$/.test(reading)) return reading;
  const text = reading.replaceAll("_", " ");
  return text[0]!.toUpperCase() + text.slice(1);
}

function late(): Promise<never> {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("too slow")), ANSWER_WITHIN_MS));
}
