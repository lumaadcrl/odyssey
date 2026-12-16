"use strict";

const { makeRef, makeShortRef, isValidEmail, isValidPhone, isIsoDate } = require("./security");

function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function formatDestination(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    cats: safeJsonParse(row.cats_json, []),
    label: row.label,
    region: row.region,
    lat: row.lat,
    lng: row.lng,
    address: row.address,
    hours: row.hours,
    fee: row.fee,
    short: row.short,
    story: row.story,
    activities: safeJsonParse(row.activities_json, []),
    facilities: safeJsonParse(row.facilities_json, []),
    how: row.how,
    tips: safeJsonParse(row.tips_json, []),
    im: safeJsonParse(row.im_json, null),
    wp: row.wp,
    note: row.note,
    isActive: Boolean(row.is_active)
  };
}

function formatListing(row) {
  if (!row) return null;
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    name: row.title,
    area: row.area,
    destinationId: row.destination_id || "",
    lat: row.lat,
    lng: row.lng,
    price: row.price,
    pricingUnit: row.pricing_unit,
    rating: row.rating,
    reviewCount: row.review_count,
    type: row.type_label,
    typeLabel: row.type_label,
    tags: safeJsonParse(row.tags_json, []),
    amenities: safeJsonParse(row.amenities_json, []),
    description: row.description,
    photo: row.photo,
    photoAlt: row.photo_alt,
    photoCredit: row.photo_credit,
    photoDate: row.photo_date,
    photoSource: row.photo_source,
    photoLicense: row.photo_license,
    photoLicenseUrl: row.photo_license_url,
    propertySource: row.property_source,
    propertySourceLabel: row.property_source_label,
    totalUnits: row.total_units,
    maxGuests: row.max_guests,
    timeSlots: safeJsonParse(row.time_slots_json, []),
    autoConfirm: Boolean(row.auto_confirm),
    cancellationPolicy: row.cancellation_policy,
    cancellationHours: row.cancellation_hours,
    refundPercent: row.refund_percent,
    supportedMethods: safeJsonParse(row.supported_methods_json, []),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function nightsBetween(checkin, checkout) {
  const start = new Date(checkin + "T00:00:00Z");
  const end = new Date(checkout + "T00:00:00Z");
  return Math.round((end - start) / 86400000);
}

function getOccupiedUnits(db, listing, checkin, checkout, timeSlot) {
  if (listing.kind === "accommodation") {
    const row = db.prepare(`
      SELECT COALESCE(SUM(units_booked), 0) AS occupied
      FROM reservations
      WHERE listing_id = ?
        AND status IN ('pending', 'confirmed')
        AND checkin_date < ?
        AND checkout_date > ?
    `).get(listing.id, checkout, checkin);
    return Number(row ? row.occupied : 0);
  }
  const slot = timeSlot || "";
  const row = db.prepare(`
    SELECT COALESCE(SUM(units_booked), 0) AS occupied
    FROM reservations
    WHERE listing_id = ?
      AND status IN ('pending', 'confirmed')
      AND checkin_date = ?
      AND time_slot = ?
  `).get(listing.id, checkin, slot);
  return Number(row ? row.occupied : 0);
}

function getListingAvailability(db, listing, checkin, checkout, timeSlot) {
  if (!listing) return { availableUnits: 0, totalUnits: 0, slots: [] };
  if (listing.kind === "accommodation") {
    const occupied = isIsoDate(checkin) && isIsoDate(checkout) && checkout > checkin
      ? getOccupiedUnits(db, listing, checkin, checkout, "")
      : 0;
    const availableUnits = Math.max(0, listing.totalUnits - occupied);
    return {
      listingId: listing.id,
      kind: listing.kind,
      totalUnits: listing.totalUnits,
      occupiedUnits: occupied,
      availableUnits,
      isAvailable: availableUnits > 0,
      slots: []
    };
  }
  const slots = listing.timeSlots.length ? listing.timeSlots : ["09:00 AM"];
  const dateToCheck = isIsoDate(checkin) ? checkin : new Date().toISOString().slice(0, 10);
  const slotStatus = slots.map((slot) => {
    const occ = getOccupiedUnits(db, listing, dateToCheck, dateToCheck, slot);
    const rem = Math.max(0, listing.totalUnits - occ);
    return { slot, occupiedUnits: occ, availableUnits: rem };
  });
  const selected = timeSlot
    ? slotStatus.find((s) => s.slot === timeSlot) || { slot: timeSlot, occupiedUnits: 0, availableUnits: 0 }
    : slotStatus[0];
  return {
    listingId: listing.id,
    kind: listing.kind,
    totalUnits: listing.totalUnits,
    occupiedUnits: selected ? selected.occupiedUnits : 0,
    availableUnits: selected ? selected.availableUnits : 0,
    isAvailable: selected ? selected.availableUnits > 0 : false,
    slots: slotStatus
  };
}

function calculatePricing(listing, checkin, checkout, guests, unitsRequested) {
  const guestCount = Number(guests);
  if (listing.kind === "accommodation") {
    const nights = nightsBetween(checkin, checkout);
    const units = Number(unitsRequested) || 1;
    const subtotal = listing.price * nights * units;
    const serviceFee = Math.round(subtotal * 0.1);
    const taxes = Math.round(subtotal * 0.05);
    return {
      nightsOrQty: nights,
      unitsBooked: units,
      unitPrice: listing.price,
      subtotal,
      serviceFee,
      taxes,
      totalAmount: subtotal + serviceFee + taxes
    };
  }
  const qty = listing.pricingUnit === "group" ? 1 : guestCount;
  const subtotal = listing.price * qty;
  const serviceFee = Math.round(subtotal * 0.1);
  const taxes = Math.round(subtotal * 0.05);
  return {
    nightsOrQty: qty,
    unitsBooked: guestCount,
    unitPrice: listing.price,
    subtotal,
    serviceFee,
    taxes,
    totalAmount: subtotal + serviceFee + taxes
  };
}

function computeCancellationOutcome(listing, reservation, nowDate) {
  const now = nowDate || new Date();
  const checkinTs = new Date(reservation.checkin_date + "T14:00:00Z").getTime();
  const hoursUntilStart = (checkinTs - now.getTime()) / 3600000;
  const policy = listing ? listing.cancellationPolicy : "flexible";
  const deadlineHours = listing ? listing.cancellationHours : 48;
  const deadlineIso = new Date(checkinTs - deadlineHours * 3600000).toISOString();

  let refundPercent = 0;
  let policyNote = "";

  if (policy === "flexible") {
    if (hoursUntilStart >= deadlineHours) {
      refundPercent = listing ? listing.refundPercent : 100;
      policyNote = `Full ${refundPercent}% refund (cancelled at least ${deadlineHours}h before start).`;
    } else if (hoursUntilStart > 0) {
      refundPercent = 50;
      policyNote = `Partial 50% refund (cancelled within ${deadlineHours}h of start).`;
    } else {
      refundPercent = 0;
      policyNote = "No refund after check-in/activity start time.";
    }
  } else if (policy === "moderate") {
    if (hoursUntilStart >= deadlineHours) {
      refundPercent = listing ? listing.refundPercent : 50;
      policyNote = `${refundPercent}% refund (cancelled at least ${deadlineHours}h before start).`;
    } else {
      refundPercent = 0;
      policyNote = `No refund within ${deadlineHours}h of start under Moderate policy.`;
    }
  } else {
    refundPercent = 0;
    policyNote = "Non-refundable under Strict policy.";
  }

  const paidRow = reservation._paidAmount || 0;
  const refundAmount = Math.round((paidRow * refundPercent) / 100);
  return {
    policy,
    deadlineHours,
    deadlineIso,
    hoursUntilStart: Math.round(hoursUntilStart),
    refundPercent,
    refundAmount,
    policyNote
  };
}

function createNotification(db, userId, reservationId, title, message, type) {
  db.prepare(`
    INSERT INTO notifications (user_id, reservation_id, title, message, type, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(userId, reservationId || "", title, message, type || "info", new Date().toISOString());
}

function enrichReservation(db, row) {
  if (!row) return null;
  const payments = db.prepare(`
    SELECT * FROM payments WHERE reservation_id = ? ORDER BY created_at DESC
  `).all(row.id);
  const latestPayment = payments[0] || null;
  const listingRow = db.prepare("SELECT * FROM listings WHERE id = ?").get(row.listing_id);
  const listing = formatListing(listingRow);
  const paidAmount = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);
  const refundedTotal = payments
    .filter((p) => p.status === "refunded")
    .reduce((sum, p) => sum + p.refunded_amount, 0);

  const policyInfo = computeCancellationOutcome(listing, { ...row, _paidAmount: paidAmount });

  return {
    id: row.id,
    confirmationNumber: row.confirmation_number,
    userId: row.user_id,
    listingId: row.listing_id,
    listingTitle: row.listing_title,
    listingKind: row.listing_kind,
    listingArea: row.listing_area,
    listingPhoto: listing ? listing.photo : "assets/images/resort-room.jpg",
    destinationId: row.destination_id,
    checkinDate: row.checkin_date,
    checkoutDate: row.checkout_date,
    timeSlot: row.time_slot,
    unitsBooked: row.units_booked,
    guests: row.guests,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    guestPhone: row.guest_phone,
    specialRequests: row.special_requests,
    unitPrice: row.unit_price,
    nightsOrQty: row.nights_or_qty,
    subtotal: row.subtotal,
    serviceFee: row.service_fee,
    taxes: row.taxes,
    totalAmount: row.total_amount,
    status: row.status,
    approvalRequired: Boolean(row.approval_required),
    cancellationStatus: row.cancellation_status,
    cancellationReason: row.cancellation_reason,
    cancellationRequestedAt: row.cancellation_requested_at,
    cancelledAt: row.cancelled_at,
    refundAmount: row.refund_amount,
    adminNotes: row.admin_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    paymentStatus: latestPayment ? latestPayment.status : "pending",
    paymentMethod: latestPayment ? latestPayment.method : "",
    latestPayment: latestPayment ? formatPayment(latestPayment) : null,
    payments: payments.map(formatPayment),
    paidAmount,
    refundedTotal,
    supportedMethods: listing ? listing.supportedMethods : ["gcash", "maya", "card", "bank_transfer"],
    cancellationPolicyInfo: policyInfo
  };
}

function formatPayment(row) {
  if (!row) return null;
  return {
    id: row.id,
    reservationId: row.reservation_id,
    userId: row.user_id,
    method: row.method,
    amount: row.amount,
    currency: row.currency,
    status: row.status,
    gatewayReference: row.gateway_reference,
    maskedAccount: row.masked_account,
    receiptNumber: row.receipt_number,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at,
    refundedAmount: row.refunded_amount,
    refundedAt: row.refunded_at,
    failureReason: row.failure_reason,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function createReservation(db, user, payload) {
  const listingId = String(payload.listingId || "").trim();
  const checkin = String(payload.checkinDate || "").trim();
  let checkout = String(payload.checkoutDate || "").trim();
  const timeSlot = String(payload.timeSlot || "").trim();
  const guests = Number(payload.guests);
  const unitsRequested = Math.max(1, Number(payload.unitsBooked) || 1);
  const guestName = String(payload.guestName || user.name || "").trim();
  const guestEmail = String(payload.guestEmail || user.email || "").trim();
  const guestPhone = String(payload.guestPhone || user.phone || "").trim();
  const specialRequests = String(payload.specialRequests || "").trim().slice(0, 500);

  if (!listingId) throw Object.assign(new Error("Select a listing to reserve."), { statusCode: 400 });
  if (!isIsoDate(checkin)) throw Object.assign(new Error("Enter a valid start/check-in date."), { statusCode: 400 });
  if (!Number.isInteger(guests) || guests < 1) {
    throw Object.assign(new Error("Enter a valid guest count."), { statusCode: 400 });
  }
  if (!guestName || guestName.length > 100 || !isValidEmail(guestEmail) || !isValidPhone(guestPhone)) {
    throw Object.assign(new Error("Enter valid lead guest name, email, and phone number."), { statusCode: 400 });
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  if (checkin < todayIso) {
    throw Object.assign(new Error("Reservation date cannot be in the past."), { statusCode: 400 });
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    const listingRow = db.prepare("SELECT * FROM listings WHERE id = ? AND is_active = 1").get(listingId);
    if (!listingRow) {
      throw Object.assign(new Error("Selected listing is unavailable."), { statusCode: 404 });
    }
    const listing = formatListing(listingRow);

    if (guests > listing.maxGuests) {
      throw Object.assign(new Error(`Maximum ${listing.maxGuests} guests allowed per booking for this listing.`), { statusCode: 400 });
    }

    if (listing.kind === "accommodation") {
      if (!isIsoDate(checkout) || checkout <= checkin) {
        throw Object.assign(new Error("Check-out date must be after check-in date."), { statusCode: 400 });
      }
      if (nightsBetween(checkin, checkout) > 30) {
        throw Object.assign(new Error("Maximum stay length is 30 nights per reservation."), { statusCode: 400 });
      }
    } else {
      checkout = checkin;
      if (listing.timeSlots.length && !listing.timeSlots.includes(timeSlot)) {
        throw Object.assign(new Error("Select a valid available time slot."), { statusCode: 400 });
      }
    }

    // Prevent duplicate reservation by the same user for overlapping dates / same slot
    if (listing.kind === "accommodation") {
      const dup = db.prepare(`
        SELECT id FROM reservations
        WHERE user_id = ? AND listing_id = ? AND status IN ('pending', 'confirmed')
          AND checkin_date < ? AND checkout_date > ?
        LIMIT 1
      `).get(user.id, listing.id, checkout, checkin);
      if (dup) {
        throw Object.assign(new Error(`You already have an active reservation (${dup.id}) for overlapping dates at this property.`), { statusCode: 409 });
      }
    } else {
      const dup = db.prepare(`
        SELECT id FROM reservations
        WHERE user_id = ? AND listing_id = ? AND status IN ('pending', 'confirmed')
          AND checkin_date = ? AND time_slot = ?
        LIMIT 1
      `).get(user.id, listing.id, checkin, timeSlot);
      if (dup) {
        throw Object.assign(new Error(`You already have an active reservation (${dup.id}) for this date and time slot.`), { statusCode: 409 });
      }
    }

    const pricing = calculatePricing(listing, checkin, checkout, guests, unitsRequested);
    const occupied = getOccupiedUnits(db, listing, checkin, checkout, timeSlot);
    if (occupied + pricing.unitsBooked > listing.totalUnits) {
      const remaining = Math.max(0, listing.totalUnits - occupied);
      throw Object.assign(
        new Error(
          remaining === 0
            ? "No rooms or slots remain for the selected dates."
            : `Only ${remaining} ${listing.kind === "accommodation" ? "room(s)" : "slot(s)"} remaining for those dates.`
        ),
        { statusCode: 409 }
      );
    }

    const now = new Date().toISOString();
    const resId = makeRef("OD");
    db.prepare(`
      INSERT INTO reservations (
        id, confirmation_number, user_id, listing_id, listing_title, listing_kind, listing_area,
        destination_id, checkin_date, checkout_date, time_slot, units_booked, guests,
        guest_name, guest_email, guest_phone, special_requests,
        unit_price, nights_or_qty, subtotal, service_fee, taxes, total_amount,
        status, approval_required, cancellation_status, cancellation_reason,
        cancellation_requested_at, cancelled_at, refund_amount, admin_notes, created_at, updated_at
      ) VALUES (?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 'none', '', '', '', 0, '', ?, ?)
    `).run(
      resId,
      user.id,
      listing.id,
      listing.title,
      listing.kind,
      listing.area,
      listing.destinationId,
      checkin,
      checkout,
      timeSlot,
      pricing.unitsBooked,
      guests,
      guestName,
      guestEmail,
      guestPhone,
      specialRequests,
      pricing.unitPrice,
      pricing.nightsOrQty,
      pricing.subtotal,
      pricing.serviceFee,
      pricing.taxes,
      pricing.totalAmount,
      listing.autoConfirm ? 0 : 1,
      now,
      now
    );

    createNotification(
      db,
      user.id,
      resId,
      "Reservation Created",
      `Reservation ${resId} for ${listing.title} is pending payment completion.`,
      "info"
    );

    db.exec("COMMIT");
    return enrichReservation(db, db.prepare("SELECT * FROM reservations WHERE id = ?").get(resId));
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function processPayment(db, user, reservationId, payload) {
  const method = String(payload.method || "").trim();
  const validMethods = ["gcash", "maya", "card", "bank_transfer", "cash"];
  if (!validMethods.includes(method)) {
    throw Object.assign(new Error("Unsupported payment method."), { statusCode: 400 });
  }

  const simulateOutcome = payload.simulateOutcome === "failed" ? "failed" : "default";
  const accountLabelRaw = String(payload.accountLabel || "").trim();
  const referenceInput = String(payload.referenceInput || "").trim();

  // Never store raw PAN/CVV; only store masked last4 or wallet tag
  let maskedAccount = accountLabelRaw;
  if (method === "card") {
    const digits = String(payload.cardLast4 || accountLabelRaw).replace(/\D/g, "");
    const last4 = digits.slice(-4) || "4242";
    const brand = String(payload.cardBrand || "Card").trim().slice(0, 20);
    maskedAccount = `${brand} •••• ${last4}`;
  } else if (method === "gcash" || method === "maya") {
    const digits = String(payload.walletMobile || accountLabelRaw).replace(/\D/g, "");
    if (digits.length < 4) {
      throw Object.assign(new Error(`Enter a valid ${method === "gcash" ? "GCash" : "Maya"} mobile number.`), { statusCode: 400 });
    }
    maskedAccount = `${method === "gcash" ? "GCash" : "Maya"} •••• ${digits.slice(-4)}`;
  } else if (method === "bank_transfer") {
    const bankName = String(payload.bankName || "Bank").trim().slice(0, 30);
    if (!referenceInput) {
      throw Object.assign(new Error("Enter your bank transfer reference number."), { statusCode: 400 });
    }
    maskedAccount = `${bankName} Ref ${referenceInput.slice(-6).toUpperCase()}`;
  } else if (method === "cash") {
    maskedAccount = "Pay on Arrival (Cash)";
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    const resRow = db.prepare("SELECT * FROM reservations WHERE id = ?").get(reservationId);
    if (!resRow) throw Object.assign(new Error("Reservation not found."), { statusCode: 404 });
    if (user.role !== "admin" && resRow.user_id !== user.id) {
      throw Object.assign(new Error("You do not have permission to pay for this reservation."), { statusCode: 403 });
    }
    if (["cancelled", "rejected", "completed"].includes(resRow.status)) {
      throw Object.assign(new Error("This reservation can no longer accept payments."), { statusCode: 400 });
    }

    const existingPaid = db.prepare("SELECT id FROM payments WHERE reservation_id = ? AND status = 'paid'").get(reservationId);
    if (existingPaid) {
      throw Object.assign(new Error("This reservation has already been paid."), { statusCode: 409 });
    }

    const listing = formatListing(db.prepare("SELECT * FROM listings WHERE id = ?").get(resRow.listing_id));
    if (listing && listing.supportedMethods.length && !listing.supportedMethods.includes(method)) {
      throw Object.assign(new Error(`${method.replace("_", " ")} is not accepted for this listing.`), { statusCode: 400 });
    }

    let payStatus = "paid";
    let failureReason = "";
    let gatewayRef = referenceInput || makeShortRef("GW");
    let notes = "";

    if (simulateOutcome === "failed") {
      payStatus = "failed";
      failureReason = "Payment declined by gateway (simulated failure). Please retry or choose another method.";
      notes = "Gateway declined transaction.";
    } else if (method === "bank_transfer" || method === "cash") {
      payStatus = "pending";
      notes = method === "cash"
        ? "Scheduled for cash payment on arrival; pending admin verification."
        : "Bank transfer submitted; pending admin verification.";
    } else {
      payStatus = "paid";
      notes = `Paid online via ${method.toUpperCase()}.`;
    }

    const now = new Date().toISOString();
    const payId = makeShortRef("TXN");
    const receiptNo = makeRef("RCP");

    db.prepare(`
      INSERT INTO payments (
        id, reservation_id, user_id, method, amount, currency, status,
        gateway_reference, masked_account, receipt_number, verified_by, verified_at,
        refunded_amount, refunded_at, failure_reason, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'PHP', ?, ?, ?, ?, ?, ?, 0, '', ?, ?, ?, ?)
    `).run(
      payId,
      reservationId,
      resRow.user_id,
      method,
      resRow.total_amount,
      payStatus,
      gatewayRef,
      maskedAccount,
      receiptNo,
      payStatus === "paid" ? user.id : null,
      payStatus === "paid" ? now : "",
      failureReason,
      notes,
      now,
      now
    );

    if (payStatus === "paid") {
      if (listing && listing.autoConfirm) {
        const confNo = resRow.confirmation_number || makeShortRef("CNF");
        db.prepare(`
          UPDATE reservations
          SET status = 'confirmed', confirmation_number = ?, updated_at = ?
          WHERE id = ?
        `).run(confNo, now, reservationId);
        createNotification(
          db,
          resRow.user_id,
          reservationId,
          "Booking Confirmed",
          `Payment ${payId} received. Your booking for ${resRow.listing_title} is confirmed (#${confNo}).`,
          "success"
        );
      } else {
        createNotification(
          db,
          resRow.user_id,
          reservationId,
          "Payment Received — Pending Approval",
          `Payment ${payId} was received. Your booking ${reservationId} is awaiting administrator confirmation.`,
          "info"
        );
      }
    } else if (payStatus === "pending") {
      createNotification(
        db,
        resRow.user_id,
        reservationId,
        "Payment Submitted for Verification",
        `${method === "cash" ? "Cash on arrival" : "Bank transfer"} recorded (${payId}). An administrator will verify and confirm your reservation.`,
        "info"
      );
    } else if (payStatus === "failed") {
      createNotification(
        db,
        resRow.user_id,
        reservationId,
        "Payment Failed",
        `Payment ${payId} for ${resRow.listing_title} failed. Please retry checkout.`,
        "warning"
      );
    }

    db.exec("COMMIT");
    return enrichReservation(db, db.prepare("SELECT * FROM reservations WHERE id = ?").get(reservationId));
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function requestCustomerCancellation(db, user, reservationId, reason) {
  const cleanReason = String(reason || "").trim().slice(0, 400);
  if (!cleanReason || cleanReason.length < 4) {
    throw Object.assign(new Error("Please provide a brief reason for your cancellation."), { statusCode: 400 });
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    const resRow = db.prepare("SELECT * FROM reservations WHERE id = ?").get(reservationId);
    if (!resRow) throw Object.assign(new Error("Reservation not found."), { statusCode: 404 });
    if (user.role !== "admin" && resRow.user_id !== user.id) {
      throw Object.assign(new Error("Forbidden."), { statusCode: 403 });
    }
    if (!["pending", "confirmed"].includes(resRow.status)) {
      throw Object.assign(new Error("Only pending or confirmed reservations can be cancelled."), { statusCode: 400 });
    }
    if (resRow.cancellation_status === "requested") {
      throw Object.assign(new Error("A cancellation request is already pending review."), { statusCode: 409 });
    }

    const now = new Date().toISOString();
    const paidRow = db.prepare(`
      SELECT * FROM payments WHERE reservation_id = ? AND status = 'paid' ORDER BY created_at DESC LIMIT 1
    `).get(reservationId);

    // If no paid transaction yet, auto-cancel immediately and free availability
    if (!paidRow) {
      db.prepare(`
        UPDATE reservations
        SET status = 'cancelled', cancellation_status = 'approved', cancellation_reason = ?,
            cancellation_requested_at = ?, cancelled_at = ?, refund_amount = 0, updated_at = ?
        WHERE id = ?
      `).run(cleanReason, now, now, now, reservationId);

      db.prepare(`
        INSERT INTO cancellation_logs (reservation_id, user_id, action, reason, refund_amount, actor_id, created_at)
        VALUES (?, ?, 'auto_cancelled', ?, 0, ?, ?)
      `).run(reservationId, resRow.user_id, cleanReason, user.id, now);

      createNotification(
        db,
        resRow.user_id,
        reservationId,
        "Reservation Cancelled",
        `Unpaid reservation ${reservationId} (${resRow.listing_title}) has been cancelled and availability updated.`,
        "info"
      );
    } else {
      // Paid booking: submit cancellation request for admin approval & refund processing
      db.prepare(`
        UPDATE reservations
        SET cancellation_status = 'requested', cancellation_reason = ?, cancellation_requested_at = ?, updated_at = ?
        WHERE id = ?
      `).run(cleanReason, now, now, reservationId);

      db.prepare(`
        INSERT INTO cancellation_logs (reservation_id, user_id, action, reason, refund_amount, actor_id, created_at)
        VALUES (?, ?, 'requested', ?, 0, ?, ?)
      `).run(reservationId, resRow.user_id, cleanReason, user.id, now);

      createNotification(
        db,
        resRow.user_id,
        reservationId,
        "Cancellation Request Submitted",
        `Your cancellation request for ${reservationId} has been received and is pending administrator review.`,
        "info"
      );
    }

    db.exec("COMMIT");
    return enrichReservation(db, db.prepare("SELECT * FROM reservations WHERE id = ?").get(reservationId));
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function adminDecideCancellation(db, adminUser, reservationId, decision, adminNotes) {
  if (!["approve", "reject"].includes(decision)) {
    throw Object.assign(new Error("Decision must be 'approve' or 'reject'."), { statusCode: 400 });
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    const resRow = db.prepare("SELECT * FROM reservations WHERE id = ?").get(reservationId);
    if (!resRow) throw Object.assign(new Error("Reservation not found."), { statusCode: 404 });
    if (!["pending", "confirmed"].includes(resRow.status)) {
      throw Object.assign(new Error("Reservation is already finalized."), { statusCode: 400 });
    }

    const now = new Date().toISOString();
    const notes = String(adminNotes || "").trim().slice(0, 400);

    if (decision === "approve") {
      const listing = formatListing(db.prepare("SELECT * FROM listings WHERE id = ?").get(resRow.listing_id));
      const paidPayments = db.prepare("SELECT * FROM payments WHERE reservation_id = ? AND status = 'paid'").all(reservationId);
      const paidTotal = paidPayments.reduce((s, p) => s + p.amount, 0);
      const policyOutcome = computeCancellationOutcome(listing, { ...resRow, _paidAmount: paidTotal });
      const refundAmount = policyOutcome.refundAmount;

      db.prepare(`
        UPDATE reservations
        SET status = 'cancelled', cancellation_status = 'approved', cancelled_at = ?,
            refund_amount = ?, admin_notes = ?, updated_at = ?
        WHERE id = ?
      `).run(now, refundAmount, notes || policyOutcome.policyNote, now, reservationId);

      if (paidPayments.length > 0 && refundAmount > 0) {
        let remainingToRefund = refundAmount;
        for (const p of paidPayments) {
          if (remainingToRefund <= 0) break;
          const part = Math.min(p.amount, remainingToRefund);
          remainingToRefund -= part;
          db.prepare(`
            UPDATE payments
            SET status = 'refunded', refunded_amount = ?, refunded_at = ?,
                notes = ?, updated_at = ?
            WHERE id = ?
          `).run(part, now, `Refunded under ${policyOutcome.policy} policy (${policyOutcome.refundPercent}%).`, now, p.id);
        }
      }

      db.prepare(`
        INSERT INTO cancellation_logs (reservation_id, user_id, action, reason, refund_amount, actor_id, created_at)
        VALUES (?, ?, 'approved', ?, ?, ?, ?)
      `).run(reservationId, resRow.user_id, notes || resRow.cancellation_reason, refundAmount, adminUser.id, now);

      createNotification(
        db,
        resRow.user_id,
        reservationId,
        "Cancellation Approved",
        refundAmount > 0
          ? `Reservation ${reservationId} was cancelled. A refund of PHP ${refundAmount.toLocaleString("en-PH")} has been processed.`
          : `Reservation ${reservationId} was cancelled according to the cancellation policy.`,
        "info"
      );
    } else {
      db.prepare(`
        UPDATE reservations
        SET cancellation_status = 'rejected', admin_notes = ?, updated_at = ?
        WHERE id = ?
      `).run(notes || "Cancellation request declined per listing policy.", now, reservationId);

      db.prepare(`
        INSERT INTO cancellation_logs (reservation_id, user_id, action, reason, refund_amount, actor_id, created_at)
        VALUES (?, ?, 'rejected', ?, 0, ?, ?)
      `).run(reservationId, resRow.user_id, notes || "Declined by administrator", adminUser.id, now);

      createNotification(
        db,
        resRow.user_id,
        reservationId,
        "Cancellation Request Declined",
        `Your cancellation request for ${reservationId} was declined.${notes ? " Note: " + notes : ""}`,
        "warning"
      );
    }

    db.exec("COMMIT");
    return enrichReservation(db, db.prepare("SELECT * FROM reservations WHERE id = ?").get(reservationId));
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

module.exports = {
  formatDestination,
  formatListing,
  formatPayment,
  getListingAvailability,
  calculatePricing,
  computeCancellationOutcome,
  createNotification,
  enrichReservation,
  createReservation,
  processPayment,
  requestCustomerCancellation,
  adminDecideCancellation
};
