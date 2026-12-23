import { defineBrowse } from "@daslabhq/integration";
import { formatMoney, m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../lib/client";

const MOVE_TYPES = ["out_invoice", "out_refund", "in_invoice", "in_refund"];
const TYPE_LABEL: Record<string, string> = {
  out_invoice: "Customer Invoice",
  out_refund: "Credit Note",
  in_invoice: "Vendor Bill",
  in_refund: "Vendor Refund",
};
const PAY_LABEL: Record<string, string> = {
  not_paid: "Unpaid",
  in_payment: "In Payment",
  paid: "Paid",
  partial: "Partially Paid",
  reversed: "Reversed",
};

export default defineBrowse(async ({ search }, ctx: { credential: OdooCredential }) => {
  const q = String(search || "").trim();
  const domain: unknown[] = [["move_type", "in", MOVE_TYPES]];
  if (q) {
    domain.push("|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["ref", "ilike", q]);
  }

  const rows = await searchRead(ctx.credential, "account.move", domain, {
    fields: [
      "id",
      "name",
      "partner_id",
      "move_type",
      "state",
      "payment_state",
      "amount_total",
      "amount_residual",
      "currency_id",
      "invoice_date_due",
    ],
    order: "invoice_date desc, id desc",
    limit: 50,
  });

  return {
    items: rows.map((r: any) => {
      const name = str(r.name) && str(r.name) !== "/" ? str(r.name) : `Draft #${r.id}`;
      const partner = m2oName(r.partner_id);
      const paymentState = r.state === "draft" ? "Draft" : PAY_LABEL[str(r.payment_state)] || str(r.payment_state);
      const total = formatMoney(r.amount_total, r.currency_id);
      const due = formatMoney(r.amount_residual, r.currency_id);
      return {
        id: String(r.id),
        name,
        description: [partner, total, paymentState].filter(Boolean).join(" · "),
        metadata: {
          name,
          record_id: String(r.id),
          partner,
          move_type: TYPE_LABEL[str(r.move_type)] || str(r.move_type),
          payment_state: paymentState,
          total,
          due,
          due_date: str(r.invoice_date_due),
          url: recordUrl(ctx.credential, "account.move", r.id),
        },
      };
    }),
  };
});
