const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function createBookingService() {
  const values = new Map();
  const window = {
    Odyssey: { root: "../", esc: (value) => String(value ?? "") },
    localStorage: {
      getItem: (key) => values.has(key) ? values.get(key) : null,
      setItem: (key, value) => values.set(key, value)
    }
  };
  const context = { window, URLSearchParams, Date, Math, Number, String, Array, Error };
  vm.createContext(context);
  const source = fs.readFileSync("js/hotel-bookings.js", "utf8").replace(/\nexport \{\};\s*$/, "");
  vm.runInContext(source, context);
  return window.Odyssey.hotelBookings;
}

const hotel = { id: "demo-hotel", name: "Demo Hotel", area: "Cebu City", price: 2500 };
const guest = { name: "Sample Guest", email: "sample@example.com", phone: "+639171234567" };

test("creates and persists a browser-local demo reservation", () => {
  const bookings = createBookingService();
  const booking = bookings.create(hotel, "2027-01-10", "2027-01-12", 2, guest);
  assert.equal(booking.estimatedTotal, 5500);
  assert.equal(bookings.list().length, 1);
  assert.equal(bookings.list()[0].hotelName, "Demo Hotel");
  assert.equal(bookings.list()[0].status, "active");
});

test("cancels a saved reservation without deleting its history", () => {
  const bookings = createBookingService();
  const booking = bookings.create(hotel, "2027-01-10", "2027-01-12", 2, guest);
  bookings.cancel(booking.id);
  assert.equal(bookings.list().length, 1);
  assert.equal(bookings.list()[0].status, "cancelled");
});

test("rejects invalid dates and incomplete guest details", () => {
  const bookings = createBookingService();
  assert.throws(() => bookings.create(hotel, "2027-01-12", "2027-01-10", 2, guest));
  assert.throws(() => bookings.create(hotel, "2027-01-10", "2027-01-12", 2, {
    name: "Sample Guest", email: "not-an-email", phone: "123"
  }));
  assert.equal(bookings.list().length, 0);
});
