import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest } from "../../../lib/client";

export default defineTool({
  name: "asana_move_task",
  description:
    "Move a task into a section of a board project — the equivalent of dragging a card between columns. " +
    "Get section gids from asana_list_sections.",
  requiresApproval: true,
  input: {
    task: { type: "string", description: "Task gid" },
    section: { type: "string", description: "Target section gid" },
  },
  required: ["task", "section"],
  async run(input: any, ctx: any) {
    await asanaRequest(ctx.credential, `/sections/${input.section}/addTask`, {
      body: { task: String(input.task) },
    });
    return { moved: String(input.task), into_section: String(input.section) };
  },
});
