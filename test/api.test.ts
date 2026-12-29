import { env, exports } from "cloudflare:workers";
import { beforeEach, expect, it } from "vite-plus/test";
import schema from "../migrations/0001_init.sql?raw";
import { addDays, dayKey } from "../src/week.ts";

const today = dayKey(Date.now()), site = "https://booktruck.test";
let ip = 0;
const call = (method: string, path: string, data?: unknown, key?: string) =>
  exports.default.fetch(site + path, {
    method,
    headers: { "content-type": "application/json", "cf-connecting-ip": `10.0.0.${ip}`, ...(key ? { authorization: `Bearer ${key}` } : {}) },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
const owner = (method: string, path: string, data?: unknown) => call(method, path, data, env.OWNER_KEY);
const stop = { place: "India Gate", area: "New Delhi", kind: "Open-air bookshop", from: 660, to: 1140, lat: 28.6129, lon: 77.2295 };
const invite = { type: "Housing society", place: "Test Society", area: "Sector 50, Noida", phone: "+91 98000 00000" };

beforeEach(async () => {
  ip++;
  for (const t of ["stops", "spots", "invites"]) await env.DB.prepare(`DROP TABLE IF EXISTS ${t}`).run();
  const sql = schema.replace(/--.*$/gm, "").split(";").map((s) => s.trim()).filter(Boolean);
  await env.DB.batch(sql.map((s) => env.DB.prepare(s)));
});

it("shows a published stop to everyone and saves the spot", async () => {
  expect((await owner("PUT", `/api/stops/${today}`, stop)).status).toBe(200);
  expect(await (await call("GET", "/api/stops")).json()).toMatchObject({ stops: [{ date: today, place: "India Gate", from: 660, sample: false }] });
  expect(await (await owner("GET", "/api/owner")).json()).toMatchObject({ spots: [{ place: "India Gate", from: 660 }] });
});

it("replaces a stop with a rest day, then clears it", async () => {
  await owner("PUT", `/api/stops/${today}`, stop);
  await owner("PUT", `/api/stops/${today}`, { rest: true });
  expect(await (await call("GET", "/api/stops")).json()).toMatchObject({ stops: [{ rest: true, place: "" }] });
  expect(await (await owner("DELETE", `/api/stops/${today}`)).json()).toEqual({ stops: [] });
});

it("refuses every owner action without the key", async () => {
  for (const [m, p] of [["GET", "/api/owner"], ["PUT", `/api/stops/${today}`], ["DELETE", `/api/stops/${today}`], ["PATCH", "/api/invites/1"], ["DELETE", "/api/spots/1"]] as const)
    for (const key of [undefined, "wrong-key-wrong-key-wrong"]) { ip++; expect((await call(m, p, m === "PUT" ? stop : undefined, key)).status).toBe(401); }
  expect(await (await call("GET", "/api/stops")).json()).toEqual({ stops: [] });
});

it("saves a Google Maps link with the stop and the spot, and refuses other links", async () => {
  const map = "https://maps.app.goo.gl/AbC123";
  await owner("PUT", `/api/stops/${today}`, { ...stop, map: `India Gate ${map}` });
  expect(await (await owner("GET", "/api/owner")).json()).toMatchObject({ stops: [{ map }], spots: [{ map }] });
  expect(await (await owner("PUT", `/api/stops/${today}`, { ...stop, map: "https://example.com/maps/x" })).json()).toMatchObject({ field: "map" });
});

it("hides example stops from visitors once something real is announced, but keeps them for the owner", async () => {
  await env.DB.prepare("INSERT INTO stops (date, place, area, from_min, to_min, sample) VALUES (?, 'Example', 'Noida', 600, 700, 1)").bind(addDays(today, 2)).run();
  expect(await (await call("GET", "/api/stops")).json()).toMatchObject({ stops: [{ place: "Example", sample: true }] });
  await owner("PUT", `/api/stops/${addDays(today, 1)}`, stop);
  expect((await (await call("GET", "/api/stops")).json<{ stops: unknown[] }>()).stops).toHaveLength(1);
  expect((await (await owner("GET", "/api/owner")).json<{ stops: unknown[] }>()).stops).toHaveLength(2);
  await owner("PUT", `/api/stops/${addDays(today, 2)}`, stop);
  expect(await (await call("GET", "/api/stops")).json()).toMatchObject({ stops: [{ sample: false }, { sample: false }] });
});

it("names the field that needs fixing", async () => {
  expect(await (await owner("PUT", `/api/stops/${today}`, { ...stop, to: 600 })).json()).toMatchObject({ field: "to" });
  expect(await (await owner("PUT", `/api/stops/${today}`, { ...stop, place: " " })).json()).toMatchObject({ field: "place" });
  expect((await owner("PUT", `/api/stops/${addDays(today, -1)}`, stop)).status).toBe(400);
  expect((await owner("PUT", "/api/stops/2026-99-99", stop)).status).toBe(400);
  expect(await (await call("POST", "/api/invites", { ...invite, phone: "123" })).json()).toMatchObject({ field: "phone" });
});

it("keeps invitations private, once per phone and place, until marked done", async () => {
  expect((await call("POST", "/api/invites", invite)).status).toBe(201);
  expect((await call("POST", "/api/invites", { ...invite, phone: "09800000000" })).status).toBe(201);
  const get = async () => (await (await owner("GET", "/api/owner")).json<{ invites: { id: number; phone: string }[] }>()).invites;
  const list = await get();
  expect(list).toHaveLength(1);
  expect(list[0]!.phone).toBe("9800000000");
  await owner("PATCH", `/api/invites/${list[0]!.id}`, { done: true });
  expect(await get()).toHaveLength(0);
});

it("limits repeated invitations from one address", async () => {
  const codes: number[] = [];
  for (let i = 0; i < 14; i++) codes.push((await call("POST", "/api/invites", { ...invite, phone: `98000000${10 + i}` })).status);
  expect(codes).toContain(429);
});
