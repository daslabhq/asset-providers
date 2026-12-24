import { defineTool } from "@daslabhq/integration";
import { CONTACTS, create, withoutVerdict, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_create_contact",
  description: "Create a contact (customer or supplier) in PEAK. Search first with peak_list_contacts so the business does not end up with two.",
  requiresApproval: true,
  input: {
    name: { type: "string", description: "Registered or personal name." },
    type: {
      type: "number",
      description:
        "0 not specified, 1 limited partnership, 2 company limited, 3 public company limited, 4 shop, 5 individual, 6 body of persons, 7 other, 8 ordinary partnership, 9 foundation, 10 association, 11 joint venture.",
    },
    details: {
      type: "object",
      description:
        "Any other PEAK contact fields: code, taxNumber, branchCode (00000 is the head office), address, subDistrict, district, province, country, postCode, email, contactFirstName, contactLastName, contactPhoneNumber, contactEmail, contactFinanceType (0 both, 1 revenue only, 2 expenses only).",
    },
  },
  required: ["name", "type"],
  async run(input: { name: string; type: number; details?: Record<string, unknown> }, ctx: PeakContext) {
    const contact = await create(ctx, CONTACTS, { ...input.details, name: input.name, type: input.type });
    return { created: true, contact: withoutVerdict(contact) };
  },
});
