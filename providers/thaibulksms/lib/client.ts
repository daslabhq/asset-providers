/**
 * ThaiBulkSMS REST API v2 & OTP API v2 client.
 *
 *   SMS API v2:  https://api-v2.thaibulksms.com   (HTTP Basic auth: api_key:api_secret)
 *   OTP API v2:  https://otp.thaibulksms.com/v2   (form/JSON key + secret)
 *
 * Centralizes credential validation, phone normalization, GSM-7 vs UCS-2 credit
 * estimation, and error decoding so each tool stays declarative.
 */
import type { ToolContext } from "@daslabhq/integration";

export interface ThaiBulkSmsCredential {
  api_key: string;
  api_secret: string;
  default_sender?: string;
  otp_key?: string;
  otp_secret?: string;
  webhook_secret?: string;
}

export type ThaiBulkSmsContext = Pick<ToolContext<ThaiBulkSmsCredential>, "credential">;

const SMS_API_BASE = "https://api-v2.thaibulksms.com";
const OTP_API_BASE = "https://otp.thaibulksms.com/v2";

// Basic GSM 03.38 7-bit character set (excluding extended table chars that cost 2 septets).
const GSM7_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM7_EXTENDED = "^{}\\[~]|€";

export interface CreditEstimate {
  encoding: "gsm7" | "unicode";
  characters: number;
  credits_per_recipient: number;
  non_gsm7_sample?: string[];
  warning?: string;
}

/**
 * Estimate SMS credit usage per recipient using ThaiBulkSMS's published rules:
 *   - GSM-7 (English): 160 chars = 1 credit, then 153 chars/part (306 = 2, 459 = 3)
 *   - UCS-2 (Thai/mixed/emoji/smart quotes): 70 chars = 1 credit, then 67 chars/part (134 = 2, 201 = 3)
 */
export function estimateSmsCredits(message: string): CreditEstimate {
  const nonGsm7: string[] = [];
  let gsmUnits = 0;

  for (const ch of message) {
    if (GSM7_BASIC.includes(ch)) {
      gsmUnits += 1;
    } else if (GSM7_EXTENDED.includes(ch)) {
      gsmUnits += 2;
    } else {
      if (nonGsm7.length < 5 && !nonGsm7.includes(ch)) nonGsm7.push(ch);
    }
  }

  if (nonGsm7.length === 0) {
    const credits = gsmUnits === 0 ? 0 : gsmUnits <= 160 ? 1 : Math.ceil(gsmUnits / 153);
    return { encoding: "gsm7", characters: gsmUnits, credits_per_recipient: credits };
  }

  const length = message.length;
  const credits = length === 0 ? 0 : length <= 70 ? 1 : Math.ceil(length / 67);
  const onlyPunctuation = nonGsm7.every((c) => !/[\u0E00-\u0E7F]/.test(c));
  return {
    encoding: "unicode",
    characters: length,
    credits_per_recipient: credits,
    non_gsm7_sample: nonGsm7,
    ...(onlyPunctuation
      ? { warning: "Contains non-GSM-7 characters (e.g. curly quotes or emoji), switching encoding from 160 to 70 chars/credit." }
      : {}),
  };
}

/** Normalize a single phone number or comma-separated list for ThaiBulkSMS v2. */
export function normalizeRecipients(input: string | string[]): string[] {
  const raw = Array.isArray(input) ? input : String(input || "").split(",");
  const cleaned = raw
    .map((n) => n.replace(/[\s\-().]/g, "").trim())
    .filter(Boolean);
  if (cleaned.length === 0) throw new Error("At least one recipient phone number is required.");
  if (cleaned.length > 500) throw new Error("ThaiBulkSMS accepts at most 500 recipients per SMS API call.");
  for (const num of cleaned) {
    if (!/^\+?\d{9,15}$/.test(num)) {
      throw new Error(`Invalid phone number "${num}". Use Thai format like 0812345678 or E.164 like +66812345678.`);
    }
  }
  return cleaned;
}

/** Fetch remaining Standard and Corporate SMS credit balances. */
export async function fetchCredits(ctx: ThaiBulkSmsContext): Promise<{
  standard: number | null;
  corporate: number | null;
  raw: Record<string, unknown>;
}> {
  const data = await smsRequest(ctx, "/credit", { method: "GET" });
  const remaining = (data.remaining_credit ?? data) as Record<string, unknown>;
  const standard = toNumberOrNull(remaining.standard ?? remaining.standard_credit ?? data.standard);
  const corporate = toNumberOrNull(remaining.corporate ?? remaining.corporate_credit ?? data.corporate);
  return { standard, corporate, raw: data };
}

/** Send an SMS via ThaiBulkSMS REST API v2 (`POST /sms`). */
export async function sendSms(
  ctx: ThaiBulkSmsContext,
  params: {
    recipients: string[];
    message: string;
    sender?: string;
    force?: "standard" | "corporate";
    scheduled_delivery?: string;
    shorten_url?: boolean;
    tracking_url?: string;
    expire?: string;
  },
): Promise<Record<string, unknown>> {
  const body = new URLSearchParams();
  body.set("msisdn", params.recipients.join(","));
  body.set("message", params.message);
  const sender = params.sender?.trim() || ctx.credential.default_sender?.trim();
  if (sender) body.set("sender", sender);
  if (params.force) body.set("force", params.force);
  if (params.scheduled_delivery) body.set("scheduled_delivery", params.scheduled_delivery);
  if (params.shorten_url !== undefined) body.set("shorten_url", String(params.shorten_url));
  if (params.tracking_url) body.set("tracking_url", params.tracking_url);
  if (params.expire) body.set("expire", params.expire);

  return await smsRequest(ctx, "/sms", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
}

/** Request an OTP PIN via ThaiBulkSMS OTP API v2 (`POST /v2/otp/request`). */
export async function requestOtp(
  ctx: ThaiBulkSmsContext,
  msisdn: string,
): Promise<Record<string, unknown>> {
  const { key, secret } = requireOtpCreds(ctx);
  const body = new URLSearchParams({ key, secret, msisdn });
  return await otpRequest("/otp/request", body);
}

/** Verify an OTP PIN via ThaiBulkSMS OTP API v2 (`POST /v2/otp/verify`). */
export async function verifyOtp(
  ctx: ThaiBulkSmsContext,
  token: string,
  pin: string,
): Promise<Record<string, unknown>> {
  const { key, secret } = requireOtpCreds(ctx);
  const body = new URLSearchParams({ key, secret, token, pin });
  return await otpRequest("/otp/verify", body);
}

// ── Transport helpers ────────────────────────────────────────────────────────

async function smsRequest(
  ctx: ThaiBulkSmsContext,
  path: string,
  init: RequestInit,
): Promise<Record<string, unknown>> {
  const key = ctx.credential.api_key?.trim();
  const secret = ctx.credential.api_secret?.trim();
  if (!key || !secret) {
    throw new Error("Missing ThaiBulkSMS api_key or api_secret. Generate them at https://dashboard.thaibulksms.com/developer-settings/");
  }
  const auth = Buffer.from(`${key}:${secret}`).toString("base64");
  const res = await fetch(`${SMS_API_BASE}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: `Basic ${auth}`,
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  return await parseApiResponse(res, `ThaiBulkSMS ${init.method || "GET"} ${path}`);
}

async function otpRequest(path: string, body: URLSearchParams): Promise<Record<string, unknown>> {
  const res = await fetch(`${OTP_API_BASE}${path}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  return await parseApiResponse(res, `ThaiBulkSMS OTP POST ${path}`);
}

function requireOtpCreds(ctx: ThaiBulkSmsContext): { key: string; secret: string } {
  const key = (ctx.credential.otp_key || ctx.credential.api_key)?.trim();
  const secret = (ctx.credential.otp_secret || ctx.credential.api_secret)?.trim();
  if (!key || !secret) {
    throw new Error("Missing OTP App Key/Secret. Set otp_key and otp_secret on the ThaiBulkSMS account (from otp-manager.thaibulksms.com).");
  }
  return { key, secret };
}

async function parseApiResponse(res: Response, label: string): Promise<Record<string, unknown>> {
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    if (!res.ok) throw new Error(`${label} failed (${res.status}): ${text.slice(0, 240)}`);
    return { raw: text };
  }
  if (!res.ok) {
    const errObj = json.error as Record<string, unknown> | undefined;
    const msg =
      (typeof errObj?.description === "string" && errObj.description) ||
      (typeof errObj?.name === "string" && errObj.name) ||
      (typeof json.message === "string" && json.message) ||
      (typeof json.error === "string" && json.error) ||
      text.slice(0, 240);
    throw new Error(`${label} failed (${res.status}): ${msg}`);
  }
  return json;
}

function toNumberOrNull(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}
