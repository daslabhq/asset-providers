/**
 * @daslabhq/asset-provider — the authoring SDK.
 *
 * A tool module does `import { defineTool } from "@daslabhq/asset-provider"`.
 * The helpers are tags: they return the object they were given, marked with a
 * kind, so the Daslab loader can extract metadata at import and the runtime
 * can find `run`. Inside Daslab the same specifier resolves to this source
 * without node_modules; in a repo checkout, `bun install` links this package.
 */
/** Short-lived values kept between calls made with the same credential: a session token, say. */
export interface ToolCache {
  get(key: string): unknown;
  /** Keep a JSON value for `ttlSeconds`. It may be dropped sooner, so always be able to make it again. */
  set(key: string, value: unknown, ttlSeconds: number): void;
}
export interface ToolContext<C = Record<string, string>> {
  input: Record<string, unknown>;
  credential: C;
  fetch: typeof fetch;
  /** Absent where the host keeps nothing between calls. */
  cache?: ToolCache;
}
export interface ToolInputProperty {
  type: string;
  description?: string;
  enum?: string[];
  items?: unknown;
  properties?: unknown;
  required?: string[];
}
export interface ToolMeta {
  /** Defaults to {provider}_{file}_{asset} from the path; set it to pin the agent's contract. */
  name?: string;
  description: string;
  /** Shorthand for inputSchema.properties. */
  input?: Record<string, ToolInputProperty>;
  inputSchema?: Record<string, unknown>;
  required?: string[];
  readOnly?: boolean;
  requiresApproval?: boolean;
  costPerCall?: number;
}
export interface ToolDefinition<I = any, C = Record<string, string>> extends ToolMeta {
  run(input: I, ctx: ToolContext<C>): Promise<unknown> | unknown;
}
export interface BrowseItem {
  id: string;
  name: string;
  description?: string;
  parentId?: string;
  metadata?: Record<string, unknown>;
}
export interface BrowseResult {
  items: BrowseItem[];
  error?: string;
}
export interface BrowseArgs {
  type: string;
  search: string;
  accountId: string;
  parentId: string;
}

/** A tool: metadata + handler in one object. The loader extracts the metadata at import. */
export function defineTool<I = any, C = Record<string, string>>(def: ToolDefinition<I, C>) {
  return Object.assign(def, { __daslab: "tool" as const });
}

/** The browse handler for the asset type whose folder this file sits in (or all types, at the root). */
export function defineBrowse<C = Record<string, string>>(
  run: (args: BrowseArgs, ctx: ToolContext<C>) => Promise<BrowseResult> | BrowseResult,
) {
  return { __daslab: "browse" as const, run };
}

export interface EnrichArgs {
  /** The cell being refreshed: what it points at, its name, and the fields it was pinned with. */
  external_id: string;
  name: string;
  fields: Record<string, unknown>;
}

/**
 * Reads a pinned cell's fields afresh, for its tile: the ones returned replace
 * those it was pinned with. Throw to keep the tile as it last was.
 */
export function defineEnrich<C = Record<string, string>>(
  run: (cell: EnrichArgs, ctx: ToolContext<C>) => Promise<Record<string, unknown>> | Record<string, unknown>,
) {
  return { __daslab: "enrich" as const, run };
}

/**
 * What a cell's view.html shows that must not be kept: read when somebody looks,
 * handed to that page, stored nowhere. A camera's picture. It gets the cell and
 * nothing from the page, so a page can read its own cell and no other.
 */
export function defineRead<C = Record<string, string>>(
  run: (cell: EnrichArgs, ctx: ToolContext<C>) => Promise<Record<string, unknown>> | Record<string, unknown>,
) {
  return { __daslab: "read" as const, run };
}

/**
 * Where a cell's live video is, for its view.html: a request answered with
 * motion JPEG (multipart, each part with its Content-Length). The host makes it
 * and passes the pictures on to whoever has the cell open, one connection
 * however many watch, so neither the address nor the headers reach the page.
 */
export function defineStream<C = Record<string, string>>(
  run: (cell: EnrichArgs, ctx: ToolContext<C>) => Promise<StreamRequest> | StreamRequest,
) {
  return { __daslab: "stream" as const, run };
}

export type StreamRequest = { url: string; headers?: Record<string, string> };

/** A view rendered from a pinned asset (the in-app runtime supplies callTool). */
export function defineView(
  render: (args: {
    asset: { name?: string; external_id?: string; fields: Record<string, unknown> };
    callTool: (name: string, input: Record<string, unknown>) => Promise<unknown>;
  }) => Promise<string> | string,
) {
  return { __daslab: "view" as const, render };
}
