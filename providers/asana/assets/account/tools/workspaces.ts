import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest } from "../../../lib/client";

export default defineTool({
  name: "asana_workspaces",
  description:
    "List the Asana workspaces the connected account can see, with the authenticated user. " +
    "Call this first — every other tool needs a workspace gid. Cheap connectivity check.",
  readOnly: true,
  async run(_input: any, ctx: any) {
    const [user, workspaces] = await Promise.all([
      asanaRequest(ctx.credential, "/users/me", { params: { opt_fields: "gid,name,email" } }),
      asanaRequest(ctx.credential, "/workspaces", { params: { opt_fields: "gid,name,is_organization" } }),
    ]);
    return { user, workspaces };
  },
});
