import { z } from "zod";
import { defineCell } from "@daslab/cell";

export const ProductSchema = z.object({
  name: z.string(),
  record_id: z.string().optional(),
  sku: z.string().optional(),
  price: z.string().optional(),
  qty_on_hand: z.string().optional(),
  category: z.string().optional(),
  url: z.string().optional(),
});

export default defineCell({
  id: "odoo/product",
  name: "Odoo Product",
  style: "house",
  defaultSize: "medium",
  supportedSizes: ["icon", "row", "small", "medium", "large"],
  schema: ProductSchema,
  requiredBindings: ["name", "price", "qty_on_hand"],
  glance(vm) {
    return {
      title: vm?.name || "Product",
      subtitle: vm?.sku || vm?.category,
      figure: vm?.price || "—",
      delta: vm?.qty_on_hand,
    };
  },
  view({ vm, surface, bind }) {
    return (
      <main data-surface={surface} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <div>
            {vm?.category ? <div className="kicker" {...bind.field("category")}>{vm.category}</div> : null}
            <h1 style={{ margin: 0, fontSize: "16px", fontWeight: 640 }} {...bind.field("name")}>{vm?.name || "Product"}</h1>
          </div>
          {vm?.sku ? <span className="pill" {...bind.field("sku")}>{vm.sku}</span> : null}
        </header>
        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">Price</div>
            <div className="big" style={{ fontSize: "18px" }} {...bind.metric("price")}>{vm?.price || "—"}</div>
          </div>
          <div className="card" style={{ padding: "8px 10px" }}>
            <div className="kicker">On Hand</div>
            <div className="big" style={{ fontSize: "18px" }} {...bind.metric("qty_on_hand")}>{vm?.qty_on_hand || "—"}</div>
          </div>
        </section>
      </main>
    );
  },
});
