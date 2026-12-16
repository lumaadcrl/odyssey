"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { DatabaseSync } = require("node:sqlite");
const { hashPassword } = require("./security");

const ROOT_DIR = path.resolve(__dirname, "..");

function loadStaticDatasets() {
  const destCode = fs.readFileSync(path.join(ROOT_DIR, "js", "destination-data.js"), "utf8");
  const hotelCode = fs.readFileSync(path.join(ROOT_DIR, "js", "hotel-data.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(destCode, sandbox);
  vm.runInNewContext(hotelCode, sandbox);
  return {
    destinations: sandbox.window.DESTINATIONS || [],
    hotels: sandbox.window.HOTELS || []
  };
}

function initDatabase(dbPath) {
  const resolved = dbPath || path.join(ROOT_DIR, "db", "odyssey.sqlite");
  if (resolved !== ":memory:") {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }
  const db = new DatabaseSync(resolved);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
      address TEXT NOT NULL DEFAULT '',
      emergency_contact TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS destinations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      title TEXT NOT NULL,
      cats_json TEXT NOT NULL,
      label TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'city',
      lat REAL,
      lng REAL,
      address TEXT NOT NULL,
      hours TEXT NOT NULL DEFAULT '',
      fee TEXT NOT NULL DEFAULT '',
      short TEXT NOT NULL DEFAULT '',
      story TEXT NOT NULL DEFAULT '',
      activities_json TEXT NOT NULL DEFAULT '[]',
      facilities_json TEXT NOT NULL DEFAULT '[]',
      how TEXT NOT NULL DEFAULT '',
      tips_json TEXT NOT NULL DEFAULT '[]',
      im_json TEXT,
      wp TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS listings (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('accommodation', 'tour', 'activity')),
      title TEXT NOT NULL,
      area TEXT NOT NULL,
      destination_id TEXT DEFAULT '',
      lat REAL,
      lng REAL,
      price INTEGER NOT NULL,
      pricing_unit TEXT NOT NULL DEFAULT 'night' CHECK (pricing_unit IN ('night', 'person', 'group')),
      rating REAL NOT NULL DEFAULT 4.5,
      review_count INTEGER NOT NULL DEFAULT 24,
      type_label TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      amenities_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL,
      photo TEXT NOT NULL,
      photo_alt TEXT NOT NULL DEFAULT '',
      photo_credit TEXT NOT NULL DEFAULT 'Odyssey Archive',
      photo_date TEXT NOT NULL DEFAULT '2026',
      photo_source TEXT NOT NULL DEFAULT '',
      photo_license TEXT NOT NULL DEFAULT 'CC BY-SA 4.0',
      photo_license_url TEXT NOT NULL DEFAULT '',
      property_source TEXT NOT NULL DEFAULT '',
      property_source_label TEXT NOT NULL DEFAULT '',
      total_units INTEGER NOT NULL DEFAULT 6,
      max_guests INTEGER NOT NULL DEFAULT 6,
      time_slots_json TEXT NOT NULL DEFAULT '[]',
      auto_confirm INTEGER NOT NULL DEFAULT 1,
      cancellation_policy TEXT NOT NULL DEFAULT 'flexible' CHECK (cancellation_policy IN ('flexible', 'moderate', 'strict')),
      cancellation_hours INTEGER NOT NULL DEFAULT 48,
      refund_percent INTEGER NOT NULL DEFAULT 100,
      supported_methods_json TEXT NOT NULL DEFAULT '["gcash","maya","card","bank_transfer","cash"]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      confirmation_number TEXT NOT NULL DEFAULT '',
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      listing_id TEXT NOT NULL REFERENCES listings(id),
      listing_title TEXT NOT NULL,
      listing_kind TEXT NOT NULL,
      listing_area TEXT NOT NULL,
      destination_id TEXT NOT NULL DEFAULT '',
      checkin_date TEXT NOT NULL,
      checkout_date TEXT NOT NULL,
      time_slot TEXT NOT NULL DEFAULT '',
      units_booked INTEGER NOT NULL DEFAULT 1,
      guests INTEGER NOT NULL DEFAULT 1,
      guest_name TEXT NOT NULL,
      guest_email TEXT NOT NULL,
      guest_phone TEXT NOT NULL,
      special_requests TEXT NOT NULL DEFAULT '',
      unit_price INTEGER NOT NULL,
      nights_or_qty INTEGER NOT NULL DEFAULT 1,
      subtotal INTEGER NOT NULL,
      service_fee INTEGER NOT NULL,
      taxes INTEGER NOT NULL DEFAULT 0,
      total_amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed', 'rejected')),
      approval_required INTEGER NOT NULL DEFAULT 0,
      cancellation_status TEXT NOT NULL DEFAULT 'none' CHECK (cancellation_status IN ('none', 'requested', 'approved', 'rejected')),
      cancellation_reason TEXT NOT NULL DEFAULT '',
      cancellation_requested_at TEXT NOT NULL DEFAULT '',
      cancelled_at TEXT NOT NULL DEFAULT '',
      refund_amount INTEGER NOT NULL DEFAULT 0,
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      reservation_id TEXT NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      method TEXT NOT NULL CHECK (method IN ('gcash', 'maya', 'card', 'bank_transfer', 'cash')),
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'PHP',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
      gateway_reference TEXT NOT NULL DEFAULT '',
      masked_account TEXT NOT NULL DEFAULT '',
      receipt_number TEXT NOT NULL DEFAULT '',
      verified_by INTEGER REFERENCES users(id),
      verified_at TEXT NOT NULL DEFAULT '',
      refunded_amount INTEGER NOT NULL DEFAULT 0,
      refunded_at TEXT NOT NULL DEFAULT '',
      failure_reason TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reservation_id TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning')),
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cancellation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reservation_id TEXT NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action TEXT NOT NULL CHECK (action IN ('requested', 'approved', 'rejected', 'auto_cancelled')),
      reason TEXT NOT NULL DEFAULT '',
      refund_amount INTEGER NOT NULL DEFAULT 0,
      actor_id INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_reservations_listing_dates ON reservations(listing_id, status, checkin_date, checkout_date);
    CREATE INDEX IF NOT EXISTS idx_payments_reservation ON payments(reservation_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at);
  `);

  seedIfEmpty(db);
  return db;
}

function addDaysIso(offsetDays) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function seedIfEmpty(db) {
  const userCount = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
  if (userCount > 0) return;

  const now = new Date().toISOString();
  const { destinations, hotels } = loadStaticDatasets();

  db.exec("BEGIN");
  try {
    // 1. Users
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, phone, password_hash, role, status, address, emergency_contact, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)
    `);
    const adminInfo = insertUser.run(
      "Odyssey Admin",
      "admin@odyssey.ph",
      "+63 32 412 8890",
      hashPassword("Admin123!"),
      "admin",
      "Lahug, Cebu City, Philippines",
      "Odyssey Operations Desk",
      now,
      now
    );
    const travelerInfo = insertUser.run(
      "Carl Mendoza",
      "traveler@odyssey.ph",
      "+63 917 555 0148",
      hashPassword("Traveler123!"),
      "customer",
      "Banilad, Cebu City, Philippines",
      "Elena Mendoza (+63 917 555 0199)",
      now,
      now
    );
    const mariaInfo = insertUser.run(
      "Maria Santos",
      "maria.santos@odyssey.ph",
      "+63 918 442 7731",
      hashPassword("Traveler123!"),
      "customer",
      "Makati, Metro Manila, Philippines",
      "Jose Santos (+63 918 442 7700)",
      now,
      now
    );

    const adminId = Number(adminInfo.lastInsertRowid);
    const travelerId = Number(travelerInfo.lastInsertRowid);
    const mariaId = Number(mariaInfo.lastInsertRowid);

    // 2. Destinations (all 64 Cebu attractions)
    const insertDest = db.prepare(`
      INSERT INTO destinations (
        id, name, title, cats_json, label, region, lat, lng, address,
        hours, fee, short, story, activities_json, facilities_json, how,
        tips_json, im_json, wp, note, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);
    for (const d of destinations) {
      insertDest.run(
        d.id,
        d.name,
        d.title,
        JSON.stringify(d.cats || []),
        d.label || "",
        d.region || "city",
        d.lat ?? null,
        d.lng ?? null,
        d.address || "",
        d.hours || "",
        d.fee || "",
        d.short || "",
        d.story || "",
        JSON.stringify(d.activities || []),
        JSON.stringify(d.facilities || []),
        d.how || "",
        JSON.stringify(d.tips || []),
        d.im ? JSON.stringify(d.im) : null,
        d.wp || "",
        d.note || "",
        now,
        now
      );
    }

    // 3. Bookable Listings (6 hotels + 6 Cebu tours/activities)
    const insertListing = db.prepare(`
      INSERT INTO listings (
        id, kind, title, area, destination_id, lat, lng, price, pricing_unit,
        rating, review_count, type_label, tags_json, amenities_json, description,
        photo, photo_alt, photo_credit, photo_date, photo_source, photo_license,
        photo_license_url, property_source, property_source_label,
        total_units, max_guests, time_slots_json, auto_confirm,
        cancellation_policy, cancellation_hours, refund_percent,
        supported_methods_json, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    const hotelDestinationHints = {
      "cebu-northwinds": "taoist-temple",
      "radisson-blu-cebu": "fort-san-pedro",
      "waterfront-cebu-city": "sirao-garden",
      "shangri-la-mactan": "kadaugan-sa-mactan",
      "badian-island-wellness": "kawasan-falls",
      "anika-island-resort": "bantayan-island"
    };
    const hotelConfigs = {
      "shangri-la-mactan": { units: 8, maxGuests: 6, autoConfirm: 1, policy: "flexible", hours: 48, refund: 100, methods: ["gcash", "maya", "card", "bank_transfer"] },
      "badian-island-wellness": { units: 4, maxGuests: 4, autoConfirm: 0, policy: "moderate", hours: 48, refund: 50, methods: ["gcash", "maya", "card", "bank_transfer"] },
      "cebu-northwinds": { units: 10, maxGuests: 4, autoConfirm: 1, policy: "flexible", hours: 24, refund: 100, methods: ["gcash", "maya", "card", "bank_transfer", "cash"] },
      "anika-island-resort": { units: 5, maxGuests: 5, autoConfirm: 1, policy: "flexible", hours: 48, refund: 100, methods: ["gcash", "maya", "card", "bank_transfer", "cash"] }
    };

    for (const h of hotels) {
      const cfg = hotelConfigs[h.id] || {
        units: 6,
        maxGuests: 5,
        autoConfirm: 1,
        policy: "flexible",
        hours: 48,
        refund: 100,
        methods: ["gcash", "maya", "card", "bank_transfer", "cash"]
      };
      insertListing.run(
        h.id,
        "accommodation",
        h.name,
        h.area,
        hotelDestinationHints[h.id] || "",
        h.lat,
        h.lng,
        h.price,
        "night",
        h.rating,
        38 + (h.name.length % 40),
        h.type,
        JSON.stringify(h.tags || []),
        JSON.stringify(h.amenities || []),
        h.description,
        h.photo,
        h.photoAlt || h.name,
        h.photoCredit || "Odyssey Archive",
        h.photoDate || "2026",
        h.photoSource || "",
        h.photoLicense || "CC BY-SA 4.0",
        h.photoLicenseUrl || "",
        h.propertySource || "",
        h.propertySourceLabel || "",
        cfg.units,
        cfg.maxGuests,
        "[]",
        cfg.autoConfirm,
        cfg.policy,
        cfg.hours,
        cfg.refund,
        JSON.stringify(cfg.methods),
        now,
        now
      );
    }

    const toursAndActivities = [
      {
        id: "kawasan-canyoneering-adventure",
        kind: "activity",
        title: "Kawasan Falls Canyoneering & Lagoon Swim",
        area: "Matutinao, Badian, Cebu",
        destination_id: "kawasan-falls",
        lat: 9.8165,
        lng: 123.375,
        price: 1850,
        pricing_unit: "person",
        rating: 4.9,
        review_count: 142,
        type_label: "Guided Adventure",
        tags: ["adventure", "nature", "waterfalls"],
        amenities: ["Licensed local canyoneering guide", "Helmet, life vest & aqua shoes", "Matutinao canyon entry fee", "Post-trek hot meal by the river"],
        description: "Traverse emerald limestone gorges, cliff jumps, and natural slides leading straight into Kawasan Falls' turquoise lagoons.",
        photo: "assets/images/dest-kawasan.jpg",
        photo_alt: "Turquoise pools at Kawasan Falls in Badian",
        units: 16,
        max_guests: 10,
        slots: ["07:00 AM", "09:30 AM", "01:00 PM"],
        auto_confirm: 1,
        policy: "flexible",
        hours: 24,
        refund: 100,
        methods: ["gcash", "maya", "card", "bank_transfer", "cash"]
      },
      {
        id: "moalboal-sardine-pescador-tour",
        kind: "tour",
        title: "Moalboal Sardine Run & Pescador Reef Tour",
        area: "Panagsama Beach, Moalboal, Cebu",
        destination_id: "moalboal",
        lat: 9.9358,
        lng: 123.3735,
        price: 1450,
        pricing_unit: "person",
        rating: 4.8,
        review_count: 96,
        type_label: "Marine Tour",
        tags: ["beach", "nature", "family"],
        amenities: ["Outrigger boat & licensed captain", "Snorkel mask, fins & life vest", "Sea turtle point stop", "Marine sanctuary fees included"],
        description: "Snorkel amid millions of shimmering sardines off Panagsama and cruise out to Pescador Island's vibrant coral wall.",
        photo: "assets/images/moalboal-sardines.jpg",
        photo_alt: "Snorkeler observing the sardine run in Moalboal",
        units: 18,
        max_guests: 12,
        slots: ["06:30 AM", "09:30 AM", "01:30 PM"],
        auto_confirm: 1,
        policy: "flexible",
        hours: 24,
        refund: 100,
        methods: ["gcash", "maya", "card", "cash"]
      },
      {
        id: "oslob-tumalog-coastal-expedition",
        kind: "tour",
        title: "Oslob Coastal Heritage & Tumalog Falls Tour",
        area: "Oslob & Sumilon Coast, South Cebu",
        destination_id: "oslob-whale-shark-watching",
        lat: 9.4643,
        lng: 123.3846,
        price: 2600,
        pricing_unit: "person",
        rating: 4.6,
        review_count: 84,
        type_label: "Full-Day Eco Tour",
        tags: ["beach", "nature", "adventure"],
        amenities: ["Licensed eco-guide & briefing", "Tumalog Falls motorbike shuttle", "Cuartel Heritage ruins stop", "Private roundtrip coastal transfers"],
        description: "Explore southern Cebu's coastal sanctuary, cool mist at Tumalog Falls, and Spanish-era Cuartel heritage walls with an accredited guide.",
        photo: "assets/images/hero-whale.jpg",
        photo_alt: "Diver swimming in southern Cebu coastal waters",
        units: 12,
        max_guests: 8,
        slots: ["05:30 AM", "07:00 AM"],
        auto_confirm: 0,
        policy: "moderate",
        hours: 48,
        refund: 50,
        methods: ["gcash", "maya", "card", "bank_transfer"]
      },
      {
        id: "cebu-city-heritage-walk",
        kind: "tour",
        title: "Old Cebu Heritage & Parian Walking Tour",
        area: "Fort San Pedro & Parian, Cebu City",
        destination_id: "fort-san-pedro",
        lat: 10.2928,
        lng: 123.906,
        price: 950,
        pricing_unit: "person",
        rating: 4.7,
        review_count: 61,
        type_label: "Cultural Guided Walk",
        tags: ["city", "heritage", "family"],
        amenities: ["Accredited heritage storyteller", "Fort San Pedro & Yap-Sandiego tickets", "Magellan's Cross & Basilica stop", "Complimentary Cebuano snack tasting"],
        description: "Step through 500 years of Cebu history from Spanish bastion walls to ancestral coral-stone mansions in historic Parian.",
        photo: "assets/images/dest-fort.jpg",
        photo_alt: "Fort San Pedro stone ramparts in Cebu City",
        units: 15,
        max_guests: 10,
        slots: ["08:30 AM", "02:30 PM"],
        auto_confirm: 1,
        policy: "flexible",
        hours: 24,
        refund: 100,
        methods: ["gcash", "maya", "card", "cash"]
      },
      {
        id: "sirao-busay-highlands-sunset",
        kind: "activity",
        title: "Sirao Flower Gardens & Busay Sunset Circuit",
        area: "Sirao & Busay Uplands, Cebu City",
        destination_id: "sirao-garden",
        lat: 10.386,
        lng: 123.866,
        price: 1200,
        pricing_unit: "person",
        rating: 4.5,
        review_count: 53,
        type_label: "Scenic Half-Day Trip",
        tags: ["nature", "family", "city"],
        amenities: ["Sirao Garden & Temple of Leah admission", "Tops Lookout sunset viewing deck", "Air-conditioned upland shuttle", "Local coffee break"],
        description: "Breathe cool mountain air across Sirao's vibrant flower terraces before watching Cebu City light up from Tops Lookout.",
        photo: "assets/images/dest-sirao.jpg",
        photo_alt: "Colorful flowers and hillside views at Sirao Garden",
        units: 14,
        max_guests: 8,
        slots: ["01:00 PM", "03:00 PM"],
        auto_confirm: 1,
        policy: "flexible",
        hours: 24,
        refund: 100,
        methods: ["gcash", "maya", "card", "bank_transfer", "cash"]
      },
      {
        id: "bantayan-island-lagoon-hop",
        kind: "activity",
        title: "Bantayan Virgin Island & Lagoon Snorkel",
        area: "Santa Fe, Bantayan Island, Cebu",
        destination_id: "bantayan-island",
        lat: 11.1735,
        lng: 123.726,
        price: 1600,
        pricing_unit: "person",
        rating: 4.8,
        review_count: 47,
        type_label: "Island Hopping",
        tags: ["beach", "family", "nature"],
        amenities: ["Private/shared island pumpboat", "Virgin Island sandbar entrance", "Snorkel gear & fresh coconut", "Beachside grilled lunch"],
        description: "Sail across Bantayan's crystal shallows to Virgin Island's sandbar, reef gardens, and quiet mangrove lagoons.",
        photo: "assets/images/bantayan-island.jpg",
        photo_alt: "Clear turquoise waters off Bantayan Island",
        units: 12,
        max_guests: 10,
        slots: ["08:00 AM", "10:30 AM"],
        auto_confirm: 1,
        policy: "moderate",
        hours: 48,
        refund: 50,
        methods: ["gcash", "maya", "card", "cash"]
      }
    ];

    for (const t of toursAndActivities) {
      insertListing.run(
        t.id,
        t.kind,
        t.title,
        t.area,
        t.destination_id,
        t.lat,
        t.lng,
        t.price,
        t.pricing_unit,
        t.rating,
        t.review_count,
        t.type_label,
        JSON.stringify(t.tags),
        JSON.stringify(t.amenities),
        t.description,
        t.photo,
        t.photo_alt,
        "Odyssey Curated Partners",
        "2026",
        "",
        "Odyssey Verified Partner",
        "",
        "",
        "Odyssey Local Operator",
        t.units,
        t.max_guests,
        JSON.stringify(t.slots),
        t.auto_confirm,
        t.policy,
        t.hours,
        t.refund,
        JSON.stringify(t.methods),
        now,
        now
      );
    }

    // 4. Seed realistic sample reservations + payments + notifications
    const insertRes = db.prepare(`
      INSERT INTO reservations (
        id, confirmation_number, user_id, listing_id, listing_title, listing_kind, listing_area,
        destination_id, checkin_date, checkout_date, time_slot, units_booked, guests,
        guest_name, guest_email, guest_phone, special_requests,
        unit_price, nights_or_qty, subtotal, service_fee, taxes, total_amount,
        status, approval_required, cancellation_status, cancellation_reason,
        cancellation_requested_at, cancelled_at, refund_amount, admin_notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPay = db.prepare(`
      INSERT INTO payments (
        id, reservation_id, user_id, method, amount, currency, status,
        gateway_reference, masked_account, receipt_number, verified_by, verified_at,
        refunded_amount, refunded_at, failure_reason, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'PHP', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertNotif = db.prepare(`
      INSERT INTO notifications (user_id, reservation_id, title, message, type, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?)
    `);

    // Booking 1: Confirmed & Paid upcoming stay for Carl
    const r1In = addDaysIso(10);
    const r1Out = addDaysIso(12);
    insertRes.run(
      "OD-20261216-A101", "CNF-849201AB", travelerId, "shangri-la-mactan",
      "Shangri-La Mactan, Cebu", "accommodation", "Punta Engaño, Lapu-Lapu City",
      "kadaugan-sa-mactan", r1In, r1Out, "", 1, 2,
      "Carl Mendoza", "traveler@odyssey.ph", "+63 917 555 0148", "High floor ocean-wing room if available.",
      12500, 2, 25000, 2500, 1250, 28750,
      "confirmed", 0, "none", "", "", "", 0, "Auto-confirmed upon GCash verification.", now, now
    );
    insertPay.run(
      "TXN-901244GC", "OD-20261216-A101", travelerId, "gcash", 28750, "paid",
      "GCW-77412098", "GCash •••• 0148", "RCP-2026-00101", adminId, now,
      0, "", "", "Instant GCash checkout", now, now
    );
    insertNotif.run(
      travelerId, "OD-20261216-A101", "Reservation Confirmed",
      "Your stay at Shangri-La Mactan, Cebu (Ref OD-20261216-A101) is confirmed. Confirmation #CNF-849201AB.",
      "success", now
    );

    // Booking 2: Pending manual approval & Bank Transfer verification for Maria
    const r2In = addDaysIso(6);
    const r2Out = addDaysIso(8);
    insertRes.run(
      "OD-20261216-B202", "", mariaId, "badian-island-wellness",
      "Badian Island Wellness Resort", "accommodation", "Badian",
      "kawasan-falls", r2In, r2Out, "", 1, 2,
      "Maria Santos", "maria.santos@odyssey.ph", "+63 918 442 7731", "Airport transfer inquiry.",
      8500, 2, 17000, 1700, 850, 19550,
      "pending", 1, "none", "", "", "", 0, "Awaiting bank transfer verification and resort approval.", now, now
    );
    insertPay.run(
      "TXN-901245BT", "OD-20261216-B202", mariaId, "bank_transfer", 19550, "pending",
      "BPI-88291044", "BPI •••• 7731", "RCP-2026-00102", null, "",
      0, "", "", "Customer submitted BPI transfer slip reference", now, now
    );

    // Booking 3: Completed past activity for Carl
    const r3In = addDaysIso(-14);
    insertRes.run(
      "OD-20261202-C303", "CNF-551902CD", travelerId, "kawasan-canyoneering-adventure",
      "Kawasan Falls Canyoneering & Lagoon Swim", "activity", "Matutinao, Badian, Cebu",
      "kawasan-falls", r3In, r3In, "07:00 AM", 2, 2,
      "Carl Mendoza", "traveler@odyssey.ph", "+63 917 555 0148", "Medium life vests.",
      1850, 2, 3700, 370, 185, 4255,
      "completed", 0, "none", "", "", "", 0, "Completed morning canyoneering slot.", now, now
    );
    insertPay.run(
      "TXN-881019MY", "OD-20261202-C303", travelerId, "maya", 4255, "paid",
      "MYA-33091842", "Maya •••• 0148", "RCP-2026-00089", adminId, now,
      0, "", "", "Paid via Maya", now, now
    );

    // Booking 4: Cancelled & Refunded booking for Carl
    const r4In = addDaysIso(-5);
    const r4Out = addDaysIso(-4);
    insertRes.run(
      "OD-20261211-D404", "CNF-440182EF", travelerId, "cebu-northwinds",
      "Cebu Northwinds Hotel", "accommodation", "Lahug, Cebu City",
      "taoist-temple", r4In, r4Out, "", 1, 2,
      "Carl Mendoza", "traveler@odyssey.ph", "+63 917 555 0148", "",
      2200, 1, 2200, 220, 110, 2530,
      "cancelled", 0, "approved", "Flight schedule changed due to weather.",
      now, now, 2530, "Full 100% flexible refund approved.", now, now
    );
    insertPay.run(
      "TXN-892100CD", "OD-20261211-D404", travelerId, "card", 2530, "refunded",
      "CRD-66421900", "Visa •••• 4242", "RCP-2026-00095", adminId, now,
      2530, now, "", "Refunded 100% under Flexible policy", now, now
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

module.exports = {
  initDatabase
};
