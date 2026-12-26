/**
 * Home Assistant REST API client. Read-only: the only POST renders a template,
 * which is how the REST API exposes areas.
 */

export interface HomeAssistantCredential {
  base_url: string;
  access_token: string;
  display_name?: string;
}

export interface EntityState {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
  last_changed: string;
  last_updated: string;
  last_reported?: string;
}

/** One entity as tools and browse return it. */
export function describeEntity(s: EntityState, area?: string) {
  const reading = hasReading(s.state);
  return {
    entity_id: s.entity_id,
    name: String(s.attributes.friendly_name ?? s.entity_id),
    state: s.state,
    unit: s.attributes.unit_of_measurement ?? null,
    device_class: s.attributes.device_class ?? null,
    area: area || null,
    has_reading: reading,
    last_changed: s.last_changed,
    last_reported: s.last_reported ?? s.last_updated,
  };
}

export function readingText(s: EntityState): string {
  const unit = s.attributes.unit_of_measurement;
  return unit && hasReading(s.state) ? `${s.state} ${unit}` : s.state;
}

export function hasReading(state: string): boolean {
  return state !== "unavailable" && state !== "unknown" && state !== "";
}

export function domainOf(entityId: string): string {
  return entityId.split(".")[0];
}

export async function listStates(credential: HomeAssistantCredential): Promise<EntityState[]> {
  return request<EntityState[]>(credential, "/api/states");
}

export async function getState(credential: HomeAssistantCredential, entityId: string): Promise<EntityState> {
  return request<EntityState>(credential, `/api/states/${encodeURIComponent(checkEntityId(entityId))}`);
}

/** Area name by entity id. Null when this user may not render templates. */
export async function listAreas(credential: HomeAssistantCredential): Promise<Map<string, string> | null> {
  const template = "{% for s in states %}{{ s.entity_id }}\t{{ area_name(s.entity_id) or '' }}\n{% endfor %}";
  let text: string;
  try {
    text = await request<string>(credential, "/api/template", { method: "POST", body: { template } });
  } catch (err) {
    if (err instanceof HomeAssistantError && (err.status === 401 || err.status === 403)) return null;
    throw err;
  }
  const areas = new Map<string, string>();
  for (const line of String(text).split("\n")) {
    const [id, area] = line.split("\t");
    if (id && area?.trim()) areas.set(id.trim(), area.trim());
  }
  return areas;
}

export function checkEntityId(value: unknown): string {
  const id = String(value ?? "").trim();
  if (!/^[a-z0-9_]+\.[a-z0-9_]+$/.test(id)) {
    throw new Error(`"${id}" is not an entity id. They look like sensor.still_temperature; find them with homeassistant_list_entities.`);
  }
  return id;
}

/** A start and end from tool input. Defaults to the last 24 hours. */
export function period(input: { start?: string; end?: string }, maxDays: number): { start: Date; end: Date } {
  const end = input.end ? parseTime(input.end, "end") : new Date();
  const start = input.start ? parseTime(input.start, "start") : new Date(end.getTime() - 24 * 3600_000);
  if (start >= end) throw new Error("start must be before end.");
  if (end.getTime() - start.getTime() > maxDays * 86_400_000) throw new Error(`Ask for at most ${maxDays} days at a time.`);
  return { start, end };
}

function parseTime(value: string, name: string): Date {
  // A time without an offset would be read in the host's zone, not the site's.
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(value.trim())) throw new Error(`${name} needs a time zone, like 2026-01-31T08:00:00+07:00 or …Z.`);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`${name} is not a valid ISO 8601 time.`);
  return date;
}

export function clamp(value: unknown, fallback: number, max: number): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback;
}

export function normalizeBaseUrl(credential: HomeAssistantCredential): string {
  const raw = String(credential.base_url ?? "").trim();
  if (!raw) throw new Error("The Home Assistant address is missing.");
  const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  return `${url.origin}${url.pathname}`.replace(/\/+$/, "").replace(/\/api$/, "");
}

export class HomeAssistantError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  query?: Record<string, string | undefined>;
  body?: unknown;
}

export async function request<T>(credential: HomeAssistantCredential, path: string, options: RequestOptions = {}): Promise<T> {
  const res = await send(credential, path, options);
  const isJson = res.headers.get("content-type")?.includes("application/json");
  return (isJson ? await res.json() : await res.text()) as T;
}

const MAX_PICTURE_BYTES = 4_000_000;

/** A camera's picture now, near the size asked for when Home Assistant can scale it. */
export async function getPicture(credential: HomeAssistantCredential, entityId: string): Promise<{ type: string; bytes: Uint8Array }> {
  const res = await send(credential, `/api/camera_proxy/${encodeURIComponent(checkEntityId(entityId))}`, { query: { width: "1280", height: "720" } });
  const type = (res.headers.get("content-type") ?? "").split(";")[0]!.trim().replace("image/jpg", "image/jpeg"); // some cameras say jpg
  if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) throw new Error("Home Assistant sent something that is not a picture.");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length === 0) throw new Error("The camera sent an empty picture.");
  if (bytes.length > MAX_PICTURE_BYTES) throw new Error("The camera's picture is too large to show here.");
  return { type, bytes };
}

/** The request a camera's live video comes from. */
export function videoRequest(credential: HomeAssistantCredential, entityId: string): { url: string; headers: Record<string, string> } {
  if (domainOf(checkEntityId(entityId)) !== "camera") throw new Error("This cell does not point at a camera.");
  return {
    url: `${normalizeBaseUrl(credential)}/api/camera_proxy_stream/${encodeURIComponent(entityId)}`,
    headers: { authorization: `Bearer ${credential.access_token}` },
  };
}

async function send(credential: HomeAssistantCredential, path: string, options: RequestOptions): Promise<Response> {
  const url = new URL(normalizeBaseUrl(credential) + path);
  for (const [k, v] of Object.entries(options.query ?? {})) if (v !== undefined) url.searchParams.set(k, v);
  const res = await fetch(url, {
    method: options.method ?? "GET",
    headers: {
      authorization: `Bearer ${credential.access_token}`,
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    // A redirect could carry the token to another host.
    redirect: "manual",
    signal: AbortSignal.timeout(9_000),
  });
  if (!res.ok) throw new HomeAssistantError(await explain(res, path), res.status);
  return res;
}

async function explain(res: Response, path: string): Promise<string> {
  if (res.status === 401) return "Home Assistant refused the access token. Create a new long-lived token in your profile's Security tab.";
  if (res.status >= 300 && res.status < 400) return "That address redirects elsewhere. Enter the final address of Home Assistant.";
  if (res.status === 404 && path.startsWith("/api/states/")) return "Home Assistant has no such entity. Find the id with homeassistant_list_entities.";
  if (res.status === 404) return `Home Assistant has no ${path.split("?")[0]}. Check the address, and that the matching integration (history, logbook) is on.`;
  return `Home Assistant answered ${res.status}: ${(await res.text()).slice(0, 300)}`;
}
