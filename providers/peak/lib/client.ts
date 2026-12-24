/**
 * PEAK Open API client (Thai cloud accounting, peakaccount.com).
 *
 * PEAK quirks handled here once so individual tools stay declarative:
 *   - Every call carries Time-Stamp (UTC, yyyyMMddHHmmss), Time-Signature
 *     (HMAC-SHA1 of the timestamp keyed by the Connect ID), Client-Token and
 *     User-Token.
 *   - The Client-Token is minted from the Connect ID and Key and lives 24
 *     hours. Minting is capped at 10 a minute, so it is kept in ctx.cache.
 *   - Production and UAT are separate hosts with separate credentials.
 *   - PEAK answers HTTP 200 and puts the verdict in `resCode`: once on the
 *     envelope and again on each item. A create whose envelope says 200 can
 *     hold a document that was rejected, so writes check both.
 */
import type { ToolContext } from "@daslabhq/integration";

export interface PeakCredential {
  connect_id: string;
  connect_key: string;
  user_token: string;
  environment?: string;
}

export type PeakContext = Pick<ToolContext<PeakCredential>, "credential" | "cache">;

const BASE_URLS = {
  production: "https://api.peakaccount.com/api/v1",
  uat: "https://peakengineapidev.azurewebsites.net/api/v1",
};

// ════════════════════════════════════════════════════════════════════
// Resources: how PEAK names each one on the wire
// ════════════════════════════════════════════════════════════════════

export interface Resource {
  /** URL segment. The envelope is this, prefixed: PeakInvoices. */
  segment: string;
  /** The array inside the envelope. */
  items: string;
}

export interface DocumentFamily extends Resource {
  label: string;
  /** Has a Draft state, and with it an approve endpoint. */
  drafts: boolean;
  /** The list endpoint can include what is still owed. */
  remainAmount?: boolean;
}

/** The nine document families: sales side first, then purchasing. */
export const FAMILIES: Record<string, DocumentFamily> = {
  quotations: { segment: "Quotations", items: "quotations", label: "Quotation", drafts: true },
  invoices: { segment: "Invoices", items: "invoices", label: "Invoice", drafts: true, remainAmount: true },
  receipts: { segment: "Receipts", items: "receipts", label: "Receipt", drafts: true },
  billing_notes: { segment: "BillingNotes", items: "billingNotes", label: "Billing note", drafts: false },
  credit_notes: { segment: "CreditNotes", items: "creditNotes", label: "Credit note", drafts: false },
  purchase_orders: { segment: "PurchaseOrders", items: "purchaseOrders", label: "Purchase order", drafts: true },
  expenses: { segment: "Expenses", items: "expenses", label: "Expense", drafts: true, remainAmount: true },
  billing_notes_expenses: { segment: "BillingNotesExpenses", items: "billingNotesExpenses", label: "Billing note received", drafts: false },
  credit_notes_expenses: { segment: "CreditNotesExpenses", items: "creditNotesExpenses", label: "Credit note received", drafts: false },
};

export const DOCUMENT_TYPES = Object.keys(FAMILIES);
export const DRAFTABLE_TYPES = DOCUMENT_TYPES.filter((type) => FAMILIES[type]!.drafts);

export const CONTACTS: Resource = { segment: "Contacts", items: "contacts" };
export const PRODUCTS: Resource = { segment: "Products", items: "products" };
export const SERVICES: Resource = { segment: "Services", items: "services" };

export function family(type: unknown): DocumentFamily {
  const found = FAMILIES[String(type)];
  if (!found) throw new Error(`Unknown document_type '${type}'. Use one of: ${DOCUMENT_TYPES.join(", ")}`);
  return found;
}

// ════════════════════════════════════════════════════════════════════
// Operations (used by all tools and browse handlers)
// ════════════════════════════════════════════════════════════════════

export type Query = Record<string, string | number | undefined>;

/** List one page of a resource. */
export async function list(ctx: PeakContext, resource: Resource, query: Query): Promise<{ total: number | null; items: any[] }> {
  const { items, envelope } = unwrap(await request(ctx, `/${resource.segment}/list`, { query }), resource);
  const total = Object.entries(envelope).find(([key]) => key.startsWith("total"))?.[1];
  return { total: typeof total === "number" ? total : null, items };
}

/** Get one item by PEAK id or human-facing code; throws when PEAK has none. */
export async function get(ctx: PeakContext, resource: Resource, ref: Ref): Promise<any> {
  const { items } = unwrap(await request(ctx, `/${resource.segment}`, { query: refOf(ref) }), resource);
  const item = items[0];
  if (!item) throw new Error(`PEAK has nothing in ${resource.segment} with ${describeRef(ref)}`);
  assertAccepted(item);
  return item;
}

/** Create one item and return it as PEAK stored it. */
export async function create(ctx: PeakContext, resource: Resource, item: Record<string, unknown>, query: Query = {}): Promise<any> {
  const body = { [`Peak${resource.segment}`]: { [resource.items]: [item] } };
  const created = unwrap(await request(ctx, `/${resource.segment}`, { method: "POST", body, query }), resource).items[0];
  if (!created) throw new Error(`PEAK accepted the request but returned no ${resource.segment} item. List them before trying again.`);
  assertAccepted(created);
  return created;
}

/** Approve or void a document. PEAK answers with a bare verdict. */
export async function transition(ctx: PeakContext, doc: DocumentFamily, action: "approve" | "void", ref: Ref): Promise<void> {
  await request(ctx, `/${doc.segment}/${action}`, { method: "POST", body: { [`Peak${doc.segment}`]: refOf(ref) } });
}

/** An authenticated call. Throws when PEAK rejects it, whatever the HTTP status. */
export async function request(ctx: PeakContext, path: string, options: RequestOptions = {}): Promise<any> {
  const cached = readSession(ctx);
  const session = cached ?? (await openSession(ctx));
  let reply = await send(ctx, session, path, options);
  // A cached Client-Token can be revoked before its 24 hours are up.
  if (cached && rejectsClientToken(reply)) reply = await send(ctx, await openSession(ctx), path, options);
  return acceptedBody(reply);
}

// ════════════════════════════════════════════════════════════════════
// Shaping & validation helpers
// ════════════════════════════════════════════════════════════════════

export interface Ref {
  id?: string;
  code?: string;
}

/** Page and search parameters every list endpoint takes. PEAK allows 100 a page. */
export function paging(input: { page?: number; limit?: number; search_text?: string }, fallback = 20): Query {
  return {
    page: Math.max(1, Math.floor(Number(input.page) || 1)),
    limit: Math.min(100, Math.max(1, Math.floor(Number(input.limit) || fallback))),
    searchText: input.search_text?.trim() || undefined,
  };
}

/** `20260925` or `2026-09-25` → `20260925`. */
export function peakDate(value: unknown, name: string): string | undefined {
  if (value == null || value === "") return undefined;
  const digits = String(value).replace(/-/g, "");
  if (!/^\d{8}$/.test(digits)) throw new Error(`${name} must be a date as yyyyMMdd`);
  return digits;
}

/** `20260925` → `2026-09-25`. */
export function isoDate(value: unknown): string {
  return String(value ?? "").replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
}

export function formatBaht(amount: unknown): string {
  if (typeof amount !== "number") return "";
  return `฿${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** The fields a list row carries. Absent ones stay absent. */
export function summarizeDocument(d: any) {
  return {
    id: d.id,
    code: d.code,
    status: d.status,
    issuedDate: d.issuedDate,
    dueDate: d.dueDate,
    contactId: d.contactId,
    contactCode: d.contactCode,
    isTaxInvoice: d.isTaxInvoice,
    netAmount: d.netAmount,
    remainAmount: d.remainAmount,
    onlineViewLink: d.onlineViewLink,
  };
}

/** PEAK's per-item verdict is for this client, not the reader. */
export function withoutVerdict(item: any) {
  const { resCode, resDesc, ...rest } = item ?? {};
  return rest;
}

/** Typed by hand in some forms, so it is read loosely, and never guessed: a wrong host reads like a wrong key. */
export function environment(credential: PeakCredential): keyof typeof BASE_URLS {
  const typed = String(credential?.environment ?? "").trim();
  if (!typed || /^(prod|live)/i.test(typed)) return "production";
  if (/^(uat|test|sandbox)/i.test(typed)) return "uat";
  throw new Error(`Environment '${typed}' is not one PEAK has. Use production or uat.`);
}

function refOf(ref: Ref): { id: string } | { code: string } {
  const id = String(ref.id ?? "").trim();
  const code = String(ref.code ?? "").trim();
  if (id) return { id };
  if (code) return { code };
  throw new Error("Pass either id or code");
}

function describeRef(ref: Ref): string {
  return Object.entries(refOf(ref)).map(([key, value]) => `${key} '${value}'`).join("");
}

// ════════════════════════════════════════════════════════════════════
// Session: the Client-Token, and how this Connect ID signs
// ════════════════════════════════════════════════════════════════════

type SignatureEncoding = "hex" | "base64";
type KeyField = "connectKey" | "password";

interface Session {
  clientToken: string;
  encoding: SignatureEncoding;
}

/**
 * PEAK never names the signature's encoding. Its UAT host takes hex and refuses
 * base64 ("TimeSignature Unauthorized"); base64 stays as the fallback in case
 * production differs.
 */
const ENCODINGS: SignatureEncoding[] = ["hex", "base64"];

/** What the Connect Key is called: the API reference says connectKey, the Client Token guide password. */
const KEY_FIELDS: KeyField[] = ["connectKey", "password"];

/** Half an hour short of the token's 24 hours. */
const SESSION_TTL_SECONDS = 23.5 * 60 * 60;

function readSession(ctx: PeakContext): Session | undefined {
  return ctx.cache?.get(sessionKey(ctx)) as Session | undefined;
}

function sessionKey(ctx: PeakContext): string {
  return `session:${environment(ctx.credential)}:${ctx.credential.connect_id}`;
}

/** Mint a Client-Token, asking another way only where that could help. */
async function openSession(ctx: PeakContext): Promise<Session> {
  let refusal = "";
  for (const encoding of ENCODINGS) {
    for (const keyField of KEY_FIELDS) {
      const { token, reason, final } = await mint(ctx.credential, encoding, keyField);
      if (token) {
        const session: Session = { clientToken: token, encoding };
        ctx.cache?.set(sessionKey(ctx), session, SESSION_TTL_SECONDS);
        return session;
      }
      if (final) throw mintError(ctx, reason);
      refusal = reason;
      if (refusesSignature(reason)) break;
    }
    // A signature PEAK read leaves the credentials themselves to blame.
    if (!refusesSignature(refusal)) break;
  }
  throw mintError(ctx, refusal);
}

function refusesSignature(reason: string): boolean {
  return /signature/i.test(reason);
}

function mintError(ctx: PeakContext, reason: string): Error {
  const env = environment(ctx.credential);
  const other = env === "production" ? "uat" : "production";
  return new Error(
    `PEAK did not issue a client token (${env}): ${reason}. ` +
      `Check the Connect ID and Connect Key, and that PEAK issued them for ${env} rather than ${other}.`,
  );
}

/** `final` means asking another way cannot help: a rate limit or an outage. */
async function mint(
  credential: PeakCredential,
  encoding: SignatureEncoding,
  keyField: KeyField,
): Promise<{ token?: string; reason: string; final?: boolean }> {
  const connectId = requireText(credential?.connect_id, "connect_id");
  const connectKey = requireText(credential?.connect_key, "connect_key");
  const res = await fetch(`${baseUrl(credential)}/ClientToken`, {
    method: "POST",
    headers: { ...(await signedHeaders(connectId, encoding)), "Content-Type": "application/json" },
    body: JSON.stringify({ PeakClientToken: { connectId, [keyField]: connectKey } }),
  });
  const text = await res.text();
  if (!res.ok) return { reason: `HTTP ${res.status}: ${text.slice(0, 200)}`, final: res.status === 429 || res.status >= 500 };
  const verdict = field(safeJson(text), "PeakClientToken") ?? {};
  return {
    token: verdict.token || undefined,
    reason: verdict.resDesc || "no token in the response",
    final: String(verdict.resCode) === "500",
  };
}

// ════════════════════════════════════════════════════════════════════
// Transport
// ════════════════════════════════════════════════════════════════════

export interface RequestOptions {
  method?: "GET" | "POST";
  query?: Query;
  body?: unknown;
}

interface Reply {
  status: number;
  text: string;
  body: any;
}

async function send(ctx: PeakContext, session: Session, path: string, { method = "GET", query, body }: RequestOptions): Promise<Reply> {
  const url = new URL(baseUrl(ctx.credential) + path);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  const res = await fetch(url, {
    method,
    headers: {
      ...(await signedHeaders(requireText(ctx.credential?.connect_id, "connect_id"), session.encoding)),
      "Client-Token": session.clientToken,
      "User-Token": requireText(ctx.credential?.user_token, "user_token"),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, text, body: safeJson(text) };
}

async function signedHeaders(connectId: string, encoding: SignatureEncoding): Promise<Record<string, string>> {
  const timestamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
  return {
    Accept: "application/json",
    "Time-Stamp": timestamp,
    "Time-Signature": await hmacSha1(connectId, timestamp, encoding),
  };
}

async function hmacSha1(key: string, message: string, encoding: SignatureEncoding): Promise<string> {
  const bytes = new TextEncoder();
  const hmacKey = await crypto.subtle.importKey("raw", bytes.encode(key), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", hmacKey, bytes.encode(message)));
  if (encoding === "hex") return [...signature].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return btoa(String.fromCharCode(...signature));
}

function baseUrl(credential: PeakCredential): string {
  return BASE_URLS[environment(credential)];
}

/**
 * A dead Client-Token gets resCode 600, "Invalid Client Token". The code alone
 * says too little: PEAK gives 600 for other refusals, and 403 for a locked
 * accounting period.
 */
function rejectsClientToken(reply: Reply): boolean {
  if (reply.status === 401 || reply.status === 403) return true;
  const verdict = verdictOf(reply.body);
  return !!verdict && String(verdict.resCode) !== "200" && /client\s*-?token/i.test(String(verdict.resDesc ?? ""));
}

function acceptedBody(reply: Reply): any {
  if (reply.status === 429) {
    const wait = reply.body?.retryAfterSeconds;
    throw new Error(`PEAK rate limit reached${wait ? `; try again in ${wait} seconds` : ""}`);
  }
  if (reply.status < 200 || reply.status >= 300) throw new Error(`PEAK HTTP ${reply.status}: ${reply.text.slice(0, 300)}`);
  if (!reply.body || typeof reply.body !== "object") throw new Error(`PEAK returned something other than JSON: ${reply.text.slice(0, 200)}`);
  const verdict = verdictOf(reply.body);
  if (verdict) assertAccepted(verdict);
  return reply.body;
}

function assertAccepted(verdict: { resCode?: unknown; resDesc?: unknown }): void {
  if (verdict.resCode === undefined || String(verdict.resCode) === "200") return;
  throw new Error(`PEAK rejected the request (${verdict.resCode}): ${verdict.resDesc || "no reason given"}`);
}

/** The verdict sits on the body itself, or on its one envelope. */
function verdictOf(body: any): { resCode?: unknown; resDesc?: unknown } | undefined {
  if (!body || typeof body !== "object") return undefined;
  if ("resCode" in body) return body;
  return Object.values(body).find((value): value is any => !!value && typeof value === "object" && "resCode" in value);
}

function unwrap(body: any, resource: Resource): { envelope: any; items: any[] } {
  const envelope = field(body, `Peak${resource.segment}`) ?? {};
  const items = envelope[resource.items];
  return { envelope, items: Array.isArray(items) ? items : [] };
}

/** PEAK spells envelopes both ways: PeakInvoices in examples, peakInvoices in schemas. */
export function field(body: any, name: string): any {
  return body?.[name] ?? body?.[name.charAt(0).toLowerCase() + name.slice(1)];
}

function requireText(value: unknown, name: string): string {
  const text = String(value ?? "").trim();
  if (!text) throw new Error(`${name} is missing on the PEAK account`);
  return text;
}

function safeJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
