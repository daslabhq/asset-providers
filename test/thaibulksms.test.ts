import { afterEach, describe, expect, test } from "bun:test";
import {
  estimateSmsCredits,
  fetchCredits,
  normalizeRecipients,
  requestOtp,
  sendSms,
  verifyOtp,
  type ThaiBulkSmsContext,
} from "../providers/thaibulksms/lib/client";
import checkHealth from "../providers/thaibulksms/cells/account/health";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

function ctx(overrides: Partial<ThaiBulkSmsContext["credential"]> = {}): ThaiBulkSmsContext {
  return {
    credential: {
      api_key: "key_test_123",
      api_secret: "sec_test_456",
      default_sender: "DEMO",
      ...overrides,
    },
  };
}

describe("estimateSmsCredits", () => {
  test("counts GSM-7 English messages at 160 chars for 1 credit, then 153 chars/part", () => {
    expect(estimateSmsCredits("Hello world")).toEqual({
      encoding: "gsm7",
      characters: 11,
      credits_per_recipient: 1,
    });
    expect(estimateSmsCredits("a".repeat(160)).credits_per_recipient).toBe(1);
    expect(estimateSmsCredits("a".repeat(161)).credits_per_recipient).toBe(2);
    expect(estimateSmsCredits("a".repeat(306)).credits_per_recipient).toBe(2);
    expect(estimateSmsCredits("a".repeat(307)).credits_per_recipient).toBe(3);
  });

  test("counts Thai Unicode messages at 70 chars for 1 credit, then 67 chars/part", () => {
    const thai = estimateSmsCredits("สวัสดีครับ");
    expect(thai.encoding).toBe("unicode");
    expect(thai.credits_per_recipient).toBe(1);
    expect(thai.warning).toBeUndefined();
    expect(estimateSmsCredits("ก".repeat(71)).credits_per_recipient).toBe(2);
  });

  test("warns when English text accidentally triggers UCS-2 via curly quotes or emoji", () => {
    const res = estimateSmsCredits("Don\u2019t forget your appointment!");
    expect(res.encoding).toBe("unicode");
    expect(res.warning).toContain("non-GSM-7");
    expect(res.non_gsm7_sample).toContain("\u2019");
  });
});

describe("normalizeRecipients", () => {
  test("strips separators and validates Thai and E.164 numbers", () => {
    expect(normalizeRecipients("081-234-5678, +66 89 999 8888")).toEqual([
      "0812345678",
      "+66899998888",
    ]);
  });

  test("rejects empty or invalid numbers", () => {
    expect(() => normalizeRecipients("")).toThrow(/At least one/);
    expect(() => normalizeRecipients("not-a-phone")).toThrow(/Invalid phone number/);
  });
});

describe("ThaiBulkSMS REST API v2 & OTP API v2 client", () => {
  test("fetchCredits authenticates with HTTP Basic and parses standard + corporate balances", async () => {
    let seenAuth = "";
    let seenUrl = "";
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(url);
      seenAuth = (init?.headers as Record<string, string>)?.Authorization || "";
      return Response.json({ remaining_credit: { standard: 10, corporate: 25 } });
    }) as typeof fetch;

    const credits = await fetchCredits(ctx());
    expect(seenUrl).toBe("https://api-v2.thaibulksms.com/credit");
    expect(seenAuth).toBe(`Basic ${Buffer.from("key_test_123:sec_test_456").toString("base64")}`);
    expect(credits.standard).toBe(10);
    expect(credits.corporate).toBe(25);
  });

  test("sendSms form-encodes recipients, message, default sender, and credit type", async () => {
    let seenBody = "";
    globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      seenBody = String(init?.body || "");
      return Response.json({ remaining_credit: 9, total_use_credit: 1, phone_number_list: [] });
    }) as typeof fetch;

    await sendSms(ctx(), { recipients: ["0812345678"], message: "Hello", force: "corporate" });
    const params = new URLSearchParams(seenBody);
    expect(params.get("msisdn")).toBe("0812345678");
    expect(params.get("message")).toBe("Hello");
    expect(params.get("sender")).toBe("DEMO");
    expect(params.get("force")).toBe("corporate");
  });

  test("requestOtp and verifyOtp prefer otp_key/otp_secret when configured", async () => {
    const calls: Array<{ url: string; params: URLSearchParams }> = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), params: new URLSearchParams(String(init?.body || "")) });
      return Response.json({ status: "success", token: "tok_123", refno: "AB12" });
    }) as typeof fetch;

    const c = ctx({ otp_key: "otp_k", otp_secret: "otp_s" });
    await requestOtp(c, "0812345678");
    await verifyOtp(c, "tok_123", "123456");

    expect(calls[0]!.url).toBe("https://otp.thaibulksms.com/v2/otp/request");
    expect(calls[0]!.params.get("key")).toBe("otp_k");
    expect(calls[0]!.params.get("secret")).toBe("otp_s");
    expect(calls[1]!.url).toBe("https://otp.thaibulksms.com/v2/otp/verify");
    expect(calls[1]!.params.get("token")).toBe("tok_123");
    expect(calls[1]!.params.get("pin")).toBe("123456");
  });

  test("health reports pass with balances and fail on 401", async () => {
    globalThis.fetch = (async () =>
      Response.json({ remaining_credit: { standard: 10, corporate: 10 } })) as typeof fetch;
    const ok = await checkHealth.run({}, ctx());
    expect(ok.status).toBe("pass");
    expect(ok.output).toContain("Corporate: 10");
    expect(ok.output).toContain("Standard: 10");

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: { description: "Invalid credentials" } }), { status: 401 })) as typeof fetch;
    const bad = await checkHealth.run({}, ctx());
    expect(bad.status).toBe("fail");
    expect(bad.output).toContain("Invalid credentials");
  });
});
