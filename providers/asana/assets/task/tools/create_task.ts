import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest } from "../../../lib/client";

export default defineTool({
  name: "asana_create_task",
  description: "Create a task in a project. Assignee, due date, and notes are optional.",
  requiresApproval: true,
  input: {
    workspace: { type: "string", description: "Workspace gid" },
    project: { type: "string", description: "Project gid the task belongs to" },
    name: { type: "string", description: "Task title" },
    notes: { type: "string", description: "Task description (plain text)" },
    assignee: { type: "string", description: "User gid or 'me'" },
    due_on: { type: "string", description: "Due date, YYYY-MM-DD" },
    parent: { type: "string", description: "Parent task gid, to create this as a subtask" },
  },
  required: ["workspace", "name"],
  async run(input: any, ctx: any) {
    const res = await asanaRequest(ctx.credential, "/tasks", {
      body: {
        workspace: String(input.workspace),
        name: String(input.name),
        ...(input.project ? { projects: [String(input.project)] } : {}),
        ...(input.notes ? { notes: String(input.notes) } : {}),
        ...(input.assignee ? { assignee: String(input.assignee) } : {}),
        ...(input.due_on ? { due_on: String(input.due_on) } : {}),
        ...(input.parent ? { parent: String(input.parent) } : {}),
      },
    });
    return { gid: res.gid, name: res.name, permalink_url: res.permalink_url };
  },
});
