import { defineTool } from "@daslabhq/integration";
import { verifyOtp, type ThaiBulkSmsContext } from "../../../lib/client";

export default defineTool({
  name: "thaibulksms_verify_otp",
  description: "Verify a PIN entered by a recipient against the token returned by thaibulksms_request_otp.",
  input: {
    token: { type: "string", description: "OTP token returned by thaibulksms_request_otp." },
    pin: { type: "string", description: "PIN code submitted by the recipient." },
  },
  required: ["token", "pin"],
  async run(input: { token: string; pin: string }, ctx: ThaiBulkSmsContext) {
    const response = await verifyOtp(ctx, input.token.trim(), input.pin.trim());
    return { verified: response.status === "success", ...response };
  },
});
