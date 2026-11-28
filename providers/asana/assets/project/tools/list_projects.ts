import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest, clampLimit, PROJECT_FIELDS } from "../../../lib/client";

export default defineTool({
  name: "asana_list_projects",
  description: "List projects in a workspace, optionally narrowed to one team. Archived projects are excluded by default.",
  readOnly: true,
  input: {
    workspace: { type: "string", description: "Workspace gid" },
    team: { type: "string", description: "Team gid, to narrow to one team's projects" },
    include_archived: { type: "boolean", description: "Include archived projects (default false)" },
    limit: { type: "number", description: "Max results (default 50, max 100)" },
  },
  required: ["workspace"],
  async run(input: any, ctx: any) {
    return asanaRequest(ctx.credential, "/projects", {
      params: {
        workspace: String(input.workspace),
        ...(input.team ? { team: String(input.team) } : {}),
        archived: input.include_archived === true ? "true" : "false",
        limit: clampLimit(input.limit, 50),
        opt_fields: PROJECT_FIELDS,
      },
    });
  },
});
