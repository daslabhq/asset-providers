import { z } from "zod";
import { defineCell } from "@daslab/cell";

export const SalesOrderSchema = z.object({
  name: z.string(),
  record_id: z.string().optional(),
  customer: z.string().optional(),
  state: z.string().optional(),
  total: z.string().optional(),
  date: z.string().optional(),
  url: z.string().optional(),
});

function soTone(raw?: string): "ok" | "warn" | "alert" | "info" | "neutral" {
  const s = String(raw ?? "").toLowerCase();
  if (s === "sale" || s === "done") return "ok";
  if (s === "cancel") return "alert";
  if (s === "sent") return "warn";
  return "info";
}

export default defineCell({
  id: "odoo/sales_order",
  name: "Odoo Sales Order",
  style: "house",
  defaultSize: "medium",
  supportedSizes: ["icon", "row", "small", "medium", "large"],
  schema: SalesOrderSchema,
  requiredBindings: ["name", "total", "customer"],
  glance(vm) {
    return {
      title: vm?.name || "Sales Order",
      subtitle: vm?.customer,
      figure: vm?.total || "—",
      state: { tone: soTone(vm?.state), label: String(vm?.state || "draft").replace(/_/g, " ") },
    };
  },
  view({ vm, surface, bind }) {
    const tone = soTone(vm?.state);
    return (
      <main data-surface={surface} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <h1 style={{ margin: 0, fontSize: "16px", fontWeight: 640 }} {...bind.field("name")}>{vm?.name || "Sales Order"}</h1>
          <span className={`pill ${tone}`} {...bind.field("state")}>{String(vm?.state || "draft").replace(/_/g, " ")}</span>
        </header>
        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Order Total</div>
            <div className="big" style={{ fontSize: "18px" }} {...bind.metric("total")}>{vm?.total || "—"}</div>
          </div>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Order Date</div>
            <strong {...bind.field("date")}>{vm?.date || "—"}</strong>
          </div>
        </section>
        <footer className="muted" style={{ fontSize: "12px" }} {...bind.field("customer")}>{vm?.customer || "—"}</footer>
      </main>
    );
  },
});
