import { z } from "zod";
import { defineCell } from "@daslab/cell";

export const PurchaseOrderSchema = z.object({
  name: z.string(),
  record_id: z.string().optional(),
  vendor: z.string().optional(),
  state: z.string().optional(),
  total: z.string().optional(),
  planned: z.string().optional(),
  url: z.string().optional(),
});

function poTone(raw?: string): "ok" | "warn" | "alert" | "info" | "neutral" {
  const s = String(raw ?? "").toLowerCase();
  if (s === "purchase" || s === "done") return "ok";
  if (s === "cancel") return "alert";
  if (s === "to approve" || s === "sent") return "warn";
  return "info";
}

export default defineCell({
  id: "odoo/purchase_order",
  name: "Odoo Purchase Order",
  style: "house",
  defaultSize: "medium",
  supportedSizes: ["icon", "row", "small", "medium", "large"],
  schema: PurchaseOrderSchema,
  requiredBindings: ["name", "total", "vendor"],
  glance(vm) {
    return {
      title: vm?.name || "Purchase Order",
      subtitle: vm?.vendor,
      figure: vm?.total || "—",
      state: { tone: poTone(vm?.state), label: String(vm?.state || "draft").replace(/_/g, " ") },
    };
  },
  view({ vm, surface, bind }) {
    const tone = poTone(vm?.state);
    return (
      <main data-surface={surface} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <h1 style={{ margin: 0, fontSize: "16px", fontWeight: 640 }} {...bind.field("name")}>{vm?.name || "Purchase Order"}</h1>
          <span className={`pill ${tone}`} {...bind.field("state")}>{String(vm?.state || "draft").replace(/_/g, " ")}</span>
        </header>
        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Total</div>
            <div className="big" style={{ fontSize: "18px" }} {...bind.metric("total")}>{vm?.total || "—"}</div>
          </div>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Planned Receipt</div>
            <strong {...bind.field("planned")}>{vm?.planned || "—"}</strong>
          </div>
        </section>
        <footer className="muted" style={{ fontSize: "12px" }} {...bind.field("vendor")}>{vm?.vendor || "—"}</footer>
      </main>
    );
  },
});
