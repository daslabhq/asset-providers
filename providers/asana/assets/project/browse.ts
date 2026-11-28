import { defineBrowse } from "@daslabhq/asset-provider";
import { asanaRequest, PROJECT_FIELDS } from "../../lib/client";

export default defineBrowse(async (args, ctx) => {
  const workspaces = await asanaRequest(ctx.credential, "/workspaces", {
    params: { opt_fields: "gid,name" },
  });
  const list = Array.isArray(workspaces) ? workspaces : [];
  const q = String(args.search || "").trim().toLowerCase();

  const items = [];
  for (const ws of list.slice(0, 5)) {
    const projects = await asanaRequest(ctx.credential, "/projects", {
      params: {
        workspace: String(ws.gid),
        archived: "false",
        limit: 50,
        opt_fields: PROJECT_FIELDS,
      },
    });
    for (const p of Array.isArray(projects) ? projects : []) {
      const name = String(p.name || p.gid);
      if (q && !name.toLowerCase().includes(q)) continue;
      items.push({
        id: String(p.gid),
        name,
        description: [ws.name, p.team?.name].filter(Boolean).join(" · "),
        metadata: {
          name,
          workspace: String(ws.name || ws.gid),
          team: String(p.team?.name || ""),
          owner: String(p.owner?.name || ""),
          url: String(p.permalink_url || ""),
        },
      });
    }
  }
  return { items: items.slice(0, 60) };
});
