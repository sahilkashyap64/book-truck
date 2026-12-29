import { env } from "cloudflare:workers";
import { addDays, announcement, dayKey, mapLink, status, type Stop } from "./week.ts";

type Row = Omit<Stop, "rest" | "sample" | "from" | "to"> & { rest: number; sample: number; from_min: number | null; to_min: number | null };
const TYPES = ["Housing society", "School or college", "Office", "Private event"];

const json = (data: unknown, code = 200) =>
  Response.json(data, { status: code, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
class Bad extends Error {
  field?: string;
  constructor(message: string, field?: string) { super(message); this.field = field; }
}

async function stops(): Promise<Stop[]> {
  const today = dayKey(Date.now());
  const { results } = await env.DB.prepare("SELECT * FROM stops WHERE date BETWEEN ? AND ? ORDER BY date")
    .bind(addDays(today, -7), addDays(today, 21)).all<Row>();
  return results.map(({ from_min, to_min, rest, sample, ...r }) => ({ ...r, rest: !!rest, sample: !!sample, from: from_min, to: to_min }));
}

/** What visitors see. Example stops step aside as soon as the owner has announced something real. */
async function publicStops(): Promise<Stop[]> {
  const all = await stops(), today = dayKey(Date.now());
  return all.some((s) => !s.sample && s.date >= today) ? all.filter((s) => !s.sample) : all;
}

/** Compares digests, so neither length nor content leaks through timing. */
async function isOwner(request: Request): Promise<boolean> {
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!env.OWNER_KEY || env.OWNER_KEY.length < 20) return false;
  const digest = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  const [a, b] = await Promise.all([digest(given), digest(env.OWNER_KEY)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

async function body(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new Bad("Send JSON.");
  if (Number(request.headers.get("content-length") ?? 0) > 5000) throw new Bad("That is too long.");
  const data: unknown = await request.json().catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Bad("Send a JSON object.");
  return data as Record<string, unknown>;
}
function text(data: Record<string, unknown>, field: string, message: string, max = 80): string {
  const v = data[field];
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  if (!s) throw new Bad(message, field);
  if (s.length > max) throw new Bad(`Keep this under ${max} characters.`, field);
  return s;
}
const within = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null);

async function publish(date: string, data: Record<string, unknown>) {
  const today = dayKey(Date.now());
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date)) || date < today || date > addDays(today, 21))
    throw new Bad("Pick a day in the next three weeks.");
  const save = "INSERT OR REPLACE INTO stops (date, rest, place, area, kind, from_min, to_min, lat, lon, map, sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)";
  if (data.rest === true) {
    await env.DB.prepare(save).bind(date, 1, "", "", "", null, null, null, null, "").run();
    return;
  }
  const place = text(data, "place", "Add the place, such as India Gate.", 40);
  const area = text(data, "area", "Add the area, such as New Delhi.", 40);
  const kind = typeof data.kind === "string" ? data.kind.trim().slice(0, 40) : "";
  const from = within(data.from, 0, 1439), to = within(data.to, 1, 1439);
  if (from === null) throw new Bad("Add an opening time.", "from");
  if (to === null || to <= from) throw new Bad("Closing time must be after opening time.", "to");
  const pasted = typeof data.map === "string" ? data.map.trim() : "", map = pasted ? mapLink(pasted) : "";
  if (map === null) throw new Bad("That isn’t a Google Maps link. In Google Maps, tap Share, then Copy link.", "map");
  const lat = within(data.lat, -90, 90), lon = within(data.lon, -180, 180), pin = lat !== null && lon !== null;
  const spot = [place, area, kind, Math.round(from), Math.round(to), pin ? lat : null, pin ? lon : null, map] as const;
  await env.DB.batch([
    env.DB.prepare(save).bind(date, 0, ...spot),
    env.DB.prepare(`INSERT INTO spots (place, area, kind, from_min, to_min, lat, lon, map, used_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (place, area) DO UPDATE SET kind = excluded.kind, from_min = excluded.from_min, to_min = excluded.to_min,
      lat = excluded.lat, lon = excluded.lon, map = excluded.map, used_at = excluded.used_at`).bind(...spot, Date.now()),
  ]);
}

async function invite(request: Request) {
  const data = await body(request);
  const type = TYPES.find((t) => t === data.type);
  if (!type) throw new Bad("Choose where the truck should park.", "type");
  const place = text(data, "place", "Add the name of the society, school or office.");
  const area = text(data, "area", "Add the area, such as Sector 50, Noida.");
  const digits = typeof data.phone === "string" ? data.phone.replace(/\D/g, "") : "";
  const phone = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits.replace(/^0(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Bad("Add a 10-digit mobile number so we can reply.", "phone");
  await env.DB.prepare("INSERT INTO invites (type, place, area, phone, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(type, place, area, phone, Date.now()).run();
}

async function api(request: Request, path: string): Promise<Response> {
  const { method } = request, ip = request.headers.get("cf-connecting-ip") ?? "local";
  if (path === "/api/stops" && method === "GET") return json({ stops: await publicStops() });
  if (path === "/api/invites" && method === "POST") {
    if (!(await env.LIMIT.limit({ key: `invite:${ip}` })).success) return json({ error: "Too many tries. Wait a minute and send it again." }, 429);
    await invite(request);
    return json({ ok: true }, 201);
  }

  // Everything below is for the owner only.
  if (!(await isOwner(request))) {
    if (!(await env.LIMIT.limit({ key: `key:${ip}` })).success) return json({ error: "Too many tries. Wait a minute." }, 429);
    return json({ error: "This link isn’t working. Open the full private link again." }, 401);
  }
  if (path === "/api/owner" && method === "GET") {
    const [week, spots, invites] = await Promise.all([
      stops(),
      env.DB.prepare('SELECT id, place, area, kind, from_min AS "from", to_min AS "to", lat, lon, map FROM spots ORDER BY used_at DESC LIMIT 24').all(),
      env.DB.prepare("SELECT id, type, place, area, phone, created_at FROM invites WHERE done = 0 ORDER BY created_at DESC LIMIT 500").all(),
    ]);
    return json({ stops: week, spots: spots.results, invites: invites.results });
  }
  const [, , kind, id = ""] = path.split("/");
  if (kind === "stops" && method === "PUT") { await publish(id, await body(request)); return json({ stops: await stops() }); }
  if (kind === "stops" && method === "DELETE") { await env.DB.prepare("DELETE FROM stops WHERE date = ?").bind(id).run(); return json({ stops: await stops() }); }
  if (kind === "spots" && method === "DELETE") { await env.DB.prepare("DELETE FROM spots WHERE id = ?").bind(Number(id)).run(); return json({ ok: true }); }
  if (kind === "invites" && method === "PATCH") {
    const { done } = await body(request);
    await env.DB.prepare("UPDATE invites SET done = ? WHERE id = ?").bind(done === false ? 0 : 1, Number(id)).run();
    return json({ ok: true });
  }
  return json({ error: "Not found." }, 404);
}

/** Puts the current stop into the page and into its link preview. */
async function home(request: Request): Promise<Response> {
  const page = await env.ASSETS.fetch(request);
  if (!page.ok) return page;
  const list = await publicStops().catch((e: unknown) => { console.error("stops failed", e); return null; });
  const now = Date.now(), s = list ? status(list, now) : null, origin = new URL(request.url).origin;
  const live = s && s.kind !== "none" && !s.stop.sample ? announcement(s.stop, now) : null;
  const set = (name: string, value: string) => ({ element(e: Element) { e.setAttribute(name, value); } });
  const out = new HTMLRewriter()
    .on("#stops", { element(e) { e.setInnerContent(JSON.stringify(list).replaceAll("<", "\\u003c"), { html: true }); } })
    .on('meta[property="og:url"]', set("content", `${origin}/`))
    .on('meta[property="og:image"]', set("content", `${origin}/og.png`));
  if (live) out.on('meta[property="og:title"]', set("content", live));
  const response = new Response(out.transform(page).body, page);
  response.headers.set("cache-control", "no-store");
  response.headers.delete("etag");
  return response;
}

export default {
  async fetch(request): Promise<Response> {
    const path = new URL(request.url).pathname;
    try {
      return path.startsWith("/api/") ? await api(request, path) : await home(request);
    } catch (e) {
      if (e instanceof Bad) return json({ error: e.message, field: e.field }, 400);
      console.error("request failed", path, e);
      return json({ error: "Something went wrong on our side. Try again." }, 500);
    }
  },
} satisfies ExportedHandler;
