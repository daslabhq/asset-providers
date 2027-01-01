import { z } from "zod";
import { defineCell } from "@daslab/cell";

export const InvoiceSchema = z.object({
  name: z.string(),
  record_id: z.string().optional(),
  partner: z.string().optional(),
  move_type: z.string().optional(),
  payment_state: z.string().optional(),
  total: z.string().optional(),
  due: z.string().optional(),
  due_date: z.string().optional(),
  url: z.string().optional(),
});

function invoiceTone(raw?: string): "ok" | "warn" | "alert" | "info" | "neutral" {
  const s = String(raw ?? "").toLowerCase();
  if (s === "paid" || s === "in_payment") return "ok";
  if (s === "overdue") return "alert";
  if (s === "not_paid" || s === "partial") return "warn";
  if (s === "draft") return "info";
  return "neutral";
}

export default defineCell({
  id: "odoo/invoice",
  name: "Odoo Invoice",
  style: "house",
  defaultSize: "medium",
  supportedSizes: ["icon", "row", "small", "medium", "large"],
  schema: InvoiceSchema,
  requiredBindings: ["name", "due", "total"],
  glance(vm) {
    const label = String(vm?.payment_state || "draft").replace(/_/g, " ");
    return {
      title: vm?.name || "Invoice",
      subtitle: vm?.partner || vm?.move_type,
      figure: vm?.due || vm?.total || "—",
      state: { tone: invoiceTone(vm?.payment_state), label },
    };
  },
  view({ vm, surface, bind }) {
    const tone = invoiceTone(vm?.payment_state);
    const statusLabel = String(vm?.payment_state || "draft").replace(/_/g, " ");
    return (
      <main data-surface={surface} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <div>
            {vm?.move_type ? <div className="kicker" {...bind.field("move_type")}>{vm.move_type}</div> : null}
            <h1 style={{ margin: 0, fontSize: "16px", fontWeight: 640 }} {...bind.field("name")}>{vm?.name || "Invoice"}</h1>
          </div>
          <span className={`pill ${tone}`} {...bind.field("payment_state")}>{statusLabel}</span>
        </header>
        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Amount Due</div>
            <div className="big" style={{ fontSize: "18px" }} {...bind.metric("due")}>{vm?.due || "—"}</div>
          </div>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Total</div>
            <div className="big" style={{ fontSize: "18px" }} {...bind.metric("total")}>{vm?.total || "—"}</div>
          </div>
        </section>
        <footer className="muted" style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
          <span {...bind.field("partner")}>{vm?.partner || "—"}</span>
          <span {...bind.field("due_date")}>{vm?.due_date ? `Due ${vm.due_date}` : ""}</span>
        </footer>
      </main>
    );
  },
});
