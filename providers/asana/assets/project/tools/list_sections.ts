import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest } from "../../../lib/client";

export default defineTool({
  name: "asana_list_sections",
  description:
    "List the sections (board columns) of a project. Needed before moving a task — " +
    "asana_move_task takes a section gid, and section names are project-specific.",
  readOnly: true,
  input: {
    project: { type: "string", description: "Project gid" },
  },
  required: ["project"],
  async run(input: any, ctx: any) {
    return asanaRequest(ctx.credential, `/projects/${input.project}/sections`, {
      params: { opt_fields: "gid,name,created_at" },
    });
  },
});
