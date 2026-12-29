import { addDays, chatMessage, dayKey, isOpenDay, mapLink, shortDate, status, weekday, type Stop } from "../src/week.ts";
import { $, h, lookFor, outside } from "./looks.ts";
import { canShareFiles, download, drawPoster, posterFile } from "./poster.ts";

type Spot = Pick<Stop, "place" | "area" | "kind" | "lat" | "lon" | "map"> & { id: number; from: number; to: number };
type Invite = { id: number; type: string; place: string; area: string; phone: string; created_at: number };
class Failed extends Error { field: string | undefined; code: number; constructor(m: string, code: number, field?: string) { super(m); this.code = code; this.field = field; } }

const STORE = "booktruck-key";
let stops: Stop[] = [], spots: Spot[] = [], invites: Invite[] = [], date = dayKey(Date.now());
let pin: { lat: number; lon: number } | null = null, dirty = false, freshLink = false;
const form = $<HTMLFormElement>("#stop"), canvas = $<HTMLCanvasElement>("canvas"), publish = $<HTMLButtonElement>("#publish");
const input = (n: string) => $<HTMLInputElement>(`#${n}`);
const find = (d: string) => stops.find((s) => s.date === d);
const mins = (v: string) => (v ? Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5)) : null);
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

async function api<T>(method: string, path: string, data?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(path, { method, headers: { authorization: `Bearer ${localStorage.getItem(STORE) ?? ""}`, "content-type": "application/json" }, ...(data ? { body: JSON.stringify(data) } : {}) });
  } catch { throw new Failed("No connection. Check your internet and try again.", 0); }
  const out = (await r.json().catch(() => ({ error: "Something went wrong. Try again." }))) as T & { error?: string; field?: string };
  if (!r.ok) throw new Failed(out.error ?? "Something went wrong. Try again.", r.status, out.field);
  return out;
}

let timer = 0;
function toast(message: string, action?: [string, () => void]) {
  clearTimeout(timer);
  const box = $(".toast");
  box.replaceChildren(h("span", {}, message), ...(action ? [h("button", { class: "plain", type: "button", onclick: action[1] }, action[0])] : []));
  timer = window.setTimeout(() => box.replaceChildren(), 6000);
}
const fail = (e: unknown) => { if (e instanceof Failed && e.code === 401) lock(e.message); else toast(e instanceof Error ? e.message : "Something went wrong. Try again."); };

/* The key arrives after the # in the private link, which browsers never send to a server. */
function takeKey(from: string) {
  const key = decodeURIComponent(from.includes("#") ? from.slice(from.indexOf("#") + 1) : from).trim();
  if (key) localStorage.setItem(STORE, key);
}
function lock(why?: string) {
  localStorage.removeItem(STORE);
  $(".loading").hidden = $(".desk").hidden = true; $(".locked").hidden = false;
  if (why) $("#locked-why").textContent = `${why} You can also paste it here.`;
}
async function load() {
  if (!localStorage.getItem(STORE)) return lock();
  $(".locked").hidden = true; $(".loading").hidden = false;
  try {
    ({ stops, spots, invites } = await api<{ stops: Stop[]; spots: Spot[]; invites: Invite[] }>("GET", "/api/owner"));
    $(".loading").hidden = true; $(".desk").hidden = false;
    drawInvites(); choose(date);
  } catch (e) {
    if (e instanceof Failed && e.code === 401) return lock(e.message);
    $(".loading").replaceChildren((e as Error).message, " ", h("button", { class: "plain", type: "button", onclick: () => { $(".loading").textContent = "Loading your week…"; void load(); } }, "Try again"));
  }
}

function drawDays() {
  const today = dayKey(Date.now()), row = $(".days"), focused = row.contains(document.activeElement), x = row.scrollLeft;
  row.replaceChildren(...Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((d) => {
    const s = find(d), look = lookFor(d);
    const b = h("button", { type: "button", class: s ? "" : "none", "aria-pressed": d === date ? "true" : "false", onclick: () => switchTo(d) },
      h("b", {}, d === today ? "Today" : weekday(d).slice(0, 3)), h("span", {}, shortDate(d)), h("span", { class: "w" }, !s ? "Not set" : !isOpenDay(s) ? "No stop" : s.sample ? `Example: ${s.place}` : s.place));
    b.style.setProperty("--bg", look.bg); b.style.setProperty("--fg", look.fg);
    return b;
  }));
  row.scrollLeft = x;
  const on = row.querySelector<HTMLElement>("[aria-pressed=true]")!;
  if (focused) on.focus({ preventScroll: true });
  if (on.offsetLeft < row.scrollLeft || on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = on.offsetLeft - 40;
}
function switchTo(d: string) {
  if (d === date) return;
  if (dirty && !confirm(`You haven’t published your changes to ${weekday(date)}. Leave without publishing?`)) return;
  choose(d);
}
function choose(d: string) {
  date = d;
  const s = find(d), open = isOpenDay(s);
  $("#day").textContent = `${weekday(d)}, ${shortDate(d)}`;
  $("#clear").hidden = !s; $("#example").hidden = !s?.sample;
  form.querySelector<HTMLInputElement>(`[name=out][value=${s && !open ? "no" : "yes"}]`)!.checked = true;
  fill(open ? s : null);
  dirty = false; clearErrors(); sync(); drawDays(); drawSpots(); void preview();
}
function fill(s: Pick<Spot, "place" | "area" | "kind" | "from" | "to" | "lat" | "lon" | "map"> | null) {
  for (const n of ["place", "area", "kind"] as const) input(n).value = s?.[n] ?? "";
  input("from").value = s ? hhmm(s.from) : ""; input("to").value = s ? hhmm(s.to) : "";
  input("map").value = s?.map ?? ""; freshLink = false;
  pin = s && s.lat !== null && s.lon !== null ? { lat: s.lat, lon: s.lon } : null;
}
const isOut = () => new FormData(form).get("out") === "yes";
function sync() {
  $(".out").hidden = !isOut();
  publish.textContent = `${find(date) ? "Update" : "Publish"} ${weekday(date)}`;
  const link = mapLink(input("map").value);
  $("#pin").textContent = link ? "Directions will open your Google Maps link." : pin ? "Exact spot saved. Directions lead right to the truck." : "No exact spot yet, so directions will search for the place name.";
  $("#locate").textContent = pin ? "Reset to where I am now" : "Use where I am now";
}
const chosen = () => spots.find((s) => s.place === input("place").value && s.area === input("area").value);
$("#forget").addEventListener("click", () => {
  const s = chosen();
  if (!s || !confirm(`Remove ${s.place} from your saved places? Stops you’ve published stay as they are.`)) return;
  api("DELETE", `/api/spots/${s.id}`).then(() => { spots = spots.filter((x) => x !== s); drawSpots(); toast(`${s.place} is removed from your saved places.`); }).catch(fail);
});
function drawSpots() {
  const on = chosen();
  $("#forget").hidden = !on; $("#forget").textContent = on ? `Remove ${on.place} from saved places` : "";
  $(".saved").hidden = !spots.length;
  $(".spots").replaceChildren(...spots.map((s) => h("button", { type: "button", class: "spot", "aria-pressed": String(s.place === input("place").value && s.area === input("area").value), onclick: () => { fill(s); dirty = true; clearErrors(); sync(); drawSpots(); } }, `${s.place}, ${s.area}`)));
}
const FIELDS = ["place", "area", "from", "to", "map"];
function complain(n: string, m: string) { $(`#${n}-error`).textContent = m; if (n !== "form") input(n).setAttribute("aria-invalid", String(!!m)); }
function clearErrors() { for (const n of [...FIELDS, "form"]) complain(n, ""); }

form.addEventListener("input", (e) => {
  const n = (e.target as HTMLInputElement).name;
  dirty = true;
  // A pin or saved link belongs to the place it was saved with.
  if (n === "place" || n === "area") { pin = null; if (!freshLink) input("map").value = ""; }
  if (n === "map") {
    // Google's share sheet can copy the place name along with the link. Keep just the link.
    const link = mapLink(input("map").value);
    if (link && /\s/.test(input("map").value.trim())) input("map").value = link;
    freshLink = !!input("map").value; pin = null;
  }
  if (FIELDS.includes(n)) complain(n, "");
  sync(); if (n === "place" || n === "area") drawSpots();
});
$("#locate").addEventListener("click", () => {
  if (!navigator.geolocation) return toast("This phone can’t share its location. Directions will search for the place name.");
  $("#pin").textContent = "Finding you…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => { pin = { lat: Number(coords.latitude.toFixed(5)), lon: Number(coords.longitude.toFixed(5)) }; input("map").value = ""; freshLink = false; complain("map", ""); dirty = true; sync(); if (coords.accuracy > 150) toast(`That’s only accurate to about ${Math.round(coords.accuracy)} metres. Try again outdoors.`); },
    (e) => { sync(); toast(e.code === 1 ? "Location is turned off for this page. Allow it in your browser settings, then try again." : "Couldn’t find you. Try again outdoors."); },
    { enableHighAccuracy: true, timeout: 15000 });
});
form.addEventListener("submit", (e) => { e.preventDefault(); void save(); });
async function save() {
  clearErrors(); publish.disabled = true; publish.textContent = "Publishing";
  try {
    const data = isOut() ? { place: input("place").value, area: input("area").value, kind: input("kind").value, from: mins(input("from").value), to: mins(input("to").value), map: input("map").value, ...pin } : { rest: true };
    ({ stops } = await api<{ stops: Stop[] }>("PUT", `/api/stops/${date}`, data));
    dirty = false;
    toast(`${weekday(date)} is live on the site.`, ["See poster", () => $(".post").scrollIntoView()]);
    api<{ spots: Spot[] }>("GET", "/api/owner").then((r) => { spots = r.spots; drawSpots(); }).catch(() => {});
    $("#clear").hidden = false; $("#example").hidden = true; drawDays(); void preview();
  } catch (x) {
    if (x instanceof Failed && x.field && FIELDS.includes(x.field)) { complain(x.field, x.message); input(x.field).focus(); }
    else if (x instanceof Failed && x.code !== 401) complain("form", x.message); else fail(x);
  } finally { publish.disabled = false; sync(); }
}
$("#clear").addEventListener("click", () => {
  const was = find(date), d = date;
  if (!was) return;
  api<{ stops: Stop[] }>("DELETE", `/api/stops/${d}`).then((r) => {
    stops = r.stops; choose(d);
    toast(`${weekday(d)} is cleared from the site.`, ["Undo", () => { api<{ stops: Stop[] }>("PUT", `/api/stops/${d}`, was).then((x) => { stops = x.stops; choose(d); toast(`${weekday(d)} is back.`); }).catch(fail); }]);
  }).catch(fail);
});

/* Poster: the chosen day if it is published, otherwise the next stop. */
let shown: Stop | undefined;
async function preview() {
  const s = status(stops, Date.now());
  shown = find(date) ?? (s.kind === "none" ? undefined : s.stop);
  const has = !!shown;
  canvas.hidden = !has; $(".acts").hidden = !has || !!shown?.sample;
  $(".post-note").textContent = !shown ? "Publish a day and its poster appears here." : shown.sample ? "This is an example. Publish a real stop and you can share its poster." : shown.date === date ? `Ready for ${weekday(date)}. Fits WhatsApp Status and Instagram Stories.` : `${weekday(date)} isn’t published, so this shows ${weekday(shown.date)}.`;
  if (shown) await drawPoster(canvas, shown, shown.date, location.host);
}
const file = () => posterFile(canvas, shown!.date);
const message = () => chatMessage(shown!, Date.now(), location.origin);
$("#share").hidden = !canShareFiles();
$("#share").addEventListener("click", () => { file().then((f) => navigator.share({ files: [f], text: message() })).catch((e: Error) => { if (e.name !== "AbortError") toast("Sharing didn’t work. Save the poster instead."); }); });
$("#save").addEventListener("click", () => { file().then((f) => { download(f); toast("Poster saved."); }).catch(fail); });
$("#copy").addEventListener("click", () => { navigator.clipboard.writeText(message()).then(() => toast("Message copied."), () => toast("Couldn’t copy. Check your browser’s permissions.")); });

/* Invitations, grouped so the areas asking most come first. */
function drawInvites() {
  const groups = new Map<string, Invite[]>();
  for (const i of invites) { const k = i.area.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); groups.set(k, [...(groups.get(k) ?? []), i]); }
  $(".asks-note").textContent = invites.length ? "Areas with the most requests come first." : "Nobody has asked yet. When someone invites the truck, they’ll show up here.";
  $(".areas").replaceChildren(...[...groups.values()].sort((a, b) => b.length - a.length).map((g) => h("div", {},
    h("h3", {}, `${g[0]!.area}: ${g.length} ${g.length === 1 ? "request" : "requests"}`),
    h("ul", {}, ...g.map((i) => h("li", { class: "ask" }, h("p", {}, h("span", { class: "who" }, i.place), h("br"), h("span", { class: "soft" }, `${i.type}, asked ${shortDate(dayKey(i.created_at))}`)),
      h("p", { class: "links" }, h("a", { href: `tel:+91${i.phone}` }, `Call ${i.phone}`), h("a", { href: `https://wa.me/91${i.phone}?text=${encodeURIComponent(`Hello! This is Booktruck. Thank you for inviting us to ${i.place}.`)}`, ...outside }, "WhatsApp")),
      h("button", { class: "plain", type: "button", "aria-label": `Mark ${i.place} as done`, onclick: () => finish(i) }, "Done")))))));
}
function finish(i: Invite) {
  const set = (done: boolean) => api("PATCH", `/api/invites/${i.id}`, { done });
  set(true).then(() => {
    invites = invites.filter((x) => x !== i); drawInvites();
    toast(`${i.place} marked as done.`, ["Undo", () => { set(false).then(() => { invites = [...invites, i].sort((a, b) => b.created_at - a.created_at); drawInvites(); toast("Back on the list."); }).catch(fail); }]);
  }).catch(fail);
}

$("#unlock").addEventListener("submit", (e) => { e.preventDefault(); takeKey(input("link").value); input("link").value = ""; void load(); });
function start() { if (location.hash) { takeKey(location.hash); history.replaceState(null, "", location.pathname); } void load(); }
addEventListener("hashchange", () => { if (location.hash) start(); });
addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });
start();
