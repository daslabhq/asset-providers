import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest, TASK_FIELDS } from "../../../lib/client";

export default defineTool({
  name: "asana_get_task",
  description: "Get one task in full, with its subtasks and comment history.",
  readOnly: true,
  input: {
    task: { type: "string", description: "Task gid" },
    include_stories: { type: "boolean", description: "Include comments (default true)" },
  },
  required: ["task"],
  async run(input: any, ctx: any) {
    const task = await asanaRequest(ctx.credential, `/tasks/${input.task}`, {
      params: { opt_fields: `${TASK_FIELDS},parent.name,parent.gid,num_subtasks` },
    });
    const subtasks = await asanaRequest(ctx.credential, `/tasks/${input.task}/subtasks`, {
      params: { opt_fields: "gid,name,completed,assignee.name,due_on" },
    }).catch(() => []);

    let comments: unknown = undefined;
    if (input.include_stories !== false) {
      comments = await asanaRequest(ctx.credential, `/tasks/${input.task}/stories`, {
        params: { opt_fields: "gid,created_at,created_by.name,type,resource_subtype,text" },
      })
        .then((all: any[]) => (Array.isArray(all) ? all.filter((s) => s.type === "comment") : []))
        .catch(() => []);
    }
    return { task, subtasks, ...(comments !== undefined ? { comments } : {}) };
  },
});
