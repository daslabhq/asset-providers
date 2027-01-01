import { z } from "zod";
import { defineCell } from "@daslab/cell";

export const TicketSchema = z.object({
  name: z.string(),
  record_id: z.string().optional(),
  customer: z.string().optional(),
  team: z.string().optional(),
  stage: z.string().optional(),
  priority: z.string().optional(),
  url: z.string().optional(),
});

function ticketTone(stage?: string, priority?: string): "ok" | "warn" | "alert" | "info" | "neutral" {
  const p = String(priority ?? "").toLowerCase();
  const s = String(stage ?? "").toLowerCase();
  if (s.includes("solved") || s.includes("closed") || s.includes("done")) return "ok";
  if (p.includes("urgent") || p.includes("high")) return "alert";
  if (s.includes("progress")) return "info";
  return "warn";
}

export default defineCell({
  id: "odoo/ticket",
  name: "Odoo Ticket",
  style: "house",
  defaultSize: "medium",
  supportedSizes: ["icon", "row", "small", "medium", "large"],
  schema: TicketSchema,
  requiredBindings: ["name", "stage", "customer"],
  glance(vm) {
    return {
      title: vm?.name || "Ticket",
      subtitle: vm?.customer || vm?.team,
      figure: vm?.priority || "—",
      state: { tone: ticketTone(vm?.stage, vm?.priority), label: vm?.stage || "Open" },
    };
  },
  view({ vm, surface, bind }) {
    const tone = ticketTone(vm?.stage, vm?.priority);
    return (
      <main data-surface={surface} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <div>
            {vm?.team ? <div className="kicker" {...bind.field("team")}>{vm.team}</div> : null}
            <h1 style={{ margin: 0, fontSize: "15px", fontWeight: 640 }} {...bind.field("name")}>{vm?.name || "Ticket"}</h1>
          </div>
          <span className={`pill ${tone}`} {...bind.field("stage")}>{vm?.stage || "Open"}</span>
        </header>
        <footer className="muted" style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
          <span {...bind.field("customer")}>{vm?.customer || "—"}</span>
          <span {...bind.field("priority")}>{vm?.priority ? `Priority: ${vm.priority}` : ""}</span>
        </footer>
      </main>
    );
  },
});
