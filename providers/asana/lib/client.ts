/**
 * Asana REST API v1.0 client — shared by every tool and browse handler.
 *
 * - Every response is wrapped in `{ data: ... }`; `asanaRequest` unwraps it.
 * - Every write payload is wrapped in `{ data: ... }`.
 * - IDs are opaque `gid` strings — never coerce them to numbers.
 * - Fields are opt-in via `opt_fields`; request only the fields needed.
 */

const ASANA_API = "https://app.asana.com/api/1.0";

export const TASK_FIELDS =
  "gid,name,completed,completed_at,due_on,due_at,start_on,notes,permalink_url,created_at,modified_at," +
  "assignee.name,assignee.gid,projects.name,projects.gid,memberships.section.name,memberships.section.gid,tags.name";

// Deliberately omits `current_status.text`, which requires `project_status_updates:read`.
export const PROJECT_FIELDS =
  "gid,name,archived,color,notes,permalink_url,created_at,modified_at,owner.name,team.name,team.gid";

export interface AsanaCredential {
  access_token?: string;
  api_key?: string;
  [key: string]: unknown;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  params?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
}

export function clampLimit(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(Math.max(Math.trunc(value), 1), 100)
    : fallback;
}

export async function asanaRequest(
  credential: AsanaCredential,
  path: string,
  opts: RequestOptions = {},
): Promise<any> {
  const token = credential.access_token || credential.api_key;
  if (!token) throw new Error("Asana access token is missing on the connected account.");

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(opts.params ?? {})) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const url = `${ASANA_API}${path}${qs.size ? `?${qs.toString()}` : ""}`;
  const res = await fetch(url, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers: {
      Authorization: `Bearer ${token}`,
      ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(opts.body !== undefined ? { body: JSON.stringify({ data: opts.body }) } : {}),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const message = `Asana ${path}: ${res.status} ${text.slice(0, 300)}`;
    if (message.includes("Full permissions are required")) {
      throw new Error(
        `Asana refuses this endpoint on an app registered with individual scopes. ${message} ` +
          "Sections and moving tasks between board columns need the Asana OAuth app registered with Full permissions.",
      );
    }
    throw new Error(message);
  }
  if (res.status === 204) return {};
  const json = (await res.json()) as { data?: unknown };
  return json?.data !== undefined ? json.data : json;
}
