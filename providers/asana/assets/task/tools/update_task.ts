import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest } from "../../../lib/client";

export default defineTool({
  name: "asana_update_task",
  description:
    "Update a task — reassign it, change its due date, rename it, rewrite its notes, or complete it. " +
    "Only the fields you pass are changed.",
  requiresApproval: true,
  input: {
    task: { type: "string", description: "Task gid" },
    name: { type: "string", description: "New title" },
    notes: { type: "string", description: "New description" },
    assignee: { type: "string", description: "User gid, 'me', or null to unassign" },
    due_on: { type: "string", description: "New due date, YYYY-MM-DD" },
    completed: { type: "boolean", description: "Mark complete or reopen" },
  },
  required: ["task"],
  async run(input: any, ctx: any) {
    const body: Record<string, unknown> = {};
    if (input.name !== undefined) body.name = String(input.name);
    if (input.notes !== undefined) body.notes = String(input.notes);
    if (input.assignee !== undefined) body.assignee = input.assignee === null ? null : String(input.assignee);
    if (input.due_on !== undefined) body.due_on = input.due_on === null ? null : String(input.due_on);
    if (input.completed !== undefined) body.completed = Boolean(input.completed);
    if (!Object.keys(body).length) {
      throw new Error("Nothing to update — pass at least one field to change");
    }
    const res = await asanaRequest(ctx.credential, `/tasks/${input.task}`, { method: "PUT", body });
    return { gid: res.gid, name: res.name, completed: res.completed, permalink_url: res.permalink_url };
  },
});
