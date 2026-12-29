import { describe, expect, it } from "vite-plus/test";
import { at, chatMessage, clock, dayKey, directions, label, mapLink, shelfDates, status, type Stop } from "../src/week.ts";

const stop = (date: string, from = 660, to = 1140, extra: Partial<Stop> = {}): Stop =>
  ({ date, rest: false, place: "India Gate", area: "New Delhi", kind: "", from, to, lat: null, lon: null, map: "", sample: false, ...extra });
const rest = (date: string) => stop(date, 0, 0, { rest: true, from: null, to: null });
// 2026-12-28 is a Monday.
const week = [rest("2026-12-28"), stop("2026-12-29"), stop("2026-12-30", 960, 1200)];

describe("Delhi time", () => {
  it("rolls the date at midnight in Delhi, not UTC", () => {
    expect(dayKey(Date.parse("2026-12-28T18:29:59Z"))).toBe("2026-12-28");
    expect(dayKey(Date.parse("2026-12-28T18:30:00Z"))).toBe("2026-12-29");
  });
  it("writes times the way people say them", () => {
    expect([0, 660, 720, 990, 1260].map(clock)).toEqual(["12am", "11am", "12pm", "4:30pm", "9pm"]);
  });
});

describe("status", () => {
  it("opens and closes on the minute", () => {
    expect(status(week, at("2026-12-29", 660) - 1)).toMatchObject({ kind: "next", stop: { date: "2026-12-29" } });
    expect(status(week, at("2026-12-29", 660))).toMatchObject({ kind: "open", until: at("2026-12-29", 1140) });
    expect(status(week, at("2026-12-29", 1140))).toMatchObject({ kind: "next", stop: { date: "2026-12-30" } });
  });
  it("skips rest days and handles an empty week", () => {
    expect(status(week, at("2026-12-28", 600))).toMatchObject({ kind: "next", stop: { date: "2026-12-29" } });
    expect(status([], 0)).toEqual({ kind: "none" });
  });
});

describe("shelf", () => {
  it("runs Monday to Sunday", () => {
    const d = shelfDates(week, at("2026-12-30", 700));
    expect([d[0], d[6]]).toEqual(["2026-12-28", "2027-01-03"]);
  });
  it("moves to next week only when this week is over and next week is announced", () => {
    const late = at("2026-12-30", 1300);
    expect(shelfDates(week, late)[0]).toBe("2026-12-28");
    expect(shelfDates([...week, stop("2027-01-05")], late)[0]).toBe("2027-01-04");
  });
  it("labels each kind of day", () => {
    const now = at("2026-12-29", 700), l = (d: string) => label(d, week.find((s) => s.date === d), week, now);
    expect(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"].map(l)).toEqual(["No stop", "Open now", "Coming up", "Not announced yet"]);
    expect(label("2026-12-29", week[1], week, at("2026-12-29", 1200))).toBe("Closed for today");
  });
});

describe("directions", () => {
  it("accepts the links Google Maps gives out, with or without text around them", () => {
    expect(mapLink("India Gate\nhttps://maps.app.goo.gl/AbC123?g_st=iw")).toBe("https://maps.app.goo.gl/AbC123?g_st=iw");
    for (const l of ["https://www.google.com/maps/place/India+Gate/@28.61,77.22,17z", "https://maps.google.com/?q=28.6,77.2", "https://goo.gl/maps/xyz", "https://www.google.co.in/maps?q=India+Gate"]) expect(mapLink(l)).toBe(l);
    expect(mapLink("maps.app.goo.gl/AbC123")).toBe("https://maps.app.goo.gl/AbC123");
  });
  it("refuses everything else", () => {
    for (const l of ["", "India Gate", "https://example.com/maps/x", "https://maps.app.goo.gl.example.com/x", "https://www.google.com/url?q=https://example.com", "https://google.com@example.com/maps/x", "javascript:alert(1)//maps.app.goo.gl"]) expect(mapLink(l)).toBeNull();
  });
  it("prefers the pasted link, then the pin, then the name", () => {
    const pin = { lat: 28.6, lon: 77.2 }, map = "https://maps.app.goo.gl/AbC123";
    expect(directions(stop("2026-12-29", 660, 1140, { ...pin, map }))).toBe(map);
    expect(directions(stop("2026-12-29", 660, 1140, pin))).toContain("28.6%2C77.2");
    expect(directions(stop("2026-12-29"))).toContain("India%20Gate");
  });
});

it("writes a message that reads well in a chat", () => {
  const now = at("2026-12-29", 600), site = "https://booktruck.test";
  expect(chatMessage(stop("2026-12-29", 660, 1140, { map: "https://maps.app.goo.gl/AbC123" }), now, site))
    .toBe("*Booktruck at India Gate*\nNew Delhi\nToday, 29 Dec, 11am to 7pm\n\nDirections: https://maps.app.goo.gl/AbC123\nThe full week: https://booktruck.test/");
  expect(chatMessage(stop("2026-12-29", 660, 1140, { sample: true }), now, site)).toContain("*Example: Booktruck at India Gate*");
  expect(chatMessage(rest("2026-12-28"), now, site)).toContain("No Booktruck stop on Monday, 28 Dec");
});
