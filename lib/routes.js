"use strict";

const {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashToken,
  parseCookies,
  buildSessionCookie,
  makeShortRef,
  isValidEmail,
  isValidPhone,
  isIsoDate,
  slugify
} = require("./security");

const {
  formatDestination,
  formatListing,
  formatPayment,
  getListingAvailability,
  createNotification,
  enrichReservation,
  createReservation,
  processPayment,
  requestCustomerCancellation,
  adminDecideCancellation
} = require("./booking-service");

function safeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    status: row.status,
    address: row.address,
    emergencyContact: row.emergency_contact,
    createdAt: row.created_at
  };
}

function sendJson(res, statusCode, data, extraHeaders) {
  const body = JSON.stringify(data);
  const headers = Object.assign(
    {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    },
    extraHeaders || {}
  );
  res.writeHead(statusCode, headers);
  res.end(body);
}

function sendCsv(res, filename, csvText) {
  res.writeHead(200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store"
  });
  res.end(csvText);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        reject(Object.assign(new Error("Request payload too large."), { statusCode: 413 }));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error("Invalid JSON request body."), { statusCode: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function distanceKm(aLat, aLng, bLat, bLng) {
  if (![aLat, aLng, bLat, bLng].every(Number.isFinite)) return null;
  const r = (x) => (x * Math.PI) / 180;
  const h =
    Math.pow(Math.sin(r(bLat - aLat) / 2), 2) +
    Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.pow(Math.sin(r(bLng - aLng) / 2), 2);
  return 12742 * Math.asin(Math.sqrt(h));
}

function getAuthenticatedUser(db, req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const tokenHash = hashToken(token);
  const nowIso = new Date().toISOString();
  const row = db.prepare(`
    SELECT u.*
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(tokenHash, nowIso);
  if (!row || row.status !== "active") return null;
  return row;
}

function createSession(db, userId) {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, userId, expiresAt, now.toISOString());
  return token;
}

function requireAuth(db, req) {
  const user = getAuthenticatedUser(db, req);
  if (!user) {
    throw Object.assign(new Error("Authentication required. Please log in to continue."), { statusCode: 401 });
  }
  return user;
}

function requireAdmin(db, req) {
  const user = requireAuth(db, req);
  if (user.role !== "admin") {
    throw Object.assign(new Error("Administrator access required."), { statusCode: 403 });
  }
  return user;
}

function escapeCsvCell(value) {
  const str = String(value == null ? "" : value);
  if (/[",\r\n]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

async function handleApi(db, req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method.toUpperCase();
  const params = urlObj.searchParams;

  try {
    // Health
    if (method === "GET" && pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, timestamp: new Date().toISOString() });
    }

    // ---- AUTH & PROFILE ----
    if (method === "POST" && pathname === "/api/auth/register") {
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const phone = String(body.phone || "").trim();
      const password = String(body.password || "");
      const address = String(body.address || "").trim().slice(0, 200);

      if (!name || name.length < 2 || name.length > 100) {
        return sendJson(res, 400, { error: "Enter your full name (2–100 characters)." });
      }
      if (!isValidEmail(email)) {
        return sendJson(res, 400, { error: "Enter a valid email address." });
      }
      if (phone && !isValidPhone(phone)) {
        return sendJson(res, 400, { error: "Enter a valid phone number." });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: "Password must be at least 6 characters long." });
      }

      const existing = db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(email);
      if (existing) {
        return sendJson(res, 409, { error: "An account with this email already exists." });
      }

      const now = new Date().toISOString();
      const result = db.prepare(`
        INSERT INTO users (name, email, phone, password_hash, role, status, address, emergency_contact, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'customer', 'active', ?, '', ?, ?)
      `).run(name, email, phone, hashPassword(password), address, now, now);

      const userId = Number(result.lastInsertRowid);
      createNotification(db, userId, "", "Welcome to Odyssey", "Your traveler account is ready. Explore Cebu stays, tours, and activities!", "success");
      const token = createSession(db, userId);
      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
      return sendJson(
        res,
        201,
        { user: safeUser(user) },
        { "Set-Cookie": buildSessionCookie(token, SESSION_TTL_MS / 1000) }
      );
    }

    if (method === "POST" && pathname === "/api/auth/login") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!email || !password) {
        return sendJson(res, 400, { error: "Email and password are required." });
      }

      const user = db.prepare("SELECT * FROM users WHERE lower(email) = ?").get(email);
      if (!user || !verifyPassword(password, user.password_hash)) {
        return sendJson(res, 401, { error: "Invalid email or password." });
      }
      if (user.status !== "active") {
        return sendJson(res, 403, { error: "This account has been suspended. Contact support." });
      }

      const token = createSession(db, user.id);
      return sendJson(
        res,
        200,
        { user: safeUser(user) },
        { "Set-Cookie": buildSessionCookie(token, SESSION_TTL_MS / 1000) }
      );
    }

    if (method === "POST" && pathname === "/api/auth/logout") {
      const cookies = parseCookies(req.headers.cookie);
      const token = cookies[SESSION_COOKIE];
      if (token) {
        db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
      }
      return sendJson(res, 200, { ok: true }, { "Set-Cookie": buildSessionCookie("", 0) });
    }

    if (method === "GET" && pathname === "/api/auth/me") {
      const user = getAuthenticatedUser(db, req);
      if (!user) {
        return sendJson(res, 200, { user: null, unreadNotifications: 0 });
      }
      const unread = db.prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0").get(user.id).count;
      return sendJson(res, 200, { user: safeUser(user), unreadNotifications: unread });
    }

    if (method === "PUT" && pathname === "/api/profile") {
      const user = requireAuth(db, req);
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const phone = String(body.phone || "").trim();
      const address = String(body.address || "").trim().slice(0, 200);
      const emergencyContact = String(body.emergencyContact || "").trim().slice(0, 150);

      if (!name || name.length < 2 || name.length > 100) {
        return sendJson(res, 400, { error: "Enter a valid full name." });
      }
      if (phone && !isValidPhone(phone)) {
        return sendJson(res, 400, { error: "Enter a valid phone number." });
      }
      const now = new Date().toISOString();
      db.prepare(`
        UPDATE users SET name = ?, phone = ?, address = ?, emergency_contact = ?, updated_at = ?
        WHERE id = ?
      `).run(name, phone, address, emergencyContact, now, user.id);
      const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id);
      return sendJson(res, 200, { user: safeUser(updated) });
    }

    if (method === "PUT" && pathname === "/api/profile/password") {
      const user = requireAuth(db, req);
      const body = await readJsonBody(req);
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");
      if (!verifyPassword(currentPassword, user.password_hash)) {
        return sendJson(res, 400, { error: "Current password is incorrect." });
      }
      if (newPassword.length < 6) {
        return sendJson(res, 400, { error: "New password must be at least 6 characters." });
      }
      db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
        .run(hashPassword(newPassword), new Date().toISOString(), user.id);
      return sendJson(res, 200, { ok: true });
    }

    // ---- PUBLIC DESTINATIONS ----
    if (method === "GET" && pathname === "/api/destinations") {
      const q = (params.get("q") || "").trim().toLowerCase();
      const cat = (params.get("category") || "").trim().toLowerCase();
      const region = (params.get("region") || "").trim().toLowerCase();
      const rows = db.prepare("SELECT * FROM destinations WHERE is_active = 1 ORDER BY rowid ASC").all();
      let list = rows.map(formatDestination);
      if (q) {
        list = list.filter((d) => (d.title + " " + d.label + " " + d.address + " " + d.short).toLowerCase().includes(q));
      }
      if (cat && cat !== "all") {
        list = list.filter((d) => d.cats.includes(cat));
      }
      if (region) {
        list = list.filter((d) => d.region.toLowerCase() === region);
      }
      return sendJson(res, 200, { destinations: list });
    }

    if (method === "GET" && pathname.startsWith("/api/destinations/")) {
      const id = decodeURIComponent(pathname.slice("/api/destinations/".length));
      const row = db.prepare("SELECT * FROM destinations WHERE id = ? AND is_active = 1").get(id);
      if (!row) return sendJson(res, 404, { error: "Destination not found." });
      return sendJson(res, 200, { destination: formatDestination(row) });
    }

    // ---- PUBLIC LISTINGS & AVAILABILITY ----
    if (method === "GET" && pathname === "/api/listings") {
      const kind = (params.get("kind") || "").trim().toLowerCase();
      const q = (params.get("q") || "").trim().toLowerCase();
      const destinationId = (params.get("destination") || "").trim();
      const maxPrice = Number(params.get("maxPrice")) || 0;
      const minRating = Number(params.get("minRating")) || 0;
      const tagsRaw = (params.get("tags") || "").trim().toLowerCase();
      const wantedTags = tagsRaw ? tagsRaw.split(",").map((t) => t.trim()).filter(Boolean) : [];
      const autoConfirmOnly = params.get("autoConfirm") === "1";
      const cashOnly = params.get("cashAllowed") === "1";
      const freeCancelOnly = params.get("freeCancel") === "1";
      const guests = Number(params.get("guests")) || 0;
      const checkin = params.get("checkin") || "";
      const checkout = params.get("checkout") || "";
      const sort = params.get("sort") || "recommended";
      const userLat = params.has("lat") ? Number(params.get("lat")) : null;
      const userLng = params.has("lng") ? Number(params.get("lng")) : null;

      let origin = null;
      if (Number.isFinite(userLat) && Number.isFinite(userLng)) {
        origin = { lat: userLat, lng: userLng };
      } else if (destinationId) {
        const dest = db.prepare("SELECT lat, lng FROM destinations WHERE id = ?").get(destinationId);
        if (dest && Number.isFinite(dest.lat) && Number.isFinite(dest.lng)) {
          origin = { lat: dest.lat, lng: dest.lng };
        }
      }

      const rows = db.prepare("SELECT * FROM listings WHERE is_active = 1").all();
      let items = rows.map((row) => {
        const l = formatListing(row);
        const avail = getListingAvailability(db, l, checkin, checkout, "");
        const dist = origin ? distanceKm(origin.lat, origin.lng, l.lat, l.lng) : null;
        return Object.assign({}, l, {
          availableUnits: avail.availableUnits,
          slotsAvailability: avail.slots,
          distanceKm: dist
        });
      });

      if (kind && kind !== "all") {
        items = items.filter((l) => l.kind === kind);
      }
      if (q) {
        items = items.filter((l) =>
          (l.title + " " + l.area + " " + l.typeLabel + " " + l.description + " " + l.tags.join(" ")).toLowerCase().includes(q)
        );
      }
      if (maxPrice > 0) {
        items = items.filter((l) => l.price <= maxPrice);
      }
      if (minRating > 0) {
        items = items.filter((l) => l.rating >= minRating);
      }
      if (guests > 0) {
        items = items.filter((l) => l.maxGuests >= guests);
      }
      if (wantedTags.length) {
        items = items.filter((l) => wantedTags.some((t) => l.tags.includes(t)));
      }
      if (autoConfirmOnly) {
        items = items.filter((l) => l.autoConfirm);
      }
      if (cashOnly) {
        items = items.filter((l) => l.supportedMethods.includes("cash"));
      }
      if (freeCancelOnly) {
        items = items.filter((l) => l.cancellationPolicy === "flexible");
      }

      items.sort((a, b) => {
        if (sort === "price_asc" || sort === "price") return a.price - b.price;
        if (sort === "price_desc") return b.price - a.price;
        if (sort === "rating") return b.rating - a.rating;
        if (sort === "distance") {
          if (a.distanceKm == null) return b.distanceKm == null ? 0 : 1;
          if (b.distanceKm == null) return -1;
          return a.distanceKm - b.distanceKm;
        }
        // Recommended: destination match first, then distance, then rating
        const aMatch = destinationId && a.destinationId === destinationId ? 1 : 0;
        const bMatch = destinationId && b.destinationId === destinationId ? 1 : 0;
        if (bMatch !== aMatch) return bMatch - aMatch;
        if (a.distanceKm != null && b.distanceKm != null && Math.abs(a.distanceKm - b.distanceKm) > 1) {
          return a.distanceKm - b.distanceKm;
        }
        return b.rating - a.rating;
      });

      return sendJson(res, 200, { listings: items });
    }

    const availMatch = pathname.match(/^\/api\/listings\/([^/]+)\/availability$/);
    if (method === "GET" && availMatch) {
      const id = decodeURIComponent(availMatch[1]);
      const row = db.prepare("SELECT * FROM listings WHERE id = ? AND is_active = 1").get(id);
      if (!row) return sendJson(res, 404, { error: "Listing not found." });
      const listing = formatListing(row);
      const avail = getListingAvailability(
        db,
        listing,
        params.get("checkin") || "",
        params.get("checkout") || "",
        params.get("timeSlot") || ""
      );
      return sendJson(res, 200, { availability: avail });
    }

    if (method === "GET" && pathname.startsWith("/api/listings/")) {
      const id = decodeURIComponent(pathname.slice("/api/listings/".length));
      const row = db.prepare("SELECT * FROM listings WHERE id = ? AND is_active = 1").get(id);
      if (!row) return sendJson(res, 404, { error: "Listing not found." });
      const listing = formatListing(row);
      const avail = getListingAvailability(
        db,
        listing,
        params.get("checkin") || "",
        params.get("checkout") || "",
        params.get("timeSlot") || ""
      );
      return sendJson(res, 200, { listing, availability: avail });
    }

    // ---- CUSTOMER RESERVATIONS & PAYMENTS ----
    if (method === "GET" && pathname === "/api/reservations") {
      const user = requireAuth(db, req);
      const category = (params.get("category") || "all").toLowerCase();
      const rows = db.prepare("SELECT * FROM reservations WHERE user_id = ? ORDER BY created_at DESC").all(user.id);
      let items = rows.map((r) => enrichReservation(db, r));
      if (category === "upcoming") {
        items = items.filter((r) => ["pending", "confirmed"].includes(r.status));
      } else if (category === "completed") {
        items = items.filter((r) => r.status === "completed");
      } else if (category === "cancelled") {
        items = items.filter((r) => ["cancelled", "rejected"].includes(r.status));
      }
      return sendJson(res, 200, { reservations: items });
    }

    if (method === "POST" && pathname === "/api/reservations") {
      const user = requireAuth(db, req);
      const body = await readJsonBody(req);
      const reservation = createReservation(db, user, body);
      return sendJson(res, 201, { reservation });
    }

    const resPayMatch = pathname.match(/^\/api\/reservations\/([^/]+)\/pay$/);
    if (method === "POST" && resPayMatch) {
      const user = requireAuth(db, req);
      const id = decodeURIComponent(resPayMatch[1]);
      const body = await readJsonBody(req);
      const reservation = processPayment(db, user, id, body);
      return sendJson(res, 200, { reservation });
    }

    const resCancelMatch = pathname.match(/^\/api\/reservations\/([^/]+)\/cancel$/);
    if (method === "POST" && resCancelMatch) {
      const user = requireAuth(db, req);
      const id = decodeURIComponent(resCancelMatch[1]);
      const body = await readJsonBody(req);
      const reservation = requestCustomerCancellation(db, user, id, body.reason);
      return sendJson(res, 200, { reservation });
    }

    if (method === "GET" && pathname.startsWith("/api/reservations/")) {
      const user = requireAuth(db, req);
      const id = decodeURIComponent(pathname.slice("/api/reservations/".length));
      const row = db.prepare("SELECT * FROM reservations WHERE id = ?").get(id);
      if (!row) return sendJson(res, 404, { error: "Reservation not found." });
      if (user.role !== "admin" && row.user_id !== user.id) {
        return sendJson(res, 403, { error: "Forbidden." });
      }
      const logs = db.prepare("SELECT * FROM cancellation_logs WHERE reservation_id = ? ORDER BY created_at DESC").all(id);
      return sendJson(res, 200, {
        reservation: enrichReservation(db, row),
        cancellationLogs: logs
      });
    }

    // ---- NOTIFICATIONS ----
    if (method === "GET" && pathname === "/api/notifications") {
      const user = requireAuth(db, req);
      const items = db.prepare(`
        SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30
      `).all(user.id);
      return sendJson(res, 200, { notifications: items });
    }

    if (method === "POST" && pathname === "/api/notifications/read") {
      const user = requireAuth(db, req);
      const body = await readJsonBody(req);
      if (body.id) {
        db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(Number(body.id), user.id);
      } else {
        db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(user.id);
      }
      return sendJson(res, 200, { ok: true });
    }

    // ---- ADMIN ROUTES ----
    if (pathname.startsWith("/api/admin/")) {
      const adminUser = requireAdmin(db, req);

      if (method === "GET" && pathname === "/api/admin/analytics") {
        const totalRevenue = db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'paid'").get().total;
        const refundedTotal = db.prepare("SELECT COALESCE(SUM(refunded_amount), 0) AS total FROM payments WHERE status = 'refunded'").get().total;
        const pendingPayments = db.prepare("SELECT COUNT(*) AS count FROM payments WHERE status = 'pending'").get().count;
        const totalReservations = db.prepare("SELECT COUNT(*) AS count FROM reservations").get().count;
        const pendingReservations = db.prepare("SELECT COUNT(*) AS count FROM reservations WHERE status = 'pending'").get().count;
        const confirmedReservations = db.prepare("SELECT COUNT(*) AS count FROM reservations WHERE status = 'confirmed'").get().count;
        const cancellationRequests = db.prepare("SELECT COUNT(*) AS count FROM reservations WHERE cancellation_status = 'requested'").get().count;
        const customerCount = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'").get().count;
        const activeListings = db.prepare("SELECT COUNT(*) AS count FROM listings WHERE is_active = 1").get().count;
        const activeDestinations = db.prepare("SELECT COUNT(*) AS count FROM destinations WHERE is_active = 1").get().count;

        const byStatus = db.prepare("SELECT status, COUNT(*) AS count FROM reservations GROUP BY status").all();
        const byKind = db.prepare("SELECT listing_kind AS kind, COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS value FROM reservations GROUP BY listing_kind").all();
        const byMethod = db.prepare("SELECT method, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'paid' GROUP BY method").all();
        const topListings = db.prepare(`
          SELECT listing_id AS id, listing_title AS title, listing_kind AS kind, COUNT(*) AS bookings, COALESCE(SUM(total_amount), 0) AS volume
          FROM reservations
          WHERE status IN ('confirmed', 'completed', 'pending')
          GROUP BY listing_id
          ORDER BY bookings DESC, volume DESC
          LIMIT 6
        `).all();

        return sendJson(res, 200, {
          kpis: {
            totalRevenue,
            refundedTotal,
            netRevenue: Math.max(0, totalRevenue - refundedTotal),
            pendingPayments,
            totalReservations,
            pendingReservations,
            confirmedReservations,
            cancellationRequests,
            customerCount,
            activeListings,
            activeDestinations
          },
          byStatus,
          byKind,
          byMethod,
          topListings
        });
      }

      // Admin Destinations CRUD
      if (method === "GET" && pathname === "/api/admin/destinations") {
        const rows = db.prepare("SELECT * FROM destinations ORDER BY rowid DESC").all();
        return sendJson(res, 200, { destinations: rows.map(formatDestination) });
      }

      if (method === "POST" && pathname === "/api/admin/destinations") {
        const body = await readJsonBody(req);
        const title = String(body.title || "").trim();
        const address = String(body.address || "").trim();
        if (!title || !address) return sendJson(res, 400, { error: "Destination title and address are required." });
        const id = body.id ? slugify(body.id) : slugify(title);
        if (!id) return sendJson(res, 400, { error: "Invalid destination ID." });
        const exists = db.prepare("SELECT id FROM destinations WHERE id = ?").get(id);
        if (exists) return sendJson(res, 409, { error: "A destination with this ID already exists." });

        const now = new Date().toISOString();
        const cats = Array.isArray(body.cats) && body.cats.length ? body.cats : ["p"];
        const catLabels = { h: "HERITAGE & CULTURE", b: "BEACHES & ISLAND", p: "PARKS & NATURE", w: "WATERFALLS & ADVENTURE", m: "MARINE ATTRACTIONS", f: "FESTIVALS & EVENTS" };
        const label = String(body.label || catLabels[cats[0]] || "PARKS & NATURE");
        db.prepare(`
          INSERT INTO destinations (
            id, name, title, cats_json, label, region, lat, lng, address,
            hours, fee, short, story, activities_json, facilities_json, how, tips_json, im_json, wp, note, is_active, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        `).run(
          id,
          title.toUpperCase(),
          title,
          JSON.stringify(cats),
          label,
          String(body.region || "city"),
          body.lat !== "" && body.lat != null ? Number(body.lat) : null,
          body.lng !== "" && body.lng != null ? Number(body.lng) : null,
          address,
          String(body.hours || "Open daily"),
          String(body.fee || "Varies"),
          String(body.short || ""),
          String(body.story || body.short || ""),
          JSON.stringify(Array.isArray(body.activities) ? body.activities : []),
          JSON.stringify(Array.isArray(body.facilities) ? body.facilities : []),
          String(body.how || ""),
          JSON.stringify(Array.isArray(body.tips) ? body.tips : []),
          body.im ? JSON.stringify(body.im) : null,
          title,
          String(body.note || ""),
          now,
          now
        );
        return sendJson(res, 201, { destination: formatDestination(db.prepare("SELECT * FROM destinations WHERE id = ?").get(id)) });
      }

      if (method === "PUT" && pathname.startsWith("/api/admin/destinations/")) {
        const id = decodeURIComponent(pathname.slice("/api/admin/destinations/".length));
        const existing = db.prepare("SELECT * FROM destinations WHERE id = ?").get(id);
        if (!existing) return sendJson(res, 404, { error: "Destination not found." });
        const body = await readJsonBody(req);
        const title = body.title != null ? String(body.title).trim() : existing.title;
        const cats = Array.isArray(body.cats) ? body.cats : JSON.parse(existing.cats_json);
        db.prepare(`
          UPDATE destinations
          SET name = ?, title = ?, cats_json = ?, label = ?, region = ?, lat = ?, lng = ?,
              address = ?, hours = ?, fee = ?, short = ?, story = ?, is_active = ?, updated_at = ?
          WHERE id = ?
        `).run(
          title.toUpperCase(),
          title,
          JSON.stringify(cats),
          body.label != null ? String(body.label) : existing.label,
          body.region != null ? String(body.region) : existing.region,
          body.lat !== undefined ? (body.lat === "" || body.lat === null ? null : Number(body.lat)) : existing.lat,
          body.lng !== undefined ? (body.lng === "" || body.lng === null ? null : Number(body.lng)) : existing.lng,
          body.address != null ? String(body.address).trim() : existing.address,
          body.hours != null ? String(body.hours) : existing.hours,
          body.fee != null ? String(body.fee) : existing.fee,
          body.short != null ? String(body.short) : existing.short,
          body.story != null ? String(body.story) : existing.story,
          body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active,
          new Date().toISOString(),
          id
        );
        return sendJson(res, 200, { destination: formatDestination(db.prepare("SELECT * FROM destinations WHERE id = ?").get(id)) });
      }

      if (method === "DELETE" && pathname.startsWith("/api/admin/destinations/")) {
        const id = decodeURIComponent(pathname.slice("/api/admin/destinations/".length));
        db.prepare("UPDATE destinations SET is_active = 0, updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
        return sendJson(res, 200, { ok: true });
      }

      // Admin Listings CRUD
      if (method === "GET" && pathname === "/api/admin/listings") {
        const rows = db.prepare("SELECT * FROM listings ORDER BY created_at DESC").all();
        return sendJson(res, 200, { listings: rows.map(formatListing) });
      }

      if (method === "POST" && pathname === "/api/admin/listings") {
        const body = await readJsonBody(req);
        const title = String(body.title || "").trim();
        const area = String(body.area || "").trim();
        const kind = ["accommodation", "tour", "activity"].includes(body.kind) ? body.kind : "accommodation";
        const price = Number(body.price);
        if (!title || !area || !Number.isFinite(price) || price <= 0) {
          return sendJson(res, 400, { error: "Title, area, and positive price are required." });
        }
        const id = body.id ? slugify(body.id) : slugify(title);
        if (db.prepare("SELECT id FROM listings WHERE id = ?").get(id)) {
          return sendJson(res, 409, { error: "A listing with this ID already exists." });
        }
        const now = new Date().toISOString();
        const defaultPhoto = kind === "accommodation" ? "assets/images/resort-room.jpg" : "assets/images/dest-kawasan.jpg";
        const timeSlots = Array.isArray(body.timeSlots) ? body.timeSlots : (kind === "accommodation" ? [] : ["08:00 AM", "01:30 PM"]);
        const methods = Array.isArray(body.supportedMethods) && body.supportedMethods.length
          ? body.supportedMethods
          : ["gcash", "maya", "card", "bank_transfer", "cash"];

        db.prepare(`
          INSERT INTO listings (
            id, kind, title, area, destination_id, lat, lng, price, pricing_unit,
            rating, review_count, type_label, tags_json, amenities_json, description,
            photo, photo_alt, total_units, max_guests, time_slots_json, auto_confirm,
            cancellation_policy, cancellation_hours, refund_percent, supported_methods_json,
            is_active, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 12, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        `).run(
          id,
          kind,
          title,
          area,
          String(body.destinationId || ""),
          body.lat !== "" && body.lat != null ? Number(body.lat) : 10.3157,
          body.lng !== "" && body.lng != null ? Number(body.lng) : 123.8854,
          Math.round(price),
          kind === "accommodation" ? "night" : (body.pricingUnit === "group" ? "group" : "person"),
          Number(body.rating) || 4.6,
          String(body.typeLabel || (kind === "accommodation" ? "Hotel / Resort" : kind === "tour" ? "Guided Tour" : "Outdoor Activity")),
          JSON.stringify(Array.isArray(body.tags) ? body.tags : []),
          JSON.stringify(Array.isArray(body.amenities) ? body.amenities : ["Verified Odyssey operator"]),
          String(body.description || "Curated Cebu travel experience."),
          String(body.photo || defaultPhoto),
          title,
          Math.max(1, Number(body.totalUnits) || 6),
          Math.max(1, Number(body.maxGuests) || 6),
          JSON.stringify(timeSlots),
          body.autoConfirm === false ? 0 : 1,
          ["flexible", "moderate", "strict"].includes(body.cancellationPolicy) ? body.cancellationPolicy : "flexible",
          Number(body.cancellationHours) || 48,
          Number(body.refundPercent ?? 100),
          JSON.stringify(methods),
          now,
          now
        );
        return sendJson(res, 201, { listing: formatListing(db.prepare("SELECT * FROM listings WHERE id = ?").get(id)) });
      }

      if (method === "PUT" && pathname.startsWith("/api/admin/listings/")) {
        const id = decodeURIComponent(pathname.slice("/api/admin/listings/".length));
        const existing = db.prepare("SELECT * FROM listings WHERE id = ?").get(id);
        if (!existing) return sendJson(res, 404, { error: "Listing not found." });
        const body = await readJsonBody(req);
        db.prepare(`
          UPDATE listings
          SET kind = ?, title = ?, area = ?, destination_id = ?, price = ?, type_label = ?,
              description = ?, total_units = ?, max_guests = ?, auto_confirm = ?,
              cancellation_policy = ?, cancellation_hours = ?, refund_percent = ?,
              supported_methods_json = ?, time_slots_json = ?, is_active = ?, updated_at = ?
          WHERE id = ?
        `).run(
          ["accommodation", "tour", "activity"].includes(body.kind) ? body.kind : existing.kind,
          body.title != null ? String(body.title).trim() : existing.title,
          body.area != null ? String(body.area).trim() : existing.area,
          body.destinationId != null ? String(body.destinationId) : existing.destination_id,
          body.price != null ? Math.round(Number(body.price)) : existing.price,
          body.typeLabel != null ? String(body.typeLabel) : existing.type_label,
          body.description != null ? String(body.description) : existing.description,
          body.totalUnits != null ? Math.max(1, Number(body.totalUnits)) : existing.total_units,
          body.maxGuests != null ? Math.max(1, Number(body.maxGuests)) : existing.max_guests,
          body.autoConfirm !== undefined ? (body.autoConfirm ? 1 : 0) : existing.auto_confirm,
          body.cancellationPolicy || existing.cancellation_policy,
          body.cancellationHours != null ? Number(body.cancellationHours) : existing.cancellation_hours,
          body.refundPercent != null ? Number(body.refundPercent) : existing.refund_percent,
          Array.isArray(body.supportedMethods) ? JSON.stringify(body.supportedMethods) : existing.supported_methods_json,
          Array.isArray(body.timeSlots) ? JSON.stringify(body.timeSlots) : existing.time_slots_json,
          body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active,
          new Date().toISOString(),
          id
        );
        return sendJson(res, 200, { listing: formatListing(db.prepare("SELECT * FROM listings WHERE id = ?").get(id)) });
      }

      if (method === "DELETE" && pathname.startsWith("/api/admin/listings/")) {
        const id = decodeURIComponent(pathname.slice("/api/admin/listings/".length));
        db.prepare("UPDATE listings SET is_active = 0, updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
        return sendJson(res, 200, { ok: true });
      }

      // Admin Reservations Management
      if (method === "GET" && pathname === "/api/admin/reservations") {
        const status = (params.get("status") || "").trim().toLowerCase();
        const cancelFilter = (params.get("cancellationStatus") || "").trim().toLowerCase();
        const q = (params.get("q") || "").trim().toLowerCase();
        let rows = db.prepare("SELECT * FROM reservations ORDER BY created_at DESC").all();
        if (status && status !== "all") {
          rows = rows.filter((r) => r.status === status);
        }
        if (cancelFilter) {
          rows = rows.filter((r) => r.cancellation_status === cancelFilter);
        }
        if (q) {
          rows = rows.filter((r) =>
            (r.id + " " + r.confirmation_number + " " + r.listing_title + " " + r.guest_name + " " + r.guest_email).toLowerCase().includes(q)
          );
        }
        return sendJson(res, 200, { reservations: rows.map((r) => enrichReservation(db, r)) });
      }

      const adminConfirmMatch = pathname.match(/^\/api\/admin\/reservations\/([^/]+)\/confirm$/);
      if (method === "POST" && adminConfirmMatch) {
        const id = decodeURIComponent(adminConfirmMatch[1]);
        const body = await readJsonBody(req);
        const row = db.prepare("SELECT * FROM reservations WHERE id = ?").get(id);
        if (!row) return sendJson(res, 404, { error: "Reservation not found." });
        if (!["pending", "confirmed"].includes(row.status)) {
          return sendJson(res, 400, { error: "Only pending reservations can be confirmed." });
        }
        const now = new Date().toISOString();
        const confNo = row.confirmation_number || makeShortRef("CNF");
        db.prepare(`
          UPDATE reservations
          SET status = 'confirmed', confirmation_number = ?, admin_notes = ?, updated_at = ?
          WHERE id = ?
        `).run(confNo, String(body.notes || "Confirmed by administrator."), now, id);
        createNotification(
          db,
          row.user_id,
          id,
          "Reservation Confirmed",
          `Your reservation ${id} for ${row.listing_title} has been confirmed (#${confNo}).`,
          "success"
        );
        return sendJson(res, 200, { reservation: enrichReservation(db, db.prepare("SELECT * FROM reservations WHERE id = ?").get(id)) });
      }

      const adminRejectMatch = pathname.match(/^\/api\/admin\/reservations\/([^/]+)\/reject$/);
      if (method === "POST" && adminRejectMatch) {
        const id = decodeURIComponent(adminRejectMatch[1]);
        const body = await readJsonBody(req);
        const row = db.prepare("SELECT * FROM reservations WHERE id = ?").get(id);
        if (!row) return sendJson(res, 404, { error: "Reservation not found." });
        if (row.status !== "pending") {
          return sendJson(res, 400, { error: "Only pending reservations can be rejected." });
        }
        const now = new Date().toISOString();
        const notes = String(body.notes || "Declined by administrator.");
        db.exec("BEGIN IMMEDIATE");
        try {
          db.prepare("UPDATE reservations SET status = 'rejected', admin_notes = ?, updated_at = ? WHERE id = ?")
            .run(notes, now, id);
          // Auto-refund any paid payment on rejected booking
          const paid = db.prepare("SELECT * FROM payments WHERE reservation_id = ? AND status = 'paid'").all(id);
          for (const p of paid) {
            db.prepare("UPDATE payments SET status = 'refunded', refunded_amount = ?, refunded_at = ?, notes = ?, updated_at = ? WHERE id = ?")
              .run(p.amount, now, "Refunded because booking request was declined.", now, p.id);
          }
          createNotification(
            db,
            row.user_id,
            id,
            "Booking Request Declined",
            `Your booking request ${id} for ${row.listing_title} was declined. ${notes}`,
            "warning"
          );
          db.exec("COMMIT");
        } catch (err) {
          db.exec("ROLLBACK");
          throw err;
        }
        return sendJson(res, 200, { reservation: enrichReservation(db, db.prepare("SELECT * FROM reservations WHERE id = ?").get(id)) });
      }

      const adminCompleteMatch = pathname.match(/^\/api\/admin\/reservations\/([^/]+)\/complete$/);
      if (method === "POST" && adminCompleteMatch) {
        const id = decodeURIComponent(adminCompleteMatch[1]);
        const row = db.prepare("SELECT * FROM reservations WHERE id = ?").get(id);
        if (!row) return sendJson(res, 404, { error: "Reservation not found." });
        if (row.status !== "confirmed") {
          return sendJson(res, 400, { error: "Only confirmed reservations can be marked completed." });
        }
        const now = new Date().toISOString();
        db.prepare("UPDATE reservations SET status = 'completed', updated_at = ? WHERE id = ?").run(now, id);
        createNotification(
          db,
          row.user_id,
          id,
          "Trip Completed",
          `Thank you for traveling with Odyssey! Reservation ${id} (${row.listing_title}) is now marked completed.`,
          "success"
        );
        return sendJson(res, 200, { reservation: enrichReservation(db, db.prepare("SELECT * FROM reservations WHERE id = ?").get(id)) });
      }

      const adminCancelDecideMatch = pathname.match(/^\/api\/admin\/reservations\/([^/]+)\/cancellation-decision$/);
      if (method === "POST" && adminCancelDecideMatch) {
        const id = decodeURIComponent(adminCancelDecideMatch[1]);
        const body = await readJsonBody(req);
        const reservation = adminDecideCancellation(db, adminUser, id, body.decision, body.notes);
        return sendJson(res, 200, { reservation });
      }

      // Admin Payments Verification & Refunds
      if (method === "GET" && pathname === "/api/admin/payments") {
        const status = (params.get("status") || "").trim().toLowerCase();
        const methodFilter = (params.get("method") || "").trim().toLowerCase();
        const rows = db.prepare(`
          SELECT p.*, r.listing_title, r.guest_name, r.status AS reservation_status
          FROM payments p
          JOIN reservations r ON r.id = p.reservation_id
          ORDER BY p.created_at DESC
        `).all();
        let list = rows.map((row) => Object.assign(formatPayment(row), {
          listingTitle: row.listing_title,
          guestName: row.guest_name,
          reservationStatus: row.reservation_status
        }));
        if (status && status !== "all") list = list.filter((p) => p.status === status);
        if (methodFilter && methodFilter !== "all") list = list.filter((p) => p.method === methodFilter);
        return sendJson(res, 200, { payments: list });
      }

      const payVerifyMatch = pathname.match(/^\/api\/admin\/payments\/([^/]+)\/verify$/);
      if (method === "POST" && payVerifyMatch) {
        const payId = decodeURIComponent(payVerifyMatch[1]);
        const body = await readJsonBody(req);
        const outcome = body.status === "failed" ? "failed" : "paid";
        const payRow = db.prepare("SELECT * FROM payments WHERE id = ?").get(payId);
        if (!payRow) return sendJson(res, 404, { error: "Payment record not found." });

        const now = new Date().toISOString();
        db.exec("BEGIN IMMEDIATE");
        try {
          db.prepare(`
            UPDATE payments
            SET status = ?, verified_by = ?, verified_at = ?, failure_reason = ?, notes = ?, updated_at = ?
            WHERE id = ?
          `).run(
            outcome,
            adminUser.id,
            now,
            outcome === "failed" ? String(body.notes || "Verification failed by administrator.") : "",
            String(body.notes || (outcome === "paid" ? "Verified by administrator." : "Marked failed by administrator.")),
            now,
            payId
          );

          const resRow = db.prepare("SELECT * FROM reservations WHERE id = ?").get(payRow.reservation_id);
          if (outcome === "paid" && resRow && resRow.status === "pending") {
            const listing = formatListing(db.prepare("SELECT * FROM listings WHERE id = ?").get(resRow.listing_id));
            if (listing && listing.autoConfirm) {
              const confNo = resRow.confirmation_number || makeShortRef("CNF");
              db.prepare("UPDATE reservations SET status = 'confirmed', confirmation_number = ?, updated_at = ? WHERE id = ?")
                .run(confNo, now, resRow.id);
              createNotification(
                db,
                resRow.user_id,
                resRow.id,
                "Payment Verified & Booking Confirmed",
                `Payment ${payId} was verified and reservation ${resRow.id} is confirmed (#${confNo}).`,
                "success"
              );
            } else {
              createNotification(
                db,
                resRow.user_id,
                resRow.id,
                "Payment Verified",
                `Payment ${payId} was verified. Your booking ${resRow.id} is ready for final approval.`,
                "info"
              );
            }
          } else if (outcome === "failed" && resRow) {
            createNotification(
              db,
              resRow.user_id,
              resRow.id,
              "Payment Verification Failed",
              `Payment ${payId} could not be verified. Please submit another payment.`,
              "warning"
            );
          }
          db.exec("COMMIT");
        } catch (err) {
          db.exec("ROLLBACK");
          throw err;
        }
        return sendJson(res, 200, { payment: formatPayment(db.prepare("SELECT * FROM payments WHERE id = ?").get(payId)) });
      }

      const payRefundMatch = pathname.match(/^\/api\/admin\/payments\/([^/]+)\/refund$/);
      if (method === "POST" && payRefundMatch) {
        const payId = decodeURIComponent(payRefundMatch[1]);
        const body = await readJsonBody(req);
        const payRow = db.prepare("SELECT * FROM payments WHERE id = ?").get(payId);
        if (!payRow) return sendJson(res, 404, { error: "Payment not found." });
        if (payRow.status !== "paid") {
          return sendJson(res, 400, { error: "Only paid transactions can be refunded." });
        }
        const refundAmt = body.amount != null ? Math.min(payRow.amount, Math.max(0, Math.round(Number(body.amount)))) : payRow.amount;
        const now = new Date().toISOString();
        db.prepare(`
          UPDATE payments
          SET status = 'refunded', refunded_amount = ?, refunded_at = ?, notes = ?, updated_at = ?
          WHERE id = ?
        `).run(refundAmt, now, String(body.notes || "Manual refund processed by administrator."), now, payId);
        db.prepare("UPDATE reservations SET refund_amount = ?, updated_at = ? WHERE id = ?")
          .run(refundAmt, now, payRow.reservation_id);
        createNotification(
          db,
          payRow.user_id,
          payRow.reservation_id,
          "Refund Processed",
          `A refund of PHP ${refundAmt.toLocaleString("en-PH")} for transaction ${payId} has been processed.`,
          "info"
        );
        return sendJson(res, 200, { payment: formatPayment(db.prepare("SELECT * FROM payments WHERE id = ?").get(payId)) });
      }

      // Admin Customers
      if (method === "GET" && pathname === "/api/admin/customers") {
        const users = db.prepare(`
          SELECT u.*,
            (SELECT COUNT(*) FROM reservations r WHERE r.user_id = u.id) AS booking_count,
            (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.user_id = u.id AND p.status = 'paid') AS total_spent
          FROM users u
          ORDER BY u.created_at DESC
        `).all();
        return sendJson(res, 200, {
          customers: users.map((u) => Object.assign(safeUser(u), {
            bookingCount: u.booking_count,
            totalSpent: u.total_spent
          }))
        });
      }

      const custStatusMatch = pathname.match(/^\/api\/admin\/customers\/(\d+)\/status$/);
      if (method === "PUT" && custStatusMatch) {
        const custId = Number(custStatusMatch[1]);
        const body = await readJsonBody(req);
        if (!["active", "suspended"].includes(body.status)) {
          return sendJson(res, 400, { error: "Status must be active or suspended." });
        }
        if (custId === adminUser.id) {
          return sendJson(res, 400, { error: "You cannot suspend your own administrator account." });
        }
        db.prepare("UPDATE users SET status = ?, updated_at = ? WHERE id = ?")
          .run(body.status, new Date().toISOString(), custId);
        return sendJson(res, 200, { customer: safeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(custId)) });
      }

      // Admin Reports
      if (method === "GET" && pathname === "/api/admin/reports") {
        const from = params.get("from") || "";
        const to = params.get("to") || "";
        const status = (params.get("status") || "all").toLowerCase();
        const methodFilter = (params.get("method") || "all").toLowerCase();
        const format = (params.get("format") || "json").toLowerCase();

        let rows = db.prepare(`
          SELECT r.*, p.id AS txn_id, p.method AS payment_method, p.status AS payment_status,
                 p.amount AS paid_amount, p.refunded_amount AS txn_refunded, p.receipt_number
          FROM reservations r
          LEFT JOIN payments p ON p.id = (
            SELECT p2.id FROM payments p2 WHERE p2.reservation_id = r.id ORDER BY p2.created_at DESC LIMIT 1
          )
          ORDER BY r.created_at DESC
        `).all();

        if (isIsoDate(from)) rows = rows.filter((r) => r.checkin_date >= from);
        if (isIsoDate(to)) rows = rows.filter((r) => r.checkin_date <= to);
        if (status && status !== "all") rows = rows.filter((r) => r.status === status);
        if (methodFilter && methodFilter !== "all") rows = rows.filter((r) => r.payment_method === methodFilter);

        const summary = {
          totalBookings: rows.length,
          grossVolume: rows.reduce((s, r) => s + r.total_amount, 0),
          collectedRevenue: rows.filter((r) => r.payment_status === "paid").reduce((s, r) => s + (r.paid_amount || 0), 0),
          refundedTotal: rows.reduce((s, r) => s + (r.refund_amount || 0), 0)
        };

        if (format === "csv") {
          const header = [
            "Booking Ref", "Confirmation #", "Listing", "Type", "Guest", "Email",
            "Check-in", "Check-out", "Time Slot", "Guests", "Booking Status",
            "Payment Ref", "Payment Method", "Payment Status", "Total (PHP)", "Refunded (PHP)", "Receipt #"
          ];
          const lines = [header.map(escapeCsvCell).join(",")];
          for (const r of rows) {
            lines.push([
              r.id,
              r.confirmation_number || "",
              r.listing_title,
              r.listing_kind,
              r.guest_name,
              r.guest_email,
              r.checkin_date,
              r.checkout_date,
              r.time_slot || "",
              r.guests,
              r.status,
              r.txn_id || "",
              r.payment_method || "",
              r.payment_status || "unpaid",
              r.total_amount,
              r.refund_amount || 0,
              r.receipt_number || ""
            ].map(escapeCsvCell).join(","));
          }
          return sendCsv(res, "odyssey-reservations-report.csv", lines.join("\r\n"));
        }

        return sendJson(res, 200, { summary, rows });
      }
    }

    return sendJson(res, 404, { error: "API endpoint not found." });
  } catch (err) {
    const code = err && err.statusCode ? err.statusCode : 500;
    return sendJson(res, code, { error: err.message || "Internal server error." });
  }
}

module.exports = {
  handleApi,
  sendJson
};
