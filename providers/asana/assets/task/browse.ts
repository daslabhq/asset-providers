import { defineBrowse } from "@daslabhq/asset-provider";
import { asanaRequest, TASK_FIELDS } from "../../lib/client";

export default defineBrowse(async (args, ctx) => {
  const parentId = String(args.parentId || "").trim();
  const search = String(args.search || "").trim();

  if (parentId) {
    const tasks = await asanaRequest(ctx.credential, `/projects/${parentId}/tasks`, {
      params: { completed_since: "now", limit: 50, opt_fields: TASK_FIELDS },
    });
    const q = search.toLowerCase();
    const list = (Array.isArray(tasks) ? tasks : []).filter(
      (t: any) => !q || String(t.name || "").toLowerCase().includes(q),
    );
    return {
      items: list.map((t: any) => ({
        id: String(t.gid),
        name: String(t.name || t.gid),
        description: [t.assignee?.name, t.due_on ? `Due ${t.due_on}` : ""].filter(Boolean).join(" · "),
        parentId,
        metadata: {
          name: String(t.name || ""),
          assignee: String(t.assignee?.name || ""),
          due_on: String(t.due_on || ""),
          completed: Boolean(t.completed),
          url: String(t.permalink_url || ""),
        },
      })),
    };
  }

  if (!search) return { items: [] };

  const workspaces = await asanaRequest(ctx.credential, "/workspaces", { params: { opt_fields: "gid,name" } });
  const ws = Array.isArray(workspaces) ? workspaces[0] : null;
  if (!ws?.gid) return { items: [] };

  const matches = await asanaRequest(ctx.credential, `/workspaces/${ws.gid}/typeahead`, {
    params: { resource_type: "task", query: search, count: 25, opt_fields: "gid,name,completed,permalink_url" },
  });
  return {
    items: (Array.isArray(matches) ? matches : []).map((t: any) => ({
      id: String(t.gid),
      name: String(t.name || t.gid),
      description: t.completed ? "Completed" : "Open",
      metadata: {
        name: String(t.name || ""),
        completed: Boolean(t.completed),
        url: String(t.permalink_url || ""),
      },
    })),
  };
});
