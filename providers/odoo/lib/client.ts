/**
 * Odoo External API client — dual-protocol (Odoo 19+ JSON-2 & Odoo 14–20 JSON-RPC).
 *
 * Protocol selection:
 *   - No `username` set → JSON-2 (`POST /json/2/<model>/<method>` with
 *     `Authorization: bearer <api_key>` and optional `X-Odoo-Database`).
 *     Zero auth handshake, native on Odoo 19+.
 *   - `username` set    → JSON-RPC (`POST /jsonrpc` with `X-Odoo-Database`,
 *     `common.authenticate` → cached uid → `object.execute_kw`). Works across
 *     Odoo 14–20 with both API keys and demo passwords; automatically falls
 *     back to JSON-2 if `/jsonrpc` is absent (Odoo 22+).
 *
 * Odoo quirks handled here once so individual tools stay declarative:
 *   - Multi-database servers require the `X-Odoo-Database` header on every call.
 *   - Unset values come back as `false` instead of `null`; many2one fields come
 *     back as `[id, "Display Name"]`. Helpers below normalize both cleanly.
 *   - Missing optional modules (e.g. CRM or Inventory not installed) surface an
 *     actionable error naming the missing model.
 */

export interface OdooCredential {
  base_url: string;
  api_key: string;
  database?: string;
  username?: string;
  display_name?: string;
}

export interface SearchReadOptions {
  fields?: string[];
  limit?: number;
  offset?: number;
  order?: string;
  context?: Record<string, unknown>;
}

// ════════════════════════════════════════════════════════════════════
// High-level ORM operations (used by all tools and browse handlers)
// ════════════════════════════════════════════════════════════════════

/** Search and read records from any Odoo model. */
export async function searchRead<T = Record<string, any>>(
  credential: OdooCredential,
  model: string,
  domain: unknown[] = [],
  options: SearchReadOptions = {},
): Promise<T[]> {
  const kwargs: Record<string, unknown> = {};
  if (options.fields?.length) kwargs.fields = options.fields;
  if (options.limit != null) kwargs.limit = clampLimit(options.limit);
  if (options.offset != null && options.offset > 0) kwargs.offset = options.offset;
  if (options.order) kwargs.order = options.order;
  if (options.context) kwargs.context = options.context;

  const result = await callOrm(credential, model, "search_read", {
    json2: { domain, ...kwargs },
    rpcArgs: [domain],
    rpcKwargs: kwargs,
  });
  return Array.isArray(result) ? (result as T[]) : [];
}

/** Read specific records by numeric IDs. */
export async function readRecords<T = Record<string, any>>(
  credential: OdooCredential,
  model: string,
  ids: number[],
  fields?: string[],
  context?: Record<string, unknown>,
): Promise<T[]> {
  if (ids.length === 0) return [];
  const kwargs: Record<string, unknown> = {};
  if (fields?.length) kwargs.fields = fields;
  if (context) kwargs.context = context;

  const result = await callOrm(credential, model, "read", {
    json2: { ids, ...kwargs },
    rpcArgs: [ids],
    rpcKwargs: kwargs,
  });
  return Array.isArray(result) ? (result as T[]) : [];
}

/** Count records matching a domain without transferring field payloads. */
export async function searchCount(
  credential: OdooCredential,
  model: string,
  domain: unknown[] = [],
  context?: Record<string, unknown>,
): Promise<number> {
  const kwargs = context ? { context } : {};
  const result = await callOrm(credential, model, "search_count", {
    json2: { domain, ...kwargs },
    rpcArgs: [domain],
    rpcKwargs: kwargs,
  });
  return Number(result ?? 0);
}

/**
 * Server-side GROUP BY aggregation across any Odoo model.
 * Uses `formatted_read_group` on Odoo 19–20+ and falls back transparently to
 * legacy `read_group` on Odoo 14–18.
 */
export async function readGroup(
  credential: OdooCredential,
  model: string,
  domain: unknown[] = [],
  groupby: string[] = [],
  aggregates: string[] = ["__count"],
  options: { limit?: number; offset?: number; order?: string } = {},
): Promise<Record<string, any>[]> {
  const aggList = aggregates.length ? aggregates : ["__count"];
  const limit = options.limit != null ? clampLimit(options.limit, 50, 200) : undefined;
  const json2Body: Record<string, unknown> = {
    domain,
    groupby,
    aggregates: aggList,
    ...(limit != null ? { limit } : {}),
    ...(options.offset ? { offset: options.offset } : {}),
    ...(options.order ? { order: options.order } : {}),
  };
  const rpcKwargs: Record<string, unknown> = {
    groupby,
    aggregates: aggList,
    ...(limit != null ? { limit } : {}),
    ...(options.offset ? { offset: options.offset } : {}),
    ...(options.order ? { order: options.order } : {}),
  };

  try {
    const res = await callOrm(credential, model, "formatted_read_group", {
      json2: json2Body,
      rpcArgs: [domain],
      rpcKwargs,
    });
    return Array.isArray(res) ? res : [];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const missingMethod =
      msg.includes("formatted_read_group") &&
      (msg.includes("AttributeError") || msg.includes("has no attribute") || msg.includes("404") || msg.includes("not found"));
    if (!missingMethod) throw err;

    // Legacy Odoo 14–18 read_group fallback
    const fields = aggList.filter((a) => a !== "__count");
    const legacyKwargs: Record<string, unknown> = {
      lazy: false,
      ...(limit != null ? { limit } : {}),
      ...(options.offset ? { offset: options.offset } : {}),
      ...(options.order ? { orderby: options.order } : {}),
    };
    const res = await callOrm(credential, model, "read_group", {
      json2: { domain, fields, groupby, ...legacyKwargs },
      rpcArgs: [domain, fields, groupby],
      rpcKwargs: legacyKwargs,
    });
    return Array.isArray(res) ? res : [];
  }
}

/** Inspect field metadata on a model via `fields_get`. */
export async function fieldsGet(
  credential: OdooCredential,
  model: string,
  attributes: string[] = ["string", "type", "required", "readonly", "relation", "selection", "help"],
): Promise<Record<string, any>> {
  const result = await callOrm(credential, model, "fields_get", {
    json2: { attributes },
    rpcArgs: [],
    rpcKwargs: { attributes },
  });
  return (result && typeof result === "object" ? result : {}) as Record<string, any>;
}

/** Create a single record and return its numeric ID. */
export async function createRecord(
  credential: OdooCredential,
  model: string,
  values: Record<string, unknown>,
  context?: Record<string, unknown>,
): Promise<number> {
  const kwargs = context ? { context } : {};
  const result = await callOrm(credential, model, "create", {
    json2: { vals_list: [values], ...kwargs },
    rpcArgs: [values],
    rpcKwargs: kwargs,
  });
  if (Array.isArray(result)) return Number(result[0]);
  return Number(result);
}

/** Update one or more records by ID. */
export async function writeRecords(
  credential: OdooCredential,
  model: string,
  ids: number[],
  values: Record<string, unknown>,
  context?: Record<string, unknown>,
): Promise<boolean> {
  const kwargs = context ? { context } : {};
  const result = await callOrm(credential, model, "write", {
    json2: { ids, vals: values, ...kwargs },
    rpcArgs: [ids, values],
    rpcKwargs: kwargs,
  });
  return Boolean(result);
}

/** Call any public ORM method on a model (e.g. `action_confirm`, `action_post`). */
export async function callMethod(
  credential: OdooCredential,
  model: string,
  method: string,
  ids: number[] = [],
  kwargs: Record<string, unknown> = {},
): Promise<any> {
  if (method.startsWith("_")) {
    throw new Error(`Private Odoo methods ('${method}') cannot be invoked remotely.`);
  }
  const rpcArgs = ids.length > 0 ? [ids] : [];
  const json2Body = ids.length > 0 ? { ids, ...kwargs } : { ...kwargs };
  return callOrm(credential, model, method, {
    json2: json2Body,
    rpcArgs,
    rpcKwargs: kwargs,
  });
}

/** Post an internal note (`mail.mt_note`) to any mail-enabled record's chatter. */
export async function postChatterNote(
  credential: OdooCredential,
  model: string,
  recordId: number,
  body: string,
  subject?: string,
): Promise<any> {
  const kwargs: Record<string, unknown> = {
    body,
    message_type: "comment",
    subtype_xmlid: "mail.mt_note",
    ...(subject ? { subject } : {}),
  };
  return callMethod(credential, model, "message_post", [recordId], kwargs);
}

/** Fetch Odoo server version metadata (works without auth on every version). */
export async function getServerVersion(credential: OdooCredential): Promise<Record<string, any> | null> {
  try {
    const res = await fetch(`${normalizeBaseUrl(credential)}/web/webclient/version_info`, {
      method: "POST",
      headers: buildHeaders(credential),
      body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: {}, id: 1 }),
    });
    if (!res.ok) return null;
    const data = safeJson(await res.text());
    return data?.result ?? null;
  } catch {
    return null;
  }
}

/** Return the protocol mode currently chosen for this credential. */
export function protocolMode(credential: OdooCredential): "json2" | "jsonrpc" {
  return String(credential?.username ?? "").trim() ? "jsonrpc" : "json2";
}

// ════════════════════════════════════════════════════════════════════
// Formatting & validation helpers
// ════════════════════════════════════════════════════════════════════

/** Extract the display name from an Odoo many2one `[id, "Name"]` tuple. */
export function m2oName(value: unknown): string {
  if (Array.isArray(value) && value.length >= 2) return String(value[1] ?? "");
  return "";
}

/** Extract the numeric ID from an Odoo many2one `[id, "Name"]` tuple. */
export function m2oId(value: unknown): number | null {
  if (Array.isArray(value) && value.length >= 1 && value[0] != null) return Number(value[0]);
  if (typeof value === "number") return value;
  return null;
}

/** Turn Odoo's `false` empty-value sentinel into an empty string. */
export function str(value: unknown): string {
  if (value === false || value == null) return "";
  return String(value);
}

/** Strip HTML tags/entities from Odoo chatter & description fields into clean text. */
export function stripHtml(value: unknown): string {
  const raw = str(value);
  if (!raw) return "";
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Turn Odoo's `false` empty-value sentinel into a number (or 0). */
export function num(value: unknown): number {
  if (value === false || value == null || value === "") return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Format a monetary amount with its currency symbol/code from an Odoo record. */
export function formatMoney(amount: unknown, currencyField?: unknown): string {
  const n = num(amount);
  const currency = m2oName(currencyField) || (typeof currencyField === "string" ? currencyField : "");
  const formatted = n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency ? `${currency} ${formatted}` : formatted;
}

/** Build a direct web link to an Odoo record (works on Odoo 18–20+). */
export function recordUrl(credential: OdooCredential, model: string, id: number): string {
  return `${normalizeBaseUrl(credential)}/odoo/${model}/${id}`;
}

/** Require a positive integer record ID. */
export function requireId(value: unknown, name = "id"): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive integer`);
  return n;
}

/** Require a non-empty string argument. */
export function requireText(value: unknown, name: string): string {
  const text = String(value ?? "").trim();
  if (!text) throw new Error(`${name} is required`);
  return text;
}

/** Require a non-empty object of field values. */
export function requireValues(value: unknown, name = "values"): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length === 0) {
    throw new Error(`${name} must be a non-empty object`);
  }
  return value as Record<string, unknown>;
}

/** Keep search_read limits bounded so large ERP tables don't blow context budgets. */
export function clampLimit(limit: unknown, fallback = 25, max = 200): number {
  const n = Number(limit);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.floor(n), max);
}

// ════════════════════════════════════════════════════════════════════
// Transport layer (JSON-2 + JSON-RPC)
// ════════════════════════════════════════════════════════════════════

interface OrmCallPayload {
  json2: Record<string, unknown>;
  rpcArgs: unknown[];
  rpcKwargs: Record<string, unknown>;
}

const uidCache = new Map<string, number>();

async function callOrm(
  credential: OdooCredential,
  model: string,
  method: string,
  payload: OrmCallPayload,
): Promise<any> {
  const cleanModel = requireText(model, "model");
  const cleanMethod = requireText(method, "method");

  if (protocolMode(credential) === "json2") {
    return callJson2(credential, cleanModel, cleanMethod, payload.json2);
  }

  try {
    return await callJsonRpc(credential, cleanModel, cleanMethod, payload.rpcArgs, payload.rpcKwargs);
  } catch (err) {
    if (err instanceof RpcEndpointGoneError) {
      return callJson2(credential, cleanModel, cleanMethod, payload.json2);
    }
    throw err;
  }
}

async function callJson2(
  credential: OdooCredential,
  model: string,
  method: string,
  body: Record<string, unknown>,
): Promise<any> {
  const base = normalizeBaseUrl(credential);
  const apiKey = requireText(credential?.api_key, "api_key");
  const url = `${base}/json/2/${encodeURIComponent(model)}/${encodeURIComponent(method)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...buildHeaders(credential),
      Authorization: `bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  if (!res.ok) throw new Error(describeJson2Failure(res.status, text, model));
  return safeJson(text);
}

async function callJsonRpc(
  credential: OdooCredential,
  model: string,
  method: string,
  args: unknown[],
  kwargs: Record<string, unknown>,
): Promise<any> {
  const db = resolveDatabase(credential);
  const apiKey = requireText(credential?.api_key, "api_key");
  const uid = await authenticateRpc(credential, db);

  return postJsonRpc(
    credential,
    "object",
    "execute_kw",
    [db, uid, apiKey, model, method, args, kwargs],
    model,
  );
}

async function authenticateRpc(credential: OdooCredential, db: string): Promise<number> {
  const base = normalizeBaseUrl(credential);
  const username = requireText(credential?.username, "username");
  const apiKey = requireText(credential?.api_key, "api_key");
  const cacheKey = `${base}|${db}|${username}`;
  const cached = uidCache.get(cacheKey);
  if (cached != null) return cached;

  const uid = await postJsonRpc(credential, "common", "authenticate", [db, username, apiKey, {}]);
  if (!uid || typeof uid !== "number") {
    throw new Error(
      `Odoo authentication failed for '${username}' on database '${db}'. Check username, API key, and database name.`,
    );
  }
  uidCache.set(cacheKey, uid);
  return uid;
}

async function postJsonRpc(
  credential: OdooCredential,
  service: "common" | "object",
  method: string,
  args: unknown[],
  model?: string,
): Promise<any> {
  const url = `${normalizeBaseUrl(credential)}/jsonrpc`;
  const res = await fetch(url, {
    method: "POST",
    headers: buildHeaders(credential),
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "call",
      params: { service, method, args },
      id: 1,
    }),
  });

  const text = await res.text();
  if (res.status === 404 || res.status === 410) {
    if (text.includes("No database is selected")) {
      throw new Error(
        "Odoo requires the database name on multi-database hosts — set `database` on the Odoo account.",
      );
    }
    throw new RpcEndpointGoneError();
  }
  if (!res.ok) throw new Error(describeHttpFailure(res.status, text, model));

  const parsed = safeJson(text);
  if (!parsed) throw new Error(`Odoo returned non-JSON response (${res.status}): ${text.slice(0, 200)}`);
  if (parsed.error) throw new Error(describeRpcError(parsed.error, model));
  return parsed.result;
}

class RpcEndpointGoneError extends Error {}

function buildHeaders(credential: OdooCredential): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    Accept: "application/json",
    "User-Agent": "Daslab-Odoo-Provider/1.0",
  };
  const db = String(credential?.database ?? "").trim();
  if (db) headers["X-Odoo-Database"] = db;
  return headers;
}

export function normalizeBaseUrl(credential: OdooCredential): string {
  let base = String(credential?.base_url ?? "").trim().replace(/\/+$/, "");
  if (!base) throw new Error("No Odoo instance URL — set base_url on the account.");
  if (!/^https?:\/\//i.test(base)) base = `https://${base}`;
  return base.replace(/\/(jsonrpc|json\/2|web|odoo)$/i, "");
}

function resolveDatabase(credential: OdooCredential): string {
  const explicit = String(credential?.database ?? "").trim();
  if (explicit) return explicit;
  // On Odoo Online (*.odoo.com), the subdomain is usually the database name.
  const host = new URL(normalizeBaseUrl(credential)).hostname;
  const match = host.match(/^([a-z0-9-]+)\.odoo\.com$/i);
  if (match && !/^demo\d*$/i.test(match[1])) return match[1];
  throw new Error(
    "Odoo JSON-RPC requires `database` on the account (or omit `username` on Odoo 19+ to use JSON-2 without a database name).",
  );
}

function describeJson2Failure(status: number, text: string, model: string): string {
  const parsed = safeJson(text);
  const raw = parsed?.message ?? parsed?.error ?? text.slice(0, 300);
  const detail = typeof raw === "string" ? raw : JSON.stringify(raw);
  if (status === 401) {
    return `Odoo 401 Unauthorized: ${detail} (verify your API key — JSON-2 requires an Odoo API key, not a login password; for password auth set username too)`;
  }
  if (status === 404 && text.includes("No database is selected")) {
    return "Odoo 404: No database selected — set `database` on the Odoo account (sent as X-Odoo-Database).";
  }
  if (status === 404 && !parsed) {
    return `Odoo 404 at /json/2/${model} — this server may be Odoo 18 or earlier. Set \`username\` and \`database\` on the account to use JSON-RPC.`;
  }
  return maybeExplainMissingModel(`Odoo ${status}: ${detail}`, model);
}

function describeRpcError(err: any, model?: string): string {
  const data = err?.data;
  const name = data?.name ? `${data.name}: ` : "";
  const msg = data?.message || err?.message || JSON.stringify(err);
  return maybeExplainMissingModel(`Odoo RPC error (${name}${msg})`, model);
}

function describeHttpFailure(status: number, text: string, model?: string): string {
  const parsed = safeJson(text);
  const msg = parsed?.message || parsed?.error?.message || text.slice(0, 300);
  return maybeExplainMissingModel(`Odoo HTTP ${status}: ${msg}`, model);
}

function maybeExplainMissingModel(message: string, model?: string): string {
  if (!model) return message;
  if (
    message.includes(`'${model}'`) ||
    message.includes(`Object ${model} doesn't exist`) ||
    /KeyError.*['"]/.test(message)
  ) {
    return `${message} — Model '${model}' may not be installed on this Odoo database. Call odoo_list_models to see available models.`;
  }
  return message;
}

function safeJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
