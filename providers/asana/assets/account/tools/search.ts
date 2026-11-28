import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest, clampLimit } from "../../../lib/client";

export default defineTool({
  name: "asana_search",
  description:
    "Typeahead search within one workspace. Turn a name a human said ('the launch board', a colleague's first name) into a gid. Searches one resource type at a time.",
  readOnly: true,
  input: {
    workspace: { type: "string", description: "Workspace gid (from asana_workspaces)" },
    query: { type: "string", description: "Partial name to match" },
    resource_type: {
      type: "string",
      enum: ["task", "project", "user", "tag", "portfolio"],
      description: "What to look for (default: task)",
    },
    limit: { type: "number", description: "Max results, 1–100 (default 20)" },
  },
  required: ["workspace", "query"],
  async run(input: any, ctx: any) {
    const type = typeof input.resource_type === "string" ? input.resource_type : "task";
    return asanaRequest(ctx.credential, `/workspaces/${input.workspace}/typeahead`, {
      params: {
        resource_type: type,
        query: String(input.query),
        count: clampLimit(input.limit, 20),
        opt_fields: type === "task" ? "gid,name,completed" : "gid,name",
      },
    });
  },
});
