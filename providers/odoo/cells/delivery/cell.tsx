import { z } from "zod";
import { defineCell } from "@daslab/cell";

export const DeliverySchema = z.object({
  name: z.string(),
  record_id: z.string().optional(),
  kind: z.string().optional(),
  partner: z.string().optional(),
  state: z.string().optional(),
  origin: z.string().optional(),
  scheduled: z.string().optional(),
  url: z.string().optional(),
});

function deliveryTone(raw?: string): "ok" | "warn" | "alert" | "info" | "neutral" {
  const s = String(raw ?? "").toLowerCase();
  if (s === "done") return "ok";
  if (s === "cancel" || s === "cancelled") return "alert";
  if (s === "waiting" || s === "confirmed") return "warn";
  if (s === "assigned" || s === "draft") return "info";
  return "neutral";
}

export default defineCell({
  id: "odoo/delivery",
  name: "Odoo Delivery",
  style: "house",
  defaultSize: "medium",
  supportedSizes: ["icon", "row", "small", "medium", "large"],
  schema: DeliverySchema,
  requiredBindings: ["name", "state", "partner"],
  glance(vm) {
    const label = String(vm?.state || "draft").replace(/_/g, " ");
    return {
      title: vm?.name || "Delivery",
      subtitle: vm?.partner || vm?.kind,
      figure: vm?.scheduled || vm?.origin || "—",
      state: { tone: deliveryTone(vm?.state), label },
    };
  },
  view({ vm, surface, bind }) {
    const tone = deliveryTone(vm?.state);
    return (
      <main data-surface={surface} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <div>
            {vm?.kind ? <div className="kicker" {...bind.field("kind")}>{vm.kind}</div> : null}
            <h1 style={{ margin: 0, fontSize: "16px", fontWeight: 640 }} {...bind.field("name")}>{vm?.name || "Delivery"}</h1>
          </div>
          <span className={`pill ${tone}`} {...bind.field("state")}>{String(vm?.state || "draft").replace(/_/g, " ")}</span>
        </header>
        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Scheduled</div>
            <strong {...bind.metric("scheduled")}>{vm?.scheduled || "—"}</strong>
          </div>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Source Doc</div>
            <strong {...bind.field("origin")}>{vm?.origin || "—"}</strong>
          </div>
        </section>
        <footer className="muted" style={{ fontSize: "12px" }} {...bind.field("partner")}>{vm?.partner || "—"}</footer>
      </main>
    );
  },
});
