---
name: Booktruck
description: The week as seven clothbound books on a shelf
colors:
  cobalt: "#2740d6"
  navy: "#101b6b"
  lime: "#d9f25f"
  pink: "#ff9ec4"
  red: "#e0361f"
  gold: "#ffb81c"
  teal: "#0b7a6d"
  sky: "#a8dcff"
  white: "#fbfbff"
  sheet: "#eaf0ff"
typography:
  display: { fontFamily: "Rozha One", fontSize: "clamp(44px, 5.6vw, 86px)", fontWeight: 400, lineHeight: 1 }
  time: { fontFamily: "Khand", fontSize: "40px", fontWeight: 700, lineHeight: 1 }
  body: { fontFamily: "Anek Latin", fontSize: "18px", fontWeight: 400, lineHeight: 1.5 }
rounded: { book: "5px", control: "6px", cover: "10px" }
components:
  button-primary: { backgroundColor: "{colors.navy}", textColor: "#ffffff", rounded: "{rounded.control}", padding: "6px 22px" }
  button-light: { backgroundColor: "{colors.white}", textColor: "{colors.navy}", rounded: "{rounded.control}", padding: "6px 22px" }
---

# Design System: Booktruck

## Overview

**Creative North Star: "The Seven-Book Shelf"**

Each day is a clothbound book. Its spine carries the day and the place; pulling it out opens the cover with hours and directions. The truck is a small drawing that parks under the open book.

## Colors

Flat, saturated bookcloth. Cobalt is the public page, navy the shelf and primary buttons, lime the wordmark and countdown. Sky, red, gold, teal, pink, white and lime are Monday to Sunday. The update page and share window sit on a pale blue sheet.

**The Same Day, Same Cloth Rule.** A weekday keeps its colour on the shelf, the update page and the poster. Values live in `site/looks.ts`.

## Typography

Rozha One for headings and place names. Khand 700 for days, hours and the countdown. Anek Latin for everything people read or fill in. Baloo 2 appears only on spines, where each day has its own lettering.

## Layout

Books stand upright above 700px and lie in a stack below it. The open book grows; the rest stay reachable. Long place names shrink, then wrap to two lines.

## Elevation & Depth

Flat. The only shading is a soft inner curve along each spine.

## Motion

Books slide open and the truck drives to them. Until someone taps a book, the closed ones lift in turn with a foil glint, three times at most. None of this plays for people who ask for reduced motion.

## Shapes

Book corners 5px, controls 6px, open covers 10px on the outer corner. Fields are filled with a navy rule beneath.

## Components

Buttons are navy or white, at least 50px tall. Choices are filled chips that turn navy when chosen. The story poster is 1080 by 1920, with its text clear of the top and bottom bars; the shared poster is the same drawing cropped to 1080 by 1520.

## Do's and Don'ts

- Do label sample stops on the page.
- Do say plainly when a day has no stop or has not been announced.
- Don't use emoji, small caps labels above headings, or hard offset shadows.
- Don't give a day a different colour in one place only.
