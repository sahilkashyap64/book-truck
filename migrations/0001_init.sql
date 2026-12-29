-- One stop per calendar day. Times are minutes after midnight, Delhi time.
CREATE TABLE stops (
  date TEXT PRIMARY KEY,
  rest INTEGER NOT NULL DEFAULT 0,
  place TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT '',
  from_min INTEGER,
  to_min INTEGER,
  lat REAL,
  lon REAL,
  map TEXT NOT NULL DEFAULT '', -- Google Maps link pasted by the owner
  sample INTEGER NOT NULL DEFAULT 0
);

-- Places the owner has published before, offered as one-tap choices.
CREATE TABLE spots (
  id INTEGER PRIMARY KEY,
  place TEXT NOT NULL,
  area TEXT NOT NULL,
  kind TEXT NOT NULL,
  from_min INTEGER NOT NULL,
  to_min INTEGER NOT NULL,
  lat REAL,
  lon REAL,
  map TEXT NOT NULL DEFAULT '', -- Google Maps link pasted by the owner
  used_at INTEGER NOT NULL,
  UNIQUE (place, area)
);

CREATE TABLE invites (
  id INTEGER PRIMARY KEY,
  type TEXT NOT NULL,
  place TEXT NOT NULL,
  area TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  UNIQUE (phone, place)
);
