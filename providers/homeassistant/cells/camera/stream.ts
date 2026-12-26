import { defineStream } from "@daslabhq/integration";
import { videoRequest, type HomeAssistantCredential } from "../../lib/client";

/** The camera's video, which Home Assistant converts to motion JPEG while somebody watches. */
export default defineStream(({ external_id, fields }, ctx: { credential: HomeAssistantCredential }) =>
  videoRequest(ctx.credential, String(external_id || fields.entity_id || "")),
);
