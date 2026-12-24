/** PEAK's wire quirks, against replies shaped like the examples in its API reference. Run with `bun test`. */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import approveDocument from "../providers/peak/cells/account/tools/approve_document";
import createDocument from "../providers/peak/cells/account/tools/create_document";
import getDocument from "../providers/peak/cells/account/tools/get_document";
import listDocuments from "../providers/peak/cells/account/tools/list_documents";
import health from "../providers/peak/cells/account/health";
import browseInvoices from "../providers/peak/cells/invoice/browse";

const PRODUCTION = "https://api.peakaccount.com/api/v1";
const UAT = "https://peakengineapidev.azurewebsites.net/api/v1";
const OK = { resCode: "200", resDesc: "Success" };
const INVOICE = { code: "IVS1", issuedDate: "20260925", contactCode: "C1", netAmount: 321, remainAmount: 21, ...OK };

interface Sent { url: URL; method: string; headers: Record<string, string>; body: any }
let sent: Sent[];
let mint: (request: Sent) => Response;
let answer: (request: Sent) => Response;
const realFetch = globalThis.fetch;

beforeEach(() => {
  sent = [];
  mint = () => minted("token-1");
  answer = () => invoices([INVOICE]);
  globalThis.fetch = (async (url: any, init: any) => {
    const request = { url: new URL(String(url)), method: init.method, headers: init.headers, body: init.body && JSON.parse(init.body) };
    sent.push(request);
    return isMint(request) ? mint(request) : answer(request);
  }) as any;
});
afterEach(() => { globalThis.fetch = realFetch; });

const isMint = (r: Sent) => r.url.pathname.endsWith("/ClientToken");
const mints = () => sent.filter(isMint);
const calls = () => sent.filter((r) => !isMint(r));
const minted = (token: string) => Response.json({ PeakClientToken: { token, ...OK } });
const invoices = (items: unknown[]) => Response.json({ PeakInvoices: { invoices: items, totalInvoice: items.length, ...OK } });
const BAD_SIGNATURE = "TimeSignature Unauthorized";
const BAD_KEY = "API Client Token Validate User Failed.";
const refusedMint = (resDesc: string) => Response.json({ PeakClientToken: { resCode: "600", resDesc } });
const hmac = (ts: string, encoding: "hex" | "base64") => createHmac("sha1", "cid").update(ts).digest(encoding);

function context(environment?: string): any {
  const kept = new Map<string, unknown>();
  return {
    credential: { connect_id: "cid", connect_key: "ckey", user_token: "ut", ...(environment ? { environment } : {}) },
    cache: { get: (k: string) => kept.get(k), set: (k: string, v: unknown) => kept.set(k, v) },
  };
}
const run = (tool: any, input: unknown, ctx = context()) => tool.run(input, ctx);

describe("session", () => {
  test("mints once and reuses the token", async () => {
    const ctx = context();
    await run(listDocuments, { document_type: "invoices" }, ctx);
    await run(listDocuments, { document_type: "invoices" }, ctx);
    expect(mints()).toHaveLength(1);
    const [call] = calls();
    expect(call!.headers).toMatchObject({ "Client-Token": "token-1", "User-Token": "ut" });
    expect(call!.headers["Time-Signature"]).toBe(hmac(call!.headers["Time-Stamp"]!, "hex"));
  });

  test("works on a host that keeps no cache", async () => {
    const { credential } = context();
    expect(await run(listDocuments, { document_type: "invoices" }, { credential })).toMatchObject({ count: 1 });
  });

  test("talks to the environment's own host", async () => {
    await run(listDocuments, { document_type: "invoices" });
    await run(listDocuments, { document_type: "invoices" }, context("uat"));
    expect(sent.map((r) => r.url.origin + "/api/v1")).toEqual([PRODUCTION, PRODUCTION, UAT, UAT]);
  });

  test("finds the encoding and field name PEAK accepts, and signs later calls that way", async () => {
    mint = ({ headers, body }) =>
      body.PeakClientToken.password === "ckey" && headers["Time-Signature"] === hmac(headers["Time-Stamp"]!, "base64")
        ? minted("token-1")
        : refusedMint(headers["Time-Signature"] === hmac(headers["Time-Stamp"]!, "base64") ? BAD_KEY : BAD_SIGNATURE);
    await run(listDocuments, { document_type: "invoices" });
    expect(mints()).toHaveLength(3);
    const call = calls()[0]!;
    expect(call.headers["Time-Signature"]).toBe(hmac(call.headers["Time-Stamp"]!, "base64"));
  });

  test("wrong credentials cost two mints, and the error names the environment to check", async () => {
    mint = () => refusedMint(BAD_KEY);
    await expect(run(listDocuments, { document_type: "invoices" })).rejects.toThrow(/\(production\): API Client Token Validate User Failed.*production rather than uat/);
    expect(mints()).toHaveLength(2);
  });

  test("reads a typed environment loosely, and never guesses", async () => {
    for (const typed of ["UAT", " uat (test)", "Test"]) await run(listDocuments, { document_type: "invoices" }, context(typed));
    expect(new Set(sent.map((r) => r.url.origin + "/api/v1"))).toEqual(new Set([UAT]));
    await expect(run(listDocuments, { document_type: "invoices" }, context("staging"))).rejects.toThrow("Use production or uat");
  });

  test("stops at a rate limit and says which environment refused", async () => {
    mint = () => new Response("slow down", { status: 429 });
    await expect(run(listDocuments, { document_type: "invoices" }, context("uat"))).rejects.toThrow(/\(uat\): HTTP 429/);
    expect(mints()).toHaveLength(1);
  });

  test("replaces a revoked token once", async () => {
    const ctx = context();
    await run(listDocuments, { document_type: "invoices" }, ctx);
    mint = () => minted("token-2");
    answer = (r) => (r.headers["Client-Token"] === "token-2" ? invoices([INVOICE]) : Response.json({ PeakInvoices: { invoices: [], resCode: "600", resDesc: "Invalid Client Token" } }));
    expect(await run(listDocuments, { document_type: "invoices" }, ctx)).toMatchObject({ count: 1 });
    expect(mints()).toHaveLength(2);
  });

  test("a locked period is the answer, not a dead token", async () => {
    const ctx = context();
    await run(listDocuments, { document_type: "invoices" }, ctx);
    answer = () => Response.json({ resCode: "403", resDesc: "lock by period" });
    await expect(run(createDocument, { document_type: "invoices", document: {} }, ctx)).rejects.toThrow("PEAK rejected the request (403): lock by period");
    expect(mints()).toHaveLength(1);
    expect(calls()).toHaveLength(2);
  });
});

describe("documents", () => {
  test("a new document is wrapped the way PEAK wants and saved as a draft", async () => {
    const result = await run(createDocument, { document_type: "invoices", document: { contactCode: "C1" } });
    expect(calls()[0]!.body).toEqual({ PeakInvoices: { invoices: [{ status: "Draft", contactCode: "C1" }] } });
    expect(result).toMatchObject({ created: true, code: "IVS1" });
  });

  test("an explicit Approve is kept, and families without drafts get no status", async () => {
    await run(createDocument, { document_type: "invoices", document: { status: "Approve" } });
    answer = () => Response.json({ PeakBillingNotes: { billingNotes: [{ code: "BN1", ...OK }], ...OK } });
    await run(createDocument, { document_type: "billing_notes", document: { contactCode: "C1" } });
    expect(calls()[0]!.body.PeakInvoices.invoices[0].status).toBe("Approve");
    expect(calls()[1]!.body).toEqual({ PeakBillingNotes: { billingNotes: [{ contactCode: "C1" }] } });
  });

  test("a rejected document inside a 200 envelope is an error", async () => {
    answer = () => invoices([{ resCode: "400", resDesc: "Bad Json Request : Missing Product Transaction" }]);
    await expect(run(createDocument, { document_type: "invoices", document: {} })).rejects.toThrow("Missing Product Transaction");
  });

  test("a missing document is an error that names it", async () => {
    answer = () => invoices([]);
    await expect(run(getDocument, { document_type: "invoices", code: "NOPE" })).rejects.toThrow("code 'NOPE'");
    await expect(run(getDocument, { document_type: "invoices" })).rejects.toThrow("Pass either id or code");
  });

  test("approve stays accepted when the read-back fails, and refuses families without drafts", async () => {
    answer = (r) => (r.method === "POST" ? Response.json(OK) : new Response("down", { status: 503 }));
    expect(await run(approveDocument, { document_type: "invoices", code: "IVS1" })).toMatchObject({ accepted: true, document: null });
    await expect(run(approveDocument, { document_type: "credit_notes", code: "CN1" })).rejects.toThrow("no draft state");
  });

  test("dates are checked, and what is owed is asked only where PEAK has it", async () => {
    await run(listDocuments, { document_type: "invoices", date_start: "2026-01-31", limit: 500 });
    expect(Object.fromEntries(calls()[0]!.url.searchParams)).toEqual({ dateStart: "20260131", includeRemainAmount: "1", page: "1", limit: "100" });
    answer = () => Response.json({ peakReceipts: { receipts: [], ...OK } });
    await run(listDocuments, { document_type: "receipts" });
    expect(calls()[1]!.url.searchParams.has("includeRemainAmount")).toBe(false);
    await expect(run(listDocuments, { document_type: "invoices", date_end: "31/01/2026" })).rejects.toThrow("yyyyMMdd");
  });
});

test("browse knows a document by its code within its business", async () => {
  const { items } = await browseInvoices.run({ type: "invoice", search: "", accountId: "peak:ast_1", parentId: "" }, context());
  expect(items[0]).toMatchObject({ id: "ast_1/IVS1", name: "IVS1", description: "C1 · ฿321.00 · ฿21.00 owed · 2026-09-25" });
});

test("health reports a refusal instead of throwing", async () => {
  mint = () => Response.json({ PeakClientToken: { resCode: "600", resDesc: "API Client Token Validate User Failed." } });
  expect(await run(health, {})).toMatchObject({ status: "fail", output: expect.stringContaining("Validate User Failed") });
});
