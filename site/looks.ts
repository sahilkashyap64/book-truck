/** Seven bookcloths, Monday first: colours, lettering and proportions. Used by the shelf, the update page and the poster. */
export const LOOKS = [
  { bg: "#a8dcff", fg: "#101b6b", weight: 700, family: '"Khand"', size: 46, h: 76, w: 0.8, mw: 86 },
  { bg: "#e0361f", fg: "#ffffff", weight: 400, family: '"Rozha One"', size: 44, h: 96, w: 1.1, mw: 96 },
  { bg: "#ffb81c", fg: "#101b6b", weight: 800, family: '"Baloo 2"', size: 40, h: 84, w: 0.9, mw: 90 },
  { bg: "#0b7a6d", fg: "#ffffff", weight: 700, family: '"Khand"', size: 54, h: 91, w: 1.2, mw: 98 },
  { bg: "#ff9ec4", fg: "#101b6b", weight: 800, family: '"Anek Latin"', size: 38, h: 79, w: 0.85, mw: 88 },
  { bg: "#fbfbff", fg: "#c92a15", weight: 400, family: '"Rozha One"', size: 44, h: 93, w: 1, mw: 94 },
  { bg: "#d9f25f", fg: "#101b6b", weight: 800, family: '"Baloo 2"', size: 40, h: 87, w: 1.05, mw: 91 },
] as const;
export const lookFor = (date: string) => LOOKS[(new Date(date).getUTCDay() + 6) % 7]!;

/** Small DOM builder. Text always goes in as text, never as markup. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v as EventListener);
    else if (typeof v === "boolean") el.toggleAttribute(k, v);
    else if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  }
  el.append(...kids.filter((k) => k !== null));
  return el;
}
export const outside = { target: "_blank", rel: "noopener" };
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;

export const TRUCK = { body: "M3 8a4 4 0 0 1 4-4h50a4 4 0 0 1 4 4v34H3zM61 14h15c2 0 3.5 1 4.500 2.700L88 29c.7 1.200 1 2.300 1 3.600V42H61z", glass: "M66 19h9.500l6 10H66zM9 12h46v19H9z", gold: "M12 15h4v16h-4zM27 17h4v14h-4zM43 14h4v17h-4zM7 31h50v3H7z", pink: "M17 18h4v13h-4zM32 15h5v16h-5zM48 18h4v13h-4z" };
export const truckSvg = `<svg viewBox="0 0 92 54" aria-hidden="true"><path d="${TRUCK.body}" fill="currentColor"/><path d="${TRUCK.glass}" fill="var(--glass)"/><path d="${TRUCK.gold}" fill="#ffb81c"/><path d="${TRUCK.pink}" fill="#ff9ec4"/><g fill="currentColor" stroke="var(--rim)" stroke-width="2.500"><circle cx="18" cy="43" r="8"/><circle cx="74" cy="43" r="8"/></g></svg>`;
