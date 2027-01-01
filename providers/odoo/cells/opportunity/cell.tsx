import { z } from "zod";
import { defineCell } from "@daslab/cell";

export const OpportunitySchema = z.object({
  name: z.string(),
  record_id: z.string().optional(),
  customer: z.string().optional(),
  stage: z.string().optional(),
  revenue: z.string().optional(),
  probability: z.string().optional(),
  url: z.string().optional(),
});

function stageTone(raw?: string): "ok" | "warn" | "alert" | "info" | "neutral" {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("won")) return "ok";
  if (s.includes("lost")) return "alert";
  if (s.includes("prop") || s.includes("negot")) return "info";
  return "neutral";
}

export default defineCell({
  id: "odoo/opportunity",
  name: "Odoo Opportunity",
  style: "house",
  defaultSize: "medium",
  supportedSizes: ["icon", "row", "small", "medium", "large"],
  schema: OpportunitySchema,
  requiredBindings: ["name", "revenue", "stage"],
  glance(vm) {
    const pct = Number.parseFloat(String(vm?.probability ?? ""));
    return {
      title: vm?.name || "Opportunity",
      subtitle: vm?.customer,
      figure: vm?.revenue || "—",
      delta: vm?.probability,
      ...(Number.isFinite(pct) ? { progress: Math.max(0, Math.min(1, pct / 100)) } : {}),
      state: { tone: stageTone(vm?.stage), label: vm?.stage || "Open" },
    };
  },
  view({ vm, surface, bind }) {
    const tone = stageTone(vm?.stage);
    return (
      <main data-surface={surface} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <h1 style={{ margin: 0, fontSize: "15px", fontWeight: 640 }} {...bind.field("name")}>{vm?.name || "Opportunity"}</h1>
          <span className={`pill ${tone}`} {...bind.field("stage")}>{vm?.stage || "Open"}</span>
        </header>
        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Expected Revenue</div>
            <div className="big" style={{ fontSize: "18px" }} {...bind.metric("revenue")}>{vm?.revenue || "—"}</div>
          </div>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Probability</div>
            <div className="big" style={{ fontSize: "18px" }} {...bind.metric("probability")}>{vm?.probability || "—"}</div>
          </div>
        </section>
        <footer className="muted" style={{ fontSize: "12px" }} {...bind.field("customer")}>{vm?.customer || "—"}</footer>
      </main>
    );
  },
});
