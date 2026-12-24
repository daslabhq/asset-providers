import { defineTool } from "@daslabhq/integration";
import { environment, field, request, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_get_business",
  description:
    "Get the connected PEAK business: legal name, tax ID, branch code, VAT registration, package, the signed-in user, and whether this is Production or UAT test data.",
  readOnly: true,
  input: {},
  async run(_input, ctx: PeakContext) {
    const { merchant = {}, user = {} } = field(await request(ctx, "/User/detail"), "PeakUser")?.userMerchant ?? {};
    return {
      environment: environment(ctx.credential),
      business: {
        name: merchant.name,
        taxNumber: merchant.taxNumber,
        branchCode: merchant.branchCode,
        isVat: merchant.isVat,
        package: merchant.package,
        address: [merchant.address, merchant.subDistrict, merchant.district, merchant.province, merchant.postCode].filter(Boolean).join(" "),
        email: merchant.email,
        website: merchant.website,
        expiredDateTime: merchant.expiredDateTime,
      },
      user: { displayName: user.displayName, email: user.email },
    };
  },
});
