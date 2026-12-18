const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const destinations = JSON.parse(fs.readFileSync("data/destinations.json", "utf8"));
const hotels = JSON.parse(fs.readFileSync("data/hotels.json", "utf8"));

test("destination catalog contains 64 unique records", () => {
  assert.equal(destinations.length, 64);
  assert.equal(new Set(destinations.map((item) => item.id)).size, 64);
});

test("hotel catalog contains six unique properties with local photos", () => {
  assert.equal(hotels.length, 6);
  assert.equal(new Set(hotels.map((item) => item.id)).size, 6);
  for (const hotel of hotels) {
    assert.ok(fs.existsSync(`public/${hotel.photo}`), `Missing photo for ${hotel.name}`);
  }
});
