import { clock, dayKey, isOpenDay, shortDate, weekday, type Stop } from "../src/week.ts";
import { lookFor, LOOKS, TRUCK } from "./looks.ts";

const W = 1080, H = 1920, NAVY = "#101b6b", LIME = "#d9f25f";

/** Splits text into lines no wider than `max`, shrinking until it fits in `rows`. */
function fit(c: CanvasRenderingContext2D, text: string, font: (px: number) => string, px: number, max: number, rows: number) {
  for (; ; px -= 4) {
    c.font = font(px);
    const lines: string[] = [""];
    for (const word of text.split(" ")) {
      const next = `${lines.at(-1)} ${word}`.trim();
      if (c.measureText(next).width <= max || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(word);
    }
    if (px <= 40 || (lines.length <= rows && lines.every((l) => c.measureText(l).width <= max))) return { lines, px };
  }
}

/** Draws a 9:16 story. Key content stays clear of the bars WhatsApp and Instagram put at the top and bottom. */
export async function drawPoster(canvas: HTMLCanvasElement, stop: Stop, date: string, host: string) {
  await Promise.all(['400 40px "Rozha One"', '700 40px "Khand"', '800 40px "Anek Latin"', '800 40px "Baloo 2"'].map((f) => document.fonts.load(f)));
  const c = canvas.getContext("2d")!, look = lookFor(date), i = LOOKS.indexOf(look);
  const rect = (x: number, y: number, w: number, h: number, r: number[], fill: string) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const rozha = (px: number) => `400 ${px}px "Rozha One"`, anek = (px: number) => `700 ${px}px "Anek Latin"`, khand = (px: number) => `700 ${px}px "Khand"`;
  c.textBaseline = "alphabetic"; c.textAlign = "left";
  c.fillStyle = "#2740d6"; c.fillRect(0, 0, W, H);
  c.fillStyle = LIME; c.font = rozha(92); c.fillText("Booktruck", 70, 336);

  const base = 1560;
  rect(-40, 560, 96, base - 560, [0, 10, 0, 0], LOOKS[(i + 6) % 7]!.bg);
  rect(1024, 640, 120, base - 640, [10, 0, 0, 0], LOOKS[(i + 1) % 7]!.bg);
  const x = 66, y = 420, w = 948, spine = 150;
  rect(x, y, w, base - y, [12, 22, 0, 0], look.bg);
  const shade = c.createLinearGradient(x, 0, x + spine, 0);
  for (const [at, a] of [[0, 0.3], [0.14, 0], [0.84, 0], [1, 0.26]] as const) shade.addColorStop(at, `rgba(0,0,0,${a})`);
  c.fillStyle = shade; c.fillRect(x, y + 12, spine, base - y - 12);

  c.fillStyle = look.fg;
  c.save(); c.translate(x + spine / 2, (y + base) / 2); c.rotate(Math.PI / 2); c.textAlign = "center"; c.textBaseline = "middle";
  c.font = `${look.weight} 92px ${look.family}`; c.fillText(weekday(date), 0, 4); c.restore();
  for (const ty of [base - 74, base - 54]) c.fillRect(x + 36, ty, spine - 72, 6);

  const left = x + spine + 48, max = w - spine - 92;
  c.font = anek(50); c.fillText((stop.sample ? "Example: " : "") + (date === dayKey(Date.now()) ? `Today, ${shortDate(date)}` : `${weekday(date)}, ${shortDate(date)}`), left, y + 112);
  const open = isOpenDay(stop);
  const title = fit(c, open ? stop.place : date === dayKey(Date.now()) ? "No stop today" : "No stop", rozha, 168, max, 3);
  let ty = y + 260 + title.px * 0.5;
  for (const l of title.lines) { c.fillText(l, left, ty); ty += title.px * 0.98; }
  if (open) {
    const area = fit(c, stop.area, anek, 62, max, 1);
    c.fillText(area.lines.join(" "), left, ty + 14);
    if (stop.kind) { const k = fit(c, stop.kind, anek, 50, max, 1); c.fillText(k.lines.join(" "), left, ty + 90); }
    const time = `${clock(stop.from)} to ${clock(stop.to)}`, t = fit(c, time, khand, 150, max, 1);
    c.fillText(time, left, base - 84 + (t.px < 150 ? -10 : 0));
  }

  c.fillStyle = NAVY; c.fillRect(0, base, W, H - base);
  c.save(); c.translate(70, base + 24); c.scale(1.9, 1.9);
  c.fillStyle = LIME; c.fill(new Path2D(TRUCK.body)); c.fillStyle = NAVY; c.fill(new Path2D(TRUCK.glass)); c.fillStyle = "#ffb81c"; c.fill(new Path2D(TRUCK.gold)); c.fillStyle = "#ff9ec4"; c.fill(new Path2D(TRUCK.pink));
  for (const cx of [18, 74]) { c.beginPath(); c.arc(cx, 43, 8, 0, 7); c.fillStyle = LIME; c.fill(); c.strokeStyle = NAVY; c.lineWidth = 2.5; c.stroke(); }
  c.restore();
  c.fillStyle = "#fff"; c.font = anek(38); c.fillText(open ? "Directions and the full week at" : "See the rest of the week at", 290, base + 66);
  const u = fit(c, host, anek, 50, 720, 1); c.fillStyle = LIME; c.fillText(u.lines.join(""), 290, base + 124);
  canvas.setAttribute("aria-label", open ? `Poster: ${stop.place}, ${stop.area}, ${clock(stop.from)} to ${clock(stop.to)}` : "Poster: no stop");
}

export const posterFile = async (canvas: HTMLCanvasElement, date: string) =>
  new File([await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("The poster couldn’t be made. Try again."))), "image/png"))], `booktruck-${date}.png`, { type: "image/png" });

/** The same poster without the empty space a story needs, so it fills a chat bubble. */
export async function chatPoster(stop: Stop, host: string): Promise<File> {
  const full = document.createElement("canvas"), chat = document.createElement("canvas");
  full.width = chat.width = W; full.height = H; chat.height = 1520;
  await drawPoster(full, stop, stop.date, host);
  chat.getContext("2d")!.drawImage(full, 0, -210);
  return posterFile(chat, stop.date);
}
export function download(file: File) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
/** Whether this browser can hand a picture to other apps. */
export const canShareFiles = () => !!navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] });
