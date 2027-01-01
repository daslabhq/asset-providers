import { z } from "zod";
import { defineCell } from "@daslab/cell";

export const TaskSchema = z.object({
  name: z.string(),
  record_id: z.string().optional(),
  project: z.string().optional(),
  stage: z.string().optional(),
  deadline: z.string().optional(),
  url: z.string().optional(),
});

function taskTone(raw?: string): "ok" | "warn" | "alert" | "info" | "neutral" {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("done") || s.includes("complete")) return "ok";
  if (s.includes("block") || s.includes("cancel")) return "alert";
  if (s.includes("progress")) return "info";
  return "neutral";
}

export default defineCell({
  id: "odoo/task",
  name: "Odoo Task",
  style: "house",
  defaultSize: "medium",
  supportedSizes: ["icon", "row", "small", "medium", "large"],
  schema: TaskSchema,
  requiredBindings: ["name", "stage", "project"],
  glance(vm) {
    return {
      title: vm?.name || "Task",
      subtitle: vm?.project,
      figure: vm?.deadline || "—",
      state: { tone: taskTone(vm?.stage), label: vm?.stage || "Open" },
    };
  },
  view({ vm, surface, bind }) {
    const tone = taskTone(vm?.stage);
    return (
      <main data-surface={surface} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <div>
            {vm?.project ? <div className="kicker" {...bind.field("project")}>{vm.project}</div> : null}
            <h1 style={{ margin: 0, fontSize: "15px", fontWeight: 640 }} {...bind.field("name")}>{vm?.name || "Task"}</h1>
          </div>
          <span className={`pill ${tone}`} {...bind.field("stage")}>{vm?.stage || "Open"}</span>
        </header>
        <footer className="muted" style={{ fontSize: "12px" }} {...bind.field("deadline")}>
          {vm?.deadline ? `Deadline ${vm.deadline}` : "No deadline"}
        </footer>
      </main>
    );
  },
});
