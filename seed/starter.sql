-- Three examples so a new owner does not start with an empty page. Both pages label the stops as examples.
INSERT OR IGNORE INTO stops (date, place, area, kind, from_min, to_min, lat, lon, sample) VALUES (date('now', '+330 minutes', '+1 days'), 'India Gate', 'New Delhi', 'Open-air bookshop', 660, 1140, 28.6129, 77.2295, 1);
INSERT OR IGNORE INTO spots (place, area, kind, from_min, to_min, lat, lon, used_at) VALUES ('India Gate', 'New Delhi', 'Open-air bookshop', 660, 1140, 28.6129, 77.2295, 3);
INSERT OR IGNORE INTO stops (date, place, area, kind, from_min, to_min, lat, lon, sample) VALUES (date('now', '+330 minutes', '+3 days'), 'Cyber Hub', 'Gurgaon', 'Open-air bookshop', 960, 1260, 28.495, 77.0895, 1);
INSERT OR IGNORE INTO spots (place, area, kind, from_min, to_min, lat, lon, used_at) VALUES ('Cyber Hub', 'Gurgaon', 'Open-air bookshop', 960, 1260, 28.495, 77.0895, 2);
INSERT OR IGNORE INTO stops (date, place, area, kind, from_min, to_min, lat, lon, sample) VALUES (date('now', '+330 minutes', '+4 days'), 'Sector 18', 'Noida', 'Open-air bookshop', 660, 1140, 28.57, 77.326, 1);
INSERT OR IGNORE INTO spots (place, area, kind, from_min, to_min, lat, lon, used_at) VALUES ('Sector 18', 'Noida', 'Open-air bookshop', 660, 1140, 28.57, 77.326, 1);
