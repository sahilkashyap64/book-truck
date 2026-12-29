import { at, chatMessage, dayKey, directions, hours, isOpenDay, label, shelfDates, shortDate, status, weekday, type Stop } from "../src/week.ts";
import { $, h, lookFor, outside, truckSvg } from "./looks.ts";
import { canShareFiles, chatPoster, download } from "./poster.ts";

const shelf = $("#week"), van = $(".van"), plank = $(".plank");
let stops: Stop[] | null = JSON.parse($("#stops").textContent || "null") as Stop[] | null;
let dates: string[] = [], picked = "", drawn = "", shut = false, hinting = true;
van.innerHTML = truckSvg;

const find = (date: string) => stops?.find((s) => s.date === date);
const phone = matchMedia("(max-width:700px)");

/* Sharing. A WhatsApp link can only carry text, so the poster goes through the phone's share sheet,
   or through a small window where it can be copied or saved. */
const whatsapp = (stop: Stop) => `https://wa.me/?text=${encodeURIComponent(chatMessage(stop, Date.now(), location.origin))}`;
const posters = new Map<string, Promise<File>>();
function poster(stop: Stop) {
  const key = JSON.stringify([dayKey(Date.now()), stop]);
  let file = posters.get(key);
  if (!file) {
    posters.set(key, (file = chatPoster(stop, location.host)));
    file.catch(() => posters.delete(key));
  }
  return file;
}
const toApps = matchMedia("(pointer:coarse)").matches && canShareFiles();
const box = $<HTMLDialogElement>("dialog"), picture = box.querySelector("img")!, said = $("#share-said");
let current: { stop: Stop; file: File } | null = null;

async function share(e: Event, stop: Stop) {
  e.preventDefault();
  try {
    const file = await poster(stop);
    if (toApps) return await navigator.share({ files: [file], text: chatMessage(stop, Date.now(), location.origin) });
    current = { stop, file };
    URL.revokeObjectURL(picture.src);
    picture.src = URL.createObjectURL(file);
    picture.alt = isOpenDay(stop) ? `Poster: ${stop.place}, ${stop.area}, ${weekday(stop.date)} ${shortDate(stop.date)}, ${hours(stop)}` : "";
    $<HTMLAnchorElement>("#share-open").href = whatsapp(stop);
    said.textContent = "";
    box.showModal();
  } catch (x) { if ((x as Error).name !== "AbortError") location.href = whatsapp(stop); }
}
$("#share-copy").hidden = !(window.ClipboardItem && navigator.clipboard?.write);
$("#share-copy").addEventListener("click", () => {
  navigator.clipboard.write([new ClipboardItem({ "image/png": current!.file })])
    .then(() => { said.textContent = "Poster copied. Paste it into any chat or post."; }, () => { said.textContent = "Couldn’t copy it. Save the poster instead."; });
});
$("#share-app").hidden = !canShareFiles();
$("#share-app").addEventListener("click", () => {
  const { file, stop } = current!;
  navigator.share({ files: [file], text: chatMessage(stop, Date.now(), location.origin) })
    .catch((x: Error) => { if (x.name !== "AbortError") said.textContent = "Sharing didn’t work. Save the poster instead."; });
});
$("#share-save").addEventListener("click", () => { download(current!.file); said.textContent = "Poster saved."; });
$("#share-close").addEventListener("click", () => box.close());
box.addEventListener("click", (e) => { if (e.target === box) box.close(); });

function cover(date: string, stop: Stop | undefined, state: string) {
  const day = h("p", { class: "st" }, `${state}, ${weekday(date)} ${shortDate(date)}`);
  if (!isOpenDay(stop)) {
    return h("div", { class: "in-cover" }, day, h("h2", {}, stop ? "No stop" : "Still deciding"),
      h("p", { class: "c" }, stop ? "The truck isn’t out this day." : "This day hasn’t been announced yet."),
      h("div", { class: "btns" }, h("a", { class: "btn", href: "#invite" }, "Invite the truck")));
  }
  return h("div", { class: "in-cover" }, day, h("h2", { class: stop.place.length > 16 ? "long" : "" }, stop.place),
    h("p", { class: "c" }, stop.area, ...(stop.kind ? [h("br"), stop.kind] : [])), h("p", { class: "h" }, hours(stop)), stop.sample ? h("p", { class: "eg" }, "Just an example. The truck won’t be here.") : null,
    h("div", { class: "btns" }, h("a", { class: "btn", href: directions(stop), ...outside }, "Get directions"),
      h("a", { class: "btn alt", href: whatsapp(stop), ...outside, onclick: (e: Event) => void share(e, stop) }, "Share poster")));
}

function draw() {
  if (!stops) return;
  const now = Date.now(), all = stops;
  dates = shelfDates(all, now);
  if (!dates.includes(picked)) {
    const s = status(all, now), today = dayKey(now);
    picked = s.kind !== "none" && dates.includes(s.stop.date) ? s.stop.date : dates.includes(today) ? today : dates[0]!;
  }
  const focused = [...shelf.querySelectorAll(".spine")].indexOf(document.activeElement as Element);
  shelf.replaceChildren(...dates.map((date) => {
    const stop = find(date), look = lookFor(date), name = isOpenDay(stop) ? stop.place : stop ? "No stop" : "";
    const title = h("span", { class: "t" }, h("span", {}, name));
    title.style.fontFamily = look.family; title.style.fontWeight = String(look.weight);
    const book = h("li", { class: "book", "data-date": date },
      h("button", { class: "spine", type: "button", "aria-label": `${weekday(date)}: ${name || "not announced yet"}`, onclick: () => { hinting = false; shelf.classList.remove("beckon"); shut = picked === date && !shut; pick(date); } },
        h("b", {}, weekday(date).slice(0, 3)), title, h("i")),
      h("div", { class: "cover" }, cover(date, stop, label(date, stop, all, now))));
    for (const [k, v] of Object.entries({ bg: look.bg, fg: look.fg, h: `${look.h}%`, w: look.w, mw: `${look.mw}%`, size: `${look.size}px` })) book.style.setProperty(`--${k}`, String(v));
    return book;
  }));
  const next = status(all, now);
  $(".sample").hidden = next.kind === "none" || !next.stop.sample;
  $(".failed").hidden = true;
  pick(picked);
  fit();
  if (focused >= 0) shelf.querySelectorAll<HTMLElement>(".spine")[focused]?.focus();
}

function pick(date: string) {
  picked = date;
  for (const book of shelf.children as HTMLCollectionOf<HTMLElement>) {
    const on = !shut && book.dataset.date === date;
    book.classList.toggle("sel", on);
    book.querySelector(".spine")!.setAttribute("aria-expanded", String(on));
    book.querySelector<HTMLElement>(".cover")!.inert = !on;
  }
  park();
  // Ready before the tap: phones only open the share sheet straight after one.
  const stop = find(date);
  if (toApps && isOpenDay(stop)) poster(stop).catch(() => {});
}
/** The book widths animate, so measure where the open book will settle. */
function park() {
  const i = dates.indexOf(picked), width = plank.clientWidth;
  if (i < 0) return;
  let x = 60 + (i * (width - 120)) / 6;
  if (!phone.matches) { const r = shelf.children[i]!.getBoundingClientRect(); x = r.left + r.width / 2; }
  van.style.transform = `translateX(${x}px)`;
}
shelf.addEventListener("transitionend", (e) => { if ((e.target as HTMLElement).classList.contains("book")) { park(); fit(); } });

/** Shrinks lettering until a place name fits its spine. Very long names go onto two lines instead of getting tiny. */
function fit() {
  for (const t of shelf.querySelectorAll<HTMLElement>(".t")) {
    const text = t.firstElementChild as HTMLElement;
    t.style.fontSize = ""; t.classList.remove("wrap");
    const ratio = () => phone.matches ? t.clientWidth / text.offsetWidth : t.clientHeight / text.offsetHeight;
    const full = parseFloat(getComputedStyle(t).fontSize), r = ratio();
    if (!text.textContent || r >= 1) continue;
    if (full * r < 20) t.classList.add("wrap"); else t.style.fontSize = `${Math.floor(full * r)}px`;
  }
}

function tick() {
  if (!stops) return;
  const now = Date.now(), s = status(stops, now);
  const m = s.kind === "none" ? 0 : Math.max(0, Math.floor((s.until - now) / 1000));
  const two = (n: number) => String(n).padStart(2, "0"), hr = Math.floor(m / 3600);
  $("[data-verb]").textContent = s.kind === "open" ? "Closes in" : s.kind === "next" ? (s.stop.date === dayKey(now) ? "Opens in" : "Next stop opens in") : "Next stop";
  $("[data-count]").textContent = s.kind === "none" ? "Coming soon" : hr >= 48 ? `${Math.floor(hr / 24)} days ${hr % 24}h` : `${hr}h ${two(Math.floor(m / 60) % 60)}m ${two(m % 60)}s`;
  // Redraw when a stop opens or closes, or the date changes.
  const state = JSON.stringify([dayKey(now), s.kind, s.kind === "none" ? 0 : s.until]);
  if (state !== drawn) { if (drawn) picked = ""; drawn = state; draw(); }
}

async function refresh() {
  try {
    const r = await fetch("/api/stops");
    if (!r.ok) throw new Error(String(r.status));
    const fresh = ((await r.json()) as { stops: Stop[] }).stops;
    if (JSON.stringify(fresh) !== JSON.stringify(stops)) { stops = fresh; drawn = ""; }
    tick();
  } catch { if (!stops) { $(".failed").hidden = false; $("[data-verb]").textContent = ""; } }
}
$(".failed button").addEventListener("click", () => void refresh());
new ResizeObserver(() => { fit(); park(); }).observe(shelf);
document.addEventListener("visibilitychange", () => { if (!document.hidden) void refresh(); });
setInterval(() => { if (!document.hidden) void refresh(); }, 300_000);
setInterval(tick, 1000);
if (stops) tick(); else void refresh();
void document.fonts.ready.then(fit);

/* A hint that the books open: they lift in turn and catch the light. Three times at most, and never once a book has been tapped. */
if (matchMedia("(prefers-reduced-motion:no-preference)").matches) {
  for (const wait of [1800, 9000, 18000]) {
    setTimeout(() => {
      if (!hinting || document.hidden || shelf.getBoundingClientRect().bottom < 120) return;
      shelf.classList.add("beckon");
      setTimeout(() => shelf.classList.remove("beckon"), 2200);
    }, wait);
  }
}

/* Invitations */
const form = $<HTMLFormElement>("form"), sent = $(".sent"), send = form.querySelector("button")!;
const field = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
const query = new URLSearchParams(location.search);
for (const n of ["place", "area"]) field(n).value = (query.get(n) ?? "").slice(0, 80);

function complain(name: string, message: string) {
  const out = $(`#${name}-error`);
  out.textContent = message;
  if (name !== "form") field(name).setAttribute("aria-invalid", String(!!message));
}
form.addEventListener("input", (e) => { const n = (e.target as HTMLInputElement).name; if (n !== "type") complain(n, ""); complain("form", ""); });
form.addEventListener("submit", (e) => void submit(e));
async function submit(e: Event) {
  e.preventDefault();
  const v = Object.fromEntries(["place", "area", "phone"].map((n) => [n, field(n).value.trim()])) as Record<string, string>;
  const type = new FormData(form).get("type");
  const checks: [string, boolean, string][] = [
    ["place", !!v.place, "Add the name of the society, school or office."],
    ["area", !!v.area, "Add the area, such as Sector 50, Noida."],
    ["phone", v.phone!.replace(/\D/g, "").length >= 10, "Add a 10-digit mobile number so we can reply."]];
  for (const [n, ok, msg] of checks) complain(n, ok ? "" : msg);
  const first = checks.find(([, ok]) => !ok);
  if (first) return field(first[0]).focus();
  send.disabled = true; send.textContent = "Sending";
  try {
    const r = await fetch("/api/invites", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...v, type }) });
    const data = (await r.json()) as { error?: string; field?: string };
    if (!r.ok) {
      const known = data.field && data.field !== "type" ? data.field : "form";
      complain(known, data.error ?? "That didn’t send. Try again.");
      if (known !== "form") field(known).focus();
      return;
    }
    const link = `${location.origin}/?${new URLSearchParams({ place: v.place!, area: v.area! })}#invite`;
    $(".sent h3").textContent = `${v.place} is on the list.`;
    $<HTMLAnchorElement>(".sent a").href = `https://wa.me/?text=${encodeURIComponent(`I’ve asked Booktruck to visit ${v.place}. Want it too? Add your number: ${link}`)}`;
    form.hidden = true; sent.hidden = false; sent.focus();
  } catch { complain("form", "That didn’t send. Check your connection and try again."); }
  finally { send.disabled = false; send.textContent = "Send invitation"; }
}
$(".sent .plain").addEventListener("click", () => { form.reset(); for (const n of ["place", "area", "phone"]) field(n).value = ""; sent.hidden = true; form.hidden = false; field("place").focus(); });
