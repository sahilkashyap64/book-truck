/** Schedule logic shared by the Worker, both pages and the tests. All dates and times are Delhi time. */
export type Stop = {
  date: string; rest: boolean; place: string; area: string; kind: string;
  from: number | null; to: number | null; lat: number | null; lon: number | null; map: string; sample: boolean;
};
export type OpenStop = Stop & { from: number; to: number };

const IST = 330 * 60_000;
const DAY = 86_400_000;
export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const dayKey = (now: number) => new Date(now + IST).toISOString().slice(0, 10);
export const addDays = (key: string, n: number) => new Date(Date.parse(key) + n * DAY).toISOString().slice(0, 10);
export const weekday = (key: string) => DAYS[new Date(key).getUTCDay()]!;
export const shortDate = (key: string) =>
  new Date(key).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
/** The instant a Delhi clock shows `minutes` past midnight on `key`. */
export const at = (key: string, minutes: number) => Date.parse(key) - IST + minutes * 60_000;

export const clock = (m: number) => {
  const h = Math.floor(m / 60), min = m % 60;
  return `${((h + 11) % 12) + 1}${min ? `:${String(min).padStart(2, "0")}` : ""}${h % 24 < 12 ? "am" : "pm"}`;
};
export const hours = (s: OpenStop) => `${clock(s.from)} to ${clock(s.to)}`;
export const isOpenDay = (s: Stop | undefined): s is OpenStop => !!s && !s.rest && s.from !== null && s.to !== null;

export type Status = { kind: "open" | "next"; stop: OpenStop; until: number } | { kind: "none" };
/** The stop that is open right now, otherwise the next one to open. */
export function status(stops: Stop[], now: number): Status {
  const ahead = stops.filter(isOpenDay).filter((s) => at(s.date, s.to) > now).sort((a, b) => a.date.localeCompare(b.date));
  const stop = ahead[0];
  if (!stop) return { kind: "none" };
  return at(stop.date, stop.from) <= now
    ? { kind: "open", stop, until: at(stop.date, stop.to) }
    : { kind: "next", stop, until: at(stop.date, stop.from) };
}

/** Monday to Sunday. Moves on to next week once this week has nothing left and next week has been announced. */
export function shelfDates(stops: Stop[], now: number): string[] {
  const today = dayKey(now);
  const monday = addDays(today, -((new Date(today).getUTCDay() + 6) % 7));
  const s = status(stops, now);
  const start = s.kind !== "none" && s.stop.date >= addDays(monday, 7) ? addDays(monday, 7) : monday;
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function label(date: string, stop: Stop | undefined, stops: Stop[], now: number): string {
  const today = dayKey(now), s = status(stops, now);
  if (!stop) return date < today ? "No stop was announced" : "Not announced yet";
  if (!isOpenDay(stop)) return "No stop";
  if (stop.sample) return "Example stop";
  if (now >= at(date, stop.to)) return date === today ? "Closed for today" : "Been and gone";
  if (s.kind === "open" && s.stop.date === date) return "Open now";
  if (date === today) return `Opens at ${clock(stop.from)}`;
  return s.kind !== "none" && s.stop.date === date ? "Next stop" : "Coming up";
}

/** Finds a Google Maps link in pasted text, which may include the place name. Returns null for any other site. */
export function mapLink(pasted: string): string | null {
  for (const [found] of pasted.matchAll(/(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}\/[^\s<>"]*/gi)) {
    const href = /^https?:/i.test(found) ? found : `https://${found}`;
    if (found.length > 1000 || !URL.canParse(href)) continue;
    const u = new URL(href), maps = /^\/maps(\/|$)/.test(u.pathname);
    const ok = u.hostname === "maps.app.goo.gl" ? u.pathname.length > 1
      : /^maps\.google\.(com|co\.in)$/.test(u.hostname) ? maps || u.pathname === "/"
      : /^(goo\.gl|(www\.)?google\.(com|co\.in))$/.test(u.hostname) && maps;
    if (!ok || u.port || u.username || u.password) continue;
    u.protocol = "https:";
    return u.href;
  }
  return null;
}

/** The owner's own map link, then the saved pin, then a search for the place name. */
export const directions = (s: Stop) => s.map ||
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.lat !== null && s.lon !== null ? `${s.lat},${s.lon}` : `${s.place}, ${s.area}`)}`;

export const announcement = (s: OpenStop, now: number) =>
  `${s.date === dayKey(now) ? "Today" : `${weekday(s.date)}, ${shortDate(s.date)}`}: Booktruck is at ${s.place}, ${s.area}, ${hours(s)}.`;

/** A message to paste or send in WhatsApp, where *stars* make bold text. */
export const chatMessage = (s: Stop, now: number, site: string) => isOpenDay(s)
  ? `*${s.sample ? "Example: " : ""}Booktruck at ${s.place}*\n${s.area}\n${s.date === dayKey(now) ? "Today" : weekday(s.date)}, ${shortDate(s.date)}, ${hours(s)}\n\nDirections: ${directions(s)}\nThe full week: ${site}/`
  : `*No Booktruck stop on ${weekday(s.date)}, ${shortDate(s.date)}*\nSee the rest of the week: ${site}/`;
