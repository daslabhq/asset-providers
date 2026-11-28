import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest } from "../../../lib/client";

export default defineTool({
  name: "asana_comment_task",
  description: "Add a comment to a task. Record why something changed where the team will read it.",
  requiresApproval: true,
  input: {
    task: { type: "string", description: "Task gid" },
    text: { type: "string", description: "Comment body (plain text)" },
  },
  required: ["task", "text"],
  async run(input: any, ctx: any) {
    const res = await asanaRequest(ctx.credential, `/tasks/${input.task}/stories`, {
      body: { text: String(input.text) },
    });
    return { gid: res.gid, created_at: res.created_at, text: res.text };
  },
});
