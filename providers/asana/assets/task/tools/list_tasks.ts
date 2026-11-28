import { defineTool } from "@daslabhq/asset-provider";
import { asanaRequest, clampLimit, TASK_FIELDS } from "../../../lib/client";

export default defineTool({
  name: "asana_list_tasks",
  description:
    "List tasks by project, by section, or by assignee within a workspace. " +
    "Give exactly one of `project`, `section`, or `assignee` + `workspace`. " +
    "Incomplete tasks only unless `include_completed` is set.",
  readOnly: true,
  input: {
    project: { type: "string", description: "Project gid — all tasks in the project" },
    section: { type: "string", description: "Section gid — tasks in one board column" },
    assignee: { type: "string", description: "User gid or 'me' — requires `workspace`" },
    workspace: { type: "string", description: "Workspace gid (required with `assignee`)" },
    include_completed: { type: "boolean", description: "Include completed tasks (default false)" },
    modified_since: { type: "string", description: "Only tasks changed since this ISO 8601 time" },
    limit: { type: "number", description: "Max results (default 50, max 100)" },
  },
  async run(input: any, ctx: any) {
    const { project, section, assignee, workspace } = input ?? {};
    if (!project && !section && !assignee) {
      throw new Error("Give one of 'project', 'section', or 'assignee' (with 'workspace')");
    }
    if (assignee && !workspace) {
      throw new Error("'workspace' is required when filtering by 'assignee'");
    }

    const params: Record<string, string | number> = {
      limit: clampLimit(input.limit, 50),
      opt_fields: TASK_FIELDS,
    };
    if (input.modified_since) params.modified_since = String(input.modified_since);
    if (input.include_completed !== true) params.completed_since = "now";

    const path = section
      ? `/sections/${section}/tasks`
      : project
        ? `/projects/${project}/tasks`
        : "/tasks";
    if (!section && !project) {
      params.assignee = String(assignee);
      params.workspace = String(workspace);
    }
    return asanaRequest(ctx.credential, path, { params });
  },
});
