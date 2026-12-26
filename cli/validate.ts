#!/usr/bin/env bun
/**
 * Validate an asset-provider folder — either layout.
 *
 *   bun cli/validate.ts providers/kenko     # one provider
 *   bun cli/validate.ts providers           # every provider folder
 *
 * Scene layout: scene.json + assets/<type>/asset.json + tools discovered from
 * the tree (module tools are imported to read their defineTool metadata) +
 * kb/*.md. v1 layout: provider.json listing tools. Standalone — no server code.
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { readProviderFolder } from "./layout";

const target = process.argv[2];
if (!target) {
  console.error("usage: bun cli/validate.ts <provider-folder | providers-dir>");
  process.exit(2);
}

const isProvider = (p: string) => existsSync(join(p, "provider.json")) || existsSync(join(p, "scene.json"));
const folders = isProvider(target)
  ? [target]
  : readdirSync(target).map((name) => join(target, name)).filter((p) => statSync(p).isDirectory() && isProvider(p));

if (folders.length === 0) {
  console.error(`no provider.json or scene.json found under ${target}`);
  process.exit(2);
}

let failed = false;
for (const folder of folders) {
  const errors = await validateProvider(folder);
  if (errors.length === 0) {
    console.log(`✓ ${folder}`);
  } else {
    failed = true;
    console.log(`✗ ${folder}`);
    for (const e of errors) console.log(`   - ${e}`);
  }
}
process.exit(failed ? 1 : 0);

async function validateProvider(folder: string): Promise<string[]> {
  const errors: string[] = [];
  const err = (msg: string) => errors.push(msg);
  try {
    if (existsSync(join(folder, "scene.json")) && !existsSync(join(folder, "provider.json"))) {
      await validateSceneLayout(folder, err);
    } else {
      validateV1(folder, err);
    }
  } catch (e) {
    err(e instanceof Error ? e.message : String(e));
  }
  return errors;
}

// ---- scene layout -------------------------------------------------------------

async function validateSceneLayout(folder: string, err: (s: string) => void) {
  const scene = parse(folder, "scene.json", err);
  if (!scene) return;
  if (!scene.name) err("scene.json missing 'name'");
  const prov = scene.provider;
  if (!prov?.id) err("scene.json missing provider.id");
  else if (!/^[a-z0-9]+$/.test(prov.id)) err(`provider.id '${prov.id}' must be lowercase alphanumeric, no hyphens`);
  if (scene.color && !/^[0-9A-Fa-f]{6}$/.test(scene.color)) err(`color '${scene.color}' must be 6-char hex without '#'`);
  const authType = prov?.auth?.type ?? "none";
  if (authType !== "api_key" && authType !== "oauth" && authType !== "none") {
    err(`provider.auth.type '${authType}' not supported — use 'api_key', 'oauth', or 'none'`);
  }
  if (authType === "oauth") {
    validateOAuthConfig(prov?.auth?.oauth, "provider.auth.oauth", err);
  }

  // cells/ (canonical) or assets/ (legacy)
  const cellRoot = existsSync(join(folder, "cells")) ? "cells" : "assets";
  const findManifest = (typeId: string): string | null => {
    const c = `${cellRoot}/${typeId}/cell.json`;
    if (existsSync(join(folder, c))) return c;
    const a = `${cellRoot}/${typeId}/asset.json`;
    if (existsSync(join(folder, a))) return a;
    return null;
  };

  // account
  const accountRel = findManifest("account");
  const account = accountRel ? parse(folder, accountRel, err) : {};
  if (authType === "api_key") {
    const cf = prov.auth?.credentialField ?? "api_key";
    const ids = new Set<string>();
    for (const f of account?.fields ?? []) {
      if (!f.id || !f.label) err(`${accountRel ?? `${cellRoot}/account/cell.json`} fields need 'id' and 'label'`);
      if (ids.has(f.id)) err(`duplicate account field '${f.id}'`);
      ids.add(f.id);
    }
    if (account?.fields?.length && !ids.has(cf)) err(`${accountRel ?? `${cellRoot}/account/cell.json`} fields must include the credentialField '${cf}'`);
    if (!account?.fields?.length && !account?.keyDescription) err(`api_key providers should declare ${cellRoot}/account/cell.json with fields or keyDescription`);
  }

  // resource types
  const cellsDir = join(folder, cellRoot);
  const typeIds = existsSync(cellsDir) ? readdirSync(cellsDir).filter((n) => statSync(join(cellsDir, n)).isDirectory()) : [];
  for (const typeId of typeIds) {
    if (typeId === "account") continue;
    if (!/^[a-z0-9_]+$/.test(typeId)) err(`cell type folder '${typeId}' must be lowercase (underscores OK)`);
    const rel = findManifest(typeId) ?? `${cellRoot}/${typeId}/cell.json`;
    const def = parse(folder, rel, err);
    if (def && !def.name) err(`${rel} missing 'name'`);
    if (def?.parent && !typeIds.includes(def.parent)) err(`${cellRoot}/${typeId} parent '${def.parent}' has no folder`);
    for (const f of def?.fields ?? []) if (!f.key || !f.label) err(`${rel} has a field without key/label`);
    if (def?.tile && !["image", "metric"].includes(def.tile.type)) err(`${cellRoot}/${typeId} tile.type must be image or metric`);
    if (existsSync(join(cellsDir, typeId, "enrich.ts")) && !def?.tile && !existsSync(join(cellsDir, typeId, "view.html"))) err(`${cellRoot}/${typeId}/enrich.ts refreshes a tile, and ${rel} declares none`);
    const has = (file: string) => existsSync(join(cellsDir, typeId, file));
    if (def?.is !== undefined && def.is !== "camera") err(`${rel} "is" must be "camera"`);
    if (def?.is === "camera" && !has("still.ts")) err(`${rel} says it is a camera, and there is no still.ts`);
    if (def?.is === "camera" && has("view.html")) err(`${cellRoot}/${typeId}/view.html is never shown: the host has the camera's page`);
    if (def?.is !== "camera" && (has("still.ts") || has("stream.ts"))) err(`${cellRoot}/${typeId} has a still.ts or stream.ts, and ${rel} does not say "is": "camera"`);
    const fixtureRel = `${cellRoot}/${typeId}/view.fixture.json`;
    if (existsSync(join(folder, fixtureRel))) parse(folder, fixtureRel, err);
  }

  // tools (imports module tools for their metadata)
  const MUTATING_VERBS = /^(create|update|delete|remove|confirm|post|validate|cancel|send|approve|close|archive|move|assign|set|write|call_method)(_|$)/;
  const prov2 = await readProviderFolder(folder);
  const names = new Set<string>();
  for (const t of prov2.tools) {
    if (names.has(t.name)) err(`duplicate tool name '${t.name}'`);
    names.add(t.name);
    if (!/^[a-z0-9_]+$/.test(t.name)) err(`tool name '${t.name}' must be lowercase with underscores`);
    if (!t.role && !t.description) err(`tool '${t.name}' has no description`);
    if (t.inputSchema && (t.inputSchema as any).type !== "object") err(`tool '${t.name}' inputSchema.type must be "object"`);
    if (t.impl.kind === "http_call" && (!t.impl.call.method || !t.impl.call.url)) err(`tool '${t.name}' http_call needs method and url`);
    if (t.impl.kind === "module") checkImportsResolve(folder, t.impl.path, err);
    // Approval-gate lint: mutating tools must explicitly declare requiresApproval: true (or readOnly: true if misnamed read).
    if (!t.role) {
      const stem = t.name.startsWith(`${prov.id}_`) ? t.name.slice(prov.id.length + 1) : t.name;
      if (MUTATING_VERBS.test(stem) && !t.requiresApproval && !t.readOnly) {
        err(`tool '${t.name}' looks mutating — set requiresApproval: true (or readOnly: true if it never writes)`);
      }
    }
  }
  const resourceTypesWithoutBrowse = typeIds.filter((ty) => ty !== "account" && !existsSync(join(cellsDir, ty, "browse.ts")));
  if (resourceTypesWithoutBrowse.length && !existsSync(join(folder, "browse.ts"))) {
    err(`no browse for cell type(s) ${resourceTypesWithoutBrowse.join(", ")} — add ${cellRoot}/<type>/browse.ts or a root browse.ts`);
  }

  // docs/ (canonical) or kb/ (legacy)
  for (const docsDirName of ["docs", "kb"]) {
    if (!existsSync(join(folder, docsDirName))) continue;
    for (const f of readdirSync(join(folder, docsDirName))) {
      if (!f.endsWith(".md")) { err(`${docsDirName}/${f} is not markdown`); continue; }
      const slug = f.replace(/\.md$/, "");
      if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) err(`${docsDirName}/${f}: slug must be lowercase kebab-case`);
      const text = readFileSync(join(folder, docsDirName, f), "utf-8");
      if (!/^#\s+\S/m.test(text) && !/^title:/m.test(text)) err(`${docsDirName}/${f} needs an H1 or front-matter title`);
    }
  }
}

function checkImportsResolve(folder: string, path: string, err: (s: string) => void) {
  const src = readFileSync(path, "utf-8");
  for (const m of src.matchAll(/^\s*import\s[^'"]*['"](\.[^'"]+)['"]/gm)) {
    const target = m[1];
    const base = join(path, "..", target);
    if (![base, base + ".ts", base + ".js", join(base, "index.ts")].some((p) => existsSync(p))) {
      err(`${path.slice(folder.length + 1)} imports '${target}' which is not in the provider folder`);
    }
  }
}

// ---- v1 layout ----------------------------------------------------------------

function validateV1(folder: string, err: (s: string) => void) {
  const m = parse(folder, "provider.json", err);
  if (!m) return;
  if (!m.id) err("missing 'id'");
  else if (!/^[a-z0-9]+$/.test(m.id)) err(`id '${m.id}' must be lowercase alphanumeric, no hyphens`);
  if (!m.name) err("missing 'name'");
  const type = m.auth?.type ?? "none";
  if (type !== "api_key" && type !== "oauth" && type !== "none") {
    err(`auth.type '${type}' not supported — use 'api_key', 'oauth', or 'none'`);
  }
  if (type === "oauth") {
    validateOAuthConfig(m.auth?.oauth, "auth.oauth", err);
  }
  for (const a of m.assetTypes ?? []) {
    if (!a.id) err("assetType missing 'id'");
    else if (a.id === "account" || a.isAccountType) err(`assetType '${a.id}' — the account type is synthesized; declare only resource types`);
    if (!a.name) err(`assetType '${a.id}' missing 'name'`);
  }
  const names = new Set<string>();
  for (const t of m.tools ?? []) {
    if (!t.name) err("tool missing 'name'");
    if (names.has(t.name)) err(`duplicate tool name '${t.name}'`);
    names.add(t.name);
    if (!t.description) err(`tool '${t.name}' missing 'description'`);
    if (!t.impl?.kind) err(`tool '${t.name}' missing impl.kind`);
    else if (t.impl.kind === "code" && t.impl.entry && !existsSync(join(folder, t.impl.entry))) err(`tool '${t.name}' entry '${t.impl.entry}' does not exist`);
    else if (t.impl.kind === "code" && t.impl.entry) checkImportsResolve(folder, join(folder, t.impl.entry), err);
    else if (t.impl.kind === "http_call" && (!t.impl.method || !t.impl.url)) err(`tool '${t.name}' http_call missing method/url`);
  }
  if ((m.assetTypes ?? []).length > 0 && !(m.tools ?? []).some((t: any) => t.role === "browse")) err("assetTypes declared but no tool has role 'browse'");
  for (const v of m.views ?? []) {
    if (!v.render || !existsSync(join(folder, v.render))) err(`view render '${v.render}' does not exist`);
    if (v.fixture && !existsSync(join(folder, v.fixture))) err(`view fixture '${v.fixture}' does not exist`);
  }
  for (const d of m.knowledge?.docs ?? []) {
    if (!d.slug || !existsSync(join(folder, "docs", `${d.slug}.md`))) err(`knowledge doc '${d.slug}' has no docs/${d.slug}.md`);
  }
}

function validateOAuthConfig(oauth: any, label: string, err: (s: string) => void) {
  if (!oauth || typeof oauth !== "object") {
    err(`${label} is required when auth.type is 'oauth'`);
    return;
  }
  const hasFamily = oauth.family === "microsoft" || oauth.family === "google";
  if (oauth.family && !hasFamily) {
    err(`${label}.family '${oauth.family}' not supported — use 'microsoft' or 'google'`);
  }
  const hasDelegated = typeof oauth.oauthProvider === "string" && oauth.oauthProvider.trim().length > 0;
  if (!hasFamily && !hasDelegated) {
    if (typeof oauth.authorizeUrl !== "string" || !oauth.authorizeUrl.startsWith("https://")) {
      err(`${label}.authorizeUrl must be an https:// URL`);
    }
    if (typeof oauth.tokenUrl !== "string" || !oauth.tokenUrl.startsWith("https://")) {
      err(`${label}.tokenUrl must be an https:// URL`);
    }
  }
  if (oauth.scopes !== undefined && (!Array.isArray(oauth.scopes) || oauth.scopes.some((s: unknown) => typeof s !== "string"))) {
    err(`${label}.scopes must be an array of strings`);
  }
}

function parse(folder: string, rel: string, err: (s: string) => void): any {
  try {
    return JSON.parse(readFileSync(join(folder, rel), "utf-8"));
  } catch (e) {
    err(`${rel} does not parse: ${e instanceof Error ? e.message : e}`);
    return null;
  }
}
