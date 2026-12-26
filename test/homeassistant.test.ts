/** Home Assistant: what it sends, and the arithmetic over its history. Run with `bun test`. */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import health from "../providers/homeassistant/cells/account/health";
import browseCameras from "../providers/homeassistant/cells/camera/browse";
import readCamera from "../providers/homeassistant/cells/camera/read";
import streamCamera from "../providers/homeassistant/cells/camera/stream";
import snapshotLink from "../providers/homeassistant/cells/camera/tools/get_snapshot_link";
import browseEntities from "../providers/homeassistant/cells/entity/browse";
import enrichEntity from "../providers/homeassistant/cells/entity/enrich";
import getState from "../providers/homeassistant/cells/entity/tools/get_state";
import listEntities from "../providers/homeassistant/cells/entity/tools/list_entities";
import { normalizeBaseUrl, period } from "../providers/homeassistant/lib/client";
import { summarize, thin } from "../providers/homeassistant/lib/history";

const ctx = { credential: { base_url: "https://ha.example/", access_token: "secret-token" } } as any;
const at = "2026-01-01T00:00:00+00:00";
const entity = (entity_id: string, state: string, attributes = {}) => ({ entity_id, state, attributes, last_changed: at, last_updated: at });
const STATES = [
  entity("sensor.still", "78.5", { friendly_name: "Still", unit_of_measurement: "°C", device_class: "temperature" }),
  entity("sensor.cellar", "unavailable", { friendly_name: "Cellar", device_class: "temperature" }),
  entity("camera.floor", "idle", { friendly_name: "Floor", access_token: "cam-token", entity_picture: "/api/camera_proxy/camera.floor?token=cam-token" }),
];

let sent: { url: URL; init: any }[];
let templateStatus: number;
const realFetch = globalThis.fetch;
beforeEach(() => {
  sent = [];
  templateStatus = 200;
  globalThis.fetch = (async (input: any, init: any) => {
    const url = new URL(String(input));
    sent.push({ url, init });
    if (url.pathname === "/api/template") return new Response("sensor.still\tStill house\nsensor.cellar\t\ncamera.floor\tStill house\n", { status: templateStatus });
    if (url.pathname === "/api/states") return Response.json(STATES);
    if (url.pathname === "/api/config") return Response.json({ version: "2026.12.3" });
    const one = STATES.find((s) => url.pathname === `/api/states/${s.entity_id}`);
    return one ? Response.json(one) : new Response("{}", { status: 404 });
  }) as any;
});
afterEach(() => { globalThis.fetch = realFetch; });

describe("requests", () => {
  test("carry the token, and never follow a redirect with it", async () => {
    await health.run({}, ctx);
    expect(sent[0].init.headers.authorization).toBe("Bearer secret-token");
    expect(sent[0].init.redirect).toBe("manual");
  });
  test("an address may come with or without a scheme, a slash or /api", () => {
    for (const base_url of ["https://ha.example", "ha.example/", "https://ha.example/api/"]) {
      expect(normalizeBaseUrl({ ...ctx.credential, base_url })).toBe("https://ha.example");
    }
  });
  test("an id that is not an entity id is refused before anything is sent", async () => {
    await expect(getState.run({ entity_id: "../config" }, ctx)).rejects.toThrow("not an entity id");
    expect(sent).toHaveLength(0);
  });
});

describe("entities", () => {
  test("filters combine, and carry the area", async () => {
    const out: any = await listEntities.run({ device_class: "temperature", area: "still" }, ctx);
    expect(out.entities.map((e: any) => [e.entity_id, e.area])).toEqual([["sensor.still", "Still house"]]);
  });
  test("one without a reading says so", async () => {
    const out: any = await listEntities.run({ without_reading: true }, ctx);
    expect(out.entities.map((e: any) => e.entity_id)).toEqual(["sensor.cellar"]);
  });
  test("a user who may not read areas still gets entities, and an area filter is refused", async () => {
    templateStatus = 403;
    const out: any = await listEntities.run({}, ctx);
    expect([out.total, out.areas_readable]).toEqual([3, false]);
    await expect(listEntities.run({ area: "still" }, ctx)).rejects.toThrow("may not read areas");
  });
  test("a camera's own token stays out of its state", async () => {
    expect(JSON.stringify(await getState.run({ entity_id: "camera.floor" }, ctx))).not.toContain("cam-token");
  });
  test("browse finds by area, and lists cameras apart", async () => {
    const run = (b: any, search: string) => (b.run ?? b)({ search }, ctx);
    expect((await run(browseEntities, "still house")).items).toHaveLength(2);
    expect((await run(browseCameras, "")).items.map((i: any) => i.id)).toEqual(["camera.floor"]);
  });
  test("a snapshot link is for cameras only", async () => {
    expect(((await snapshotLink.run({ entity_id: "camera.floor" }, ctx)) as any).url).toBe("https://ha.example/api/camera_proxy/camera.floor?token=cam-token");
    await expect(snapshotLink.run({ entity_id: "sensor.still" }, ctx)).rejects.toThrow("not a camera");
  });
});

describe("history", () => {
  const start = new Date("2026-01-01T00:00:00Z"), end = new Date("2026-01-01T04:00:00Z");
  const change = (hour: number, state: string) => ({ state, last_changed: `2026-01-01T0${hour}:00:00Z` });

  test("the mean counts how long each value held and skips gaps", () => {
    const s = summarize([change(0, "10"), change(1, "20"), change(3, "unavailable")], start, end)!;
    expect(s.time_weighted_mean).toBeCloseTo(50 / 3, 2);
    expect(s.coverage).toBe(0.75);
  });
  test("a value from before the period counts from its start", () => {
    expect(summarize([{ state: "5", last_changed: "2025-12-31T00:00:00Z" }], start, end)!.coverage).toBe(1);
  });
  test("states that are not numbers have no statistics", () => {
    expect(summarize([change(0, "on"), change(1, "")], start, end)).toBeNull();
  });
  test("thinning keeps a spike", () => {
    const points = Array.from({ length: 1000 }, (_, i) => ({ at: String(i), value: i === 517 ? 99 : 1 }));
    const thinned = thin(points, 20);
    expect(thinned.length).toBeLessThanOrEqual(20);
    expect(thinned.some((p) => p.value === 99)).toBe(true);
  });
  test("a time without a zone is refused", () => {
    expect(() => period({ start: "2026-01-01T08:00:00" }, 7)).toThrow("time zone");
  });
});

describe("a pinned entity's tile", () => {
  const read = (external_id: string) => enrichEntity.run({ external_id, name: "", fields: { reading: "20 °C" } }, ctx);
  test("shows the reading now", async () => {
    expect(await read("sensor.still")).toEqual({ entity_id: "sensor.still", reading: "78.5 °C" });
    expect(await read("camera.floor")).toMatchObject({ reading: "Idle" });
  });
  test("never keeps an old reading as if it were current", async () => {
    expect(await read("sensor.cellar")).toMatchObject({ reading: "No reading" });
    expect(await read("sensor.gone")).toMatchObject({ reading: "Not found" });
    globalThis.fetch = (async () => { throw new Error("refused"); }) as any;
    expect(await read("sensor.still")).toMatchObject({ reading: "Not reachable" });
  });
});

describe("a pinned camera's picture", () => {
  const read = (external_id = "camera.floor") => readCamera.run({ external_id, name: "", fields: {} }, ctx) as Promise<any>;
  const answer = (body: any, init: ResponseInit) => { globalThis.fetch = (async (input: any, init2: any) => { sent.push({ url: new URL(String(input)), init: init2 }); return new Response(body, init); }) as any; };
  test("is the bytes Home Assistant sends, with the time, asked for with the account's token", async () => {
    answer(new Uint8Array([255, 216, 1]), { headers: { "content-type": "image/jpg" } });
    const { picture, taken_at } = await read();
    expect(picture).toBe("data:image/jpeg;base64,/9gB");
    expect(Date.now() - Date.parse(taken_at)).toBeLessThan(5_000);
    expect(sent[0]!.url.pathname).toBe("/api/camera_proxy/camera.floor");
    expect(sent[0]!.init.headers.authorization).toBe("Bearer secret-token");
  });
  test("is a picture or an error a person can read, never something else", async () => {
    answer("<script>", { headers: { "content-type": "image/svg+xml" } });
    await expect(read()).rejects.toThrow("not a picture");
    answer("", { headers: { "content-type": "image/jpeg" } });
    await expect(read()).rejects.toThrow("empty picture");
    answer("", { status: 500 });
    await expect(read()).rejects.toThrow("not answering");
    await expect(read("sensor.still")).rejects.toThrow("does not point at a camera");
  });
});

describe("a pinned camera's video", () => {
  const video = (external_id: string) => streamCamera.run({ external_id, name: "", fields: {} }, ctx);
  test("is that camera's stream, with the account's token in a header and not in the address", async () => {
    const { url, headers } = await video("camera.floor");
    expect(new URL(url).pathname).toBe("/api/camera_proxy_stream/camera.floor");
    expect(url).not.toContain("secret-token");
    expect(headers!.authorization).toBe("Bearer secret-token");
  });
  test("is a camera's and nothing else's", () => {
    expect(() => video("sensor.still")).toThrow("does not point at a camera");
    expect(() => video("camera.floor/../../states")).toThrow("not an entity id");
  });
});
