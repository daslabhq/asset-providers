import { z } from "zod";
import { defineCell } from "@daslab/cell";

export const PartnerSchema = z.object({
  name: z.string(),
  record_id: z.string().optional(),
  kind: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  location: z.string().optional(),
  url: z.string().optional(),
});

export default defineCell({
  id: "odoo/partner",
  name: "Odoo Partner",
  style: "house",
  defaultSize: "medium",
  supportedSizes: ["icon", "row", "small", "medium", "large"],
  schema: PartnerSchema,
  requiredBindings: ["name", "email", "location"],
  glance(vm) {
    return {
      title: vm?.name || "Partner",
      subtitle: vm?.location || vm?.email,
      state: vm?.kind ? { tone: "info", label: vm.kind } : undefined,
    };
  },
  view({ vm, surface, bind }) {
    return (
      <main data-surface={surface} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <h1 style={{ margin: 0, fontSize: "16px", fontWeight: 640 }} {...bind.field("name")}>{vm?.name || "Partner"}</h1>
          {vm?.kind ? <span className="pill info" {...bind.field("kind")}>{vm.kind}</span> : null}
        </header>
        <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "6px 14px", margin: 0, fontSize: "13px" }}>
          <dt className="muted">Email</dt>
          <dd style={{ margin: 0 }} {...bind.field("email")}>{vm?.email || "—"}</dd>
          <dt className="muted">Phone</dt>
          <dd style={{ margin: 0 }} {...bind.field("phone")}>{vm?.phone || "—"}</dd>
          <dt className="muted">Location</dt>
          <dd style={{ margin: 0 }} {...bind.field("location")}>{vm?.location || "—"}</dd>
        </dl>
      </main>
    );
  },
});
