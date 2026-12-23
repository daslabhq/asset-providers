import { defineTool } from "@daslabhq/integration";
import { clampLimit, m2oId, m2oName, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_webhooks",
  description:
    "List Odoo Automated Actions that send real-time webhooks (ir.actions.server with state='webhook' and their parent base.automation rules). Requires the Automation Rules (base_automation) module.",
  readOnly: true,
  input: {
    model: {
      type: "string",
      description: "Optional technical model name filter (e.g. 'sale.order', 'stock.picking', 'crm.lead').",
    },
    active_only: {
      type: "boolean",
      description: "If true, only return rules whose base.automation is active (default true).",
    },
    limit: { type: "number", description: "Max webhook rules to return (default 50, max 200)." },
  },
  async run(input, ctx: { credential: OdooCredential }) {
    const domain: unknown[] = [["state", "=", "webhook"]];
    if (typeof input.model === "string" && input.model.trim()) {
      domain.push(["model_name", "=", input.model.trim()]);
    }

    const actions = await searchRead(ctx.credential, "ir.actions.server", domain, {
      fields: ["id", "name", "model_name", "webhook_url", "webhook_field_ids", "base_automation_id"],
      limit: clampLimit(input.limit, 50),
      order: "id desc",
    });

    const autoIds = actions
      .map((a) => m2oId(a.base_automation_id))
      .filter((id): id is number => id != null);

    const autosById = new Map<number, Record<string, any>>();
    if (autoIds.length > 0) {
      const autos = await searchRead(
        ctx.credential,
        "base.automation",
        [["id", "in", autoIds]],
        {
          fields: ["id", "name", "active", "trigger", "filter_domain", "model_name", "last_run"],
          context: { active_test: false },
          limit: autoIds.length,
        },
      );
      for (const a of autos) autosById.set(Number(a.id), a);
    }

    const activeOnly = input.active_only !== false;
    const webhooks = actions
      .map((act) => {
        const autoId = m2oId(act.base_automation_id);
        const auto = autoId != null ? autosById.get(autoId) : null;
        return {
          action_id: act.id,
          automation_id: autoId,
          name: str(auto?.name) || str(act.name),
          model: str(act.model_name) || str(auto?.model_name),
          trigger: str(auto?.trigger) || null,
          filter_domain: str(auto?.filter_domain) || null,
          active: auto ? Boolean(auto.active) : true,
          webhook_url: str(act.webhook_url),
          field_count: Array.isArray(act.webhook_field_ids) ? act.webhook_field_ids.length : 0,
          automation_label: m2oName(act.base_automation_id) || null,
          last_run: str(auto?.last_run) || null,
        };
      })
      .filter((w) => !activeOnly || w.active);

    return { count: webhooks.length, webhooks };
  },
});
