"use strict";

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../server");

function addDaysIso(offset) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

class Client {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookie = "";
  }
  async req(method, path, body) {
    const headers = {};
    if (this.cookie) headers["Cookie"] = this.cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(this.baseUrl + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
      const pair = setCookie.split(";")[0];
      if (pair.endsWith("=")) this.cookie = "";
      else this.cookie = pair;
    }
    const ct = res.headers.get("content-type") || "";
    const data = ct.includes("application/json") ? await res.json() : await res.text();
    return { status: res.status, data, headers: res.headers };
  }
}

describe("Odyssey Platform End-to-End API & Security Suite", () => {
  let server;
  let db;
  let baseUrl;

  before(async () => {
    const app = createApp({ dbPath: ":memory:" });
    server = app.server;
    db = app.db;
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server.closeAllConnections) server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it("serves public pages and blocks sensitive backend paths", async () => {
    const pages = [
      "/pages/index.html",
      "/pages/destinations.html",
      "/pages/hotels.html",
      "/pages/hotel-details.html",
      "/pages/reservations.html",
      "/pages/auth.html",
      "/pages/profile.html",
      "/pages/checkout.html",
      "/pages/confirmation.html",
      "/pages/admin.html"
    ];
    for (const p of pages) {
      const res = await fetch(baseUrl + p);
      assert.equal(res.status, 200, `Expected 200 for ${p}`);
    }
    for (const blocked of ["/server.js", "/package.json", "/lib/db.js", "/db/odyssey.sqlite"]) {
      const res = await fetch(baseUrl + blocked);
      assert.equal(res.status, 403, `Expected 403 for ${blocked}`);
    }
  });

  it("exposes seeded destinations and multi-category bookable listings with filters", async () => {
    const c = new Client(baseUrl);
    const destRes = await c.req("GET", "/api/destinations");
    assert.equal(destRes.status, 200);
    assert.equal(destRes.data.destinations.length, 64);

    const allListings = await c.req("GET", "/api/listings");
    assert.equal(allListings.status, 200);
    assert.equal(allListings.data.listings.length, 12);

    const tours = await c.req("GET", "/api/listings?kind=tour");
    assert.equal(tours.status, 200);
    assert.ok(tours.data.listings.length >= 3);
    assert.ok(tours.data.listings.every((l) => l.kind === "tour"));

    const cashAllowed = await c.req("GET", "/api/listings?cashAllowed=1");
    assert.ok(cashAllowed.data.listings.every((l) => l.supportedMethods.includes("cash")));
  });

  it("enforces authentication, registration, profile updates, and RBAC", async () => {
    const guest = new Client(baseUrl);
    const unauthRes = await guest.req("GET", "/api/reservations");
    assert.equal(unauthRes.status, 401);

    const reg = await guest.req("POST", "/api/auth/register", {
      name: "Ana Reyes",
      email: "ana.reyes@example.com",
      phone: "+63 917 111 2233",
      password: "Password123!"
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, "customer");

    const dupReg = await guest.req("POST", "/api/auth/register", {
      name: "Ana Duplicate",
      email: "ana.reyes@example.com",
      password: "Password123!"
    });
    assert.equal(dupReg.status, 409);

    const adminForbidden = await guest.req("GET", "/api/admin/analytics");
    assert.equal(adminForbidden.status, 403);

    const profUpdate = await guest.req("PUT", "/api/profile", {
      name: "Ana Reyes-Cruz",
      phone: "+63 917 111 2244",
      address: "Mandaue City, Cebu",
      emergencyContact: "Marco Cruz"
    });
    assert.equal(profUpdate.status, 200);
    assert.equal(profUpdate.data.user.name, "Ana Reyes-Cruz");
  });

  it("prevents duplicate/conflicting reservations, enforces capacity, and updates availability", async () => {
    const userA = new Client(baseUrl);
    await userA.req("POST", "/api/auth/login", { email: "traveler@odyssey.ph", password: "Traveler123!" });

    const inDate = addDaysIso(20);
    const outDate = addDaysIso(22);

    // Check initial availability on anika-island-resort (seeded with 5 units)
    const beforeAvail = await userA.req("GET", `/api/listings/anika-island-resort/availability?checkin=${inDate}&checkout=${outDate}`);
    assert.equal(beforeAvail.data.availability.availableUnits, 5);

    // Create 2-room booking
    const b1 = await userA.req("POST", "/api/reservations", {
      listingId: "anika-island-resort",
      checkinDate: inDate,
      checkoutDate: outDate,
      unitsBooked: 2,
      guests: 4,
      guestName: "Carl Mendoza",
      guestEmail: "traveler@odyssey.ph",
      guestPhone: "+63 917 555 0148"
    });
    assert.equal(b1.status, 201);
    assert.equal(b1.data.reservation.subtotal, 4600 * 2 * 2);
    assert.equal(b1.data.reservation.serviceFee, Math.round(4600 * 2 * 2 * 0.1));
    assert.equal(b1.data.reservation.taxes, Math.round(4600 * 2 * 2 * 0.05));

    // Availability should drop from 5 to 3
    const midAvail = await userA.req("GET", `/api/listings/anika-island-resort/availability?checkin=${inDate}&checkout=${outDate}`);
    assert.equal(midAvail.data.availability.availableUnits, 3);

    // Duplicate booking by same user for overlapping dates should be rejected (409)
    const dup = await userA.req("POST", "/api/reservations", {
      listingId: "anika-island-resort",
      checkinDate: addDaysIso(21),
      checkoutDate: addDaysIso(23),
      unitsBooked: 1,
      guests: 2,
      guestName: "Carl Mendoza",
      guestEmail: "traveler@odyssey.ph",
      guestPhone: "+63 917 555 0148"
    });
    assert.equal(dup.status, 409);

    // Another customer trying to book 4 rooms when only 3 remain should get 409
    const userB = new Client(baseUrl);
    await userB.req("POST", "/api/auth/login", { email: "maria.santos@odyssey.ph", password: "Traveler123!" });
    const overCap = await userB.req("POST", "/api/reservations", {
      listingId: "anika-island-resort",
      checkinDate: inDate,
      checkoutDate: outDate,
      unitsBooked: 4,
      guests: 2,
      guestName: "Maria Santos",
      guestEmail: "maria.santos@odyssey.ph",
      guestPhone: "+63 918 442 7731"
    });
    assert.equal(overCap.status, 409);

    // Cancel unpaid booking -> availability immediately returns to 5
    const cancelUnpaid = await userA.req("POST", `/api/reservations/${b1.data.reservation.id}/cancel`, {
      reason: "Changing travel dates"
    });
    assert.equal(cancelUnpaid.status, 200);
    assert.equal(cancelUnpaid.data.reservation.status, "cancelled");

    const afterAvail = await userA.req("GET", `/api/listings/anika-island-resort/availability?checkin=${inDate}&checkout=${outDate}`);
    assert.equal(afterAvail.data.availability.availableUnits, 5);
  });

  it("handles tour time slots, failed/retry payments, auto-confirmation, cancellation requests, and refunds", async () => {
    const customer = new Client(baseUrl);
    await customer.req("POST", "/api/auth/login", { email: "traveler@odyssey.ph", password: "Traveler123!" });
    const admin = new Client(baseUrl);
    await admin.req("POST", "/api/auth/login", { email: "admin@odyssey.ph", password: "Admin123!" });

    const tourDate = addDaysIso(15);
    const created = await customer.req("POST", "/api/reservations", {
      listingId: "moalboal-sardine-pescador-tour",
      checkinDate: tourDate,
      timeSlot: "09:30 AM",
      guests: 3,
      guestName: "Carl Mendoza",
      guestEmail: "traveler@odyssey.ph",
      guestPhone: "+63 917 555 0148"
    });
    assert.equal(created.status, 201);
    const resId = created.data.reservation.id;

    // 1. Simulate failed card payment
    const failPay = await customer.req("POST", `/api/reservations/${resId}/pay`, {
      method: "card",
      cardBrand: "Visa",
      cardLast4: "4242",
      simulateOutcome: "failed"
    });
    assert.equal(failPay.status, 200);
    assert.equal(failPay.data.reservation.paymentStatus, "failed");
    assert.equal(failPay.data.reservation.status, "pending");

    // 2. Retry with GCash -> paid & auto-confirmed
    const gcashPay = await customer.req("POST", `/api/reservations/${resId}/pay`, {
      method: "gcash",
      walletMobile: "+63 917 555 0148"
    });
    assert.equal(gcashPay.status, 200);
    assert.equal(gcashPay.data.reservation.paymentStatus, "paid");
    assert.equal(gcashPay.data.reservation.status, "confirmed");
    assert.ok(gcashPay.data.reservation.confirmationNumber.startsWith("CNF-"));

    // 3. Customer requests cancellation -> pending admin approval
    const reqCancel = await customer.req("POST", `/api/reservations/${resId}/cancel`, {
      reason: "Typhoon warning in southern Cebu"
    });
    assert.equal(reqCancel.status, 200);
    assert.equal(reqCancel.data.reservation.cancellationStatus, "requested");

    // 4. Admin approves cancellation -> status cancelled, payment refunded 100%, slots restored
    const approveCancel = await admin.req("POST", `/api/admin/reservations/${resId}/cancellation-decision`, {
      decision: "approve",
      notes: "Full flexible refund approved."
    });
    assert.equal(approveCancel.status, 200);
    assert.equal(approveCancel.data.reservation.status, "cancelled");
    assert.equal(approveCancel.data.reservation.paymentStatus, "refunded");
    assert.equal(approveCancel.data.reservation.refundAmount, created.data.reservation.totalAmount);

    const slotAvail = await customer.req("GET", `/api/listings/moalboal-sardine-pescador-tour/availability?checkin=${tourDate}&timeSlot=09:30%20AM`);
    assert.equal(slotAvail.data.availability.availableUnits, 18);
  });

  it("supports admin payment verification, destination/listing CRUD, customer suspension, and CSV reports", async () => {
    const admin = new Client(baseUrl);
    await admin.req("POST", "/api/auth/login", { email: "admin@odyssey.ph", password: "Admin123!" });

    // Verify seeded pending bank transfer payment TXN-901245BT
    const verifyRes = await admin.req("POST", "/api/admin/payments/TXN-901245BT/verify", {
      status: "paid",
      notes: "BPI slip verified"
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.payment.status, "paid");

    // Manual confirm seeded pending reservation OD-20261216-B202
    const confirmRes = await admin.req("POST", "/api/admin/reservations/OD-20261216-B202/confirm", {});
    assert.equal(confirmRes.status, 200);
    assert.equal(confirmRes.data.reservation.status, "confirmed");

    // Create new destination
    const newDest = await admin.req("POST", "/api/admin/destinations", {
      title: "Sumilon Sandbar Point",
      address: "Oslob, Cebu",
      region: "south",
      cats: ["b"]
    });
    assert.equal(newDest.status, 201);
    assert.equal(newDest.data.destination.id, "sumilon-sandbar-point");

    // Create new listing
    const newListing = await admin.req("POST", "/api/admin/listings", {
      kind: "tour",
      title: "Sumilon Sunset Kayak Tour",
      area: "Oslob, Cebu",
      price: 1100,
      totalUnits: 8,
      maxGuests: 6,
      timeSlots: ["04:00 PM"]
    });
    assert.equal(newListing.status, 201);
    assert.equal(newListing.data.listing.id, "sumilon-sunset-kayak-tour");

    // Analytics & CSV report
    const analytics = await admin.req("GET", "/api/admin/analytics");
    assert.equal(analytics.status, 200);
    assert.ok(analytics.data.kpis.totalRevenue > 0);

    const csv = await admin.req("GET", "/api/admin/reports?format=csv");
    assert.equal(csv.status, 200);
    assert.ok(csv.data.includes("Booking Ref,Confirmation #"));
    assert.ok(csv.data.includes("OD-20261216-A101"));
  });
});
