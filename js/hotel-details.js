/* ODYSSEY - Booking.com-inspired listing details, live availability check, and integrated reservation creation. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var root = document.getElementById("hotel-detail-root");
  if (!root) return;

  var query = O.query();
  var listingId = query.get("id");

  function localDateString(date) {
    var offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
  }

  function validIso(value, fallback) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
    var d = new Date(value + "T00:00:00");
    return Number.isNaN(d.getTime()) ? fallback : value;
  }

  var today = new Date();
  var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  var dayAfter = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3);
  var defaultIn = validIso(query.get("checkin"), localDateString(tomorrow));
  var defaultOut = validIso(query.get("checkout"), localDateString(dayAfter));
  if (defaultOut <= defaultIn) defaultOut = localDateString(dayAfter);

  async function init() {
    if (!listingId) {
      renderMissing();
      return;
    }

    var session = await O.auth.getSession();
    var user = session && session.user ? session.user : null;

    var data;
    try {
      data = await O.api.get("/api/listings/" + encodeURIComponent(listingId) +
        "?checkin=" + encodeURIComponent(defaultIn) +
        "&checkout=" + encodeURIComponent(defaultOut));
    } catch {
      renderMissing();
      return;
    }

    var item = data.listing;
    var avail = data.availability;
    document.title = item.title + " | Odyssey";

    var backURL = O.root + "pages/hotels.html";
    if (query.get("destination")) {
      backURL += "?destination=" + encodeURIComponent(query.get("destination"));
    }

    var isStay = item.kind === "accommodation";
    var slots = item.timeSlots && item.timeSlots.length ? item.timeSlots : [];
    var initialGuests = Math.max(1, Math.min(item.maxGuests || 6, Number(query.get("guests")) || 2));
    var guestOptions = "";
    for (var g = 1; g <= (item.maxGuests || 6); g++) {
      guestOptions += '<option value="' + g + '"' + (g === initialGuests ? " selected" : "") + ">" + g + (g === 1 ? " guest" : " guests") + "</option>";
    }

    var unitOptions = "";
    if (isStay) {
      var maxUnits = Math.min(3, item.totalUnits || 3);
      for (var u = 1; u <= maxUnits; u++) {
        unitOptions += '<option value="' + u + '">' + u + (u === 1 ? " room" : " rooms") + "</option>";
      }
    }

    var slotOptions = slots.map(function (s) {
      return '<option value="' + O.esc(s) + '">' + O.esc(s) + "</option>";
    }).join("");

    var featureIcons = ["bx-check-circle", "bx-map", "bx-shield-quarter", "bx-sun"];
    var features = (item.amenities || []).map(function (label, idx) {
      return '<li><i class="bx ' + featureIcons[idx % featureIcons.length] + '" aria-hidden="true"></i> ' + O.esc(label) + "</li>";
    }).join("");

    var methodsHTML = (item.supportedMethods || []).map(function (m) {
      return '<span class="bk-method-chip">' + O.esc(O.methodLabel(m)) + "</span>";
    }).join("");

    var mapContent = Number.isFinite(item.lat) && Number.isFinite(item.lng)
      ? '<iframe src="https://maps.google.com/maps?q=' + encodeURIComponent(item.lat + "," + item.lng) +
        '&amp;z=15&amp;output=embed" title="Map showing ' + O.esc(item.title) +
        '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>'
      : '<p class="hotel-map-unavailable">Map coordinates unavailable.</p>';

    var policyText = item.cancellationPolicy === "flexible"
      ? "Free cancellation (" + item.refundPercent + "% refund) up to " + item.cancellationHours + " hours before check-in/start; 50% refund inside " + item.cancellationHours + " hours."
      : item.cancellationPolicy === "moderate"
        ? item.refundPercent + "% refund when cancelled at least " + item.cancellationHours + " hours before start."
        : "Strict non-refundable rate once payment is confirmed.";

    root.innerHTML = [
      '<div class="container hotel-detail-page">',
      '  <nav class="hotel-detail-crumbs" aria-label="Breadcrumb">',
      '    <a href="' + O.esc(backURL) + '"><i class="bx bx-left-arrow-alt" aria-hidden="true"></i> Back to Stays &amp; Tours</a>',
      '    <span aria-hidden="true">/</span><span>' + O.esc(item.title) + "</span>",
      "  </nav>",
      '  <div class="bk-steps" aria-label="Booking progress">',
      '    <span class="is-active"><strong>1</strong> Select Dates &amp; Guests</span>',
      '    <span><strong>2</strong> Review &amp; Payment</span>',
      '    <span><strong>3</strong> Confirmation &amp; Receipt</span>',
      "  </div>",
      '  <div class="hotel-detail-layout bk-detail-layout">',
      '    <div class="hotel-detail-main">',
      '      <figure class="hotel-detail-gallery">',
      '        <img src="' + O.esc(O.root + item.photo) + '" width="678" height="452" alt="' + O.esc(item.photoAlt || item.title) + '">',
      '        <figcaption>' + O.esc(item.photoCredit || "Odyssey") + " · " + O.esc(item.typeLabel) + "</figcaption>",
      "      </figure>",
      '      <header class="hotel-detail-heading">',
      '        <p class="hotel-detail-type">' + O.esc(item.typeLabel) + " · " + (item.autoConfirm ? "INSTANT CONFIRMATION" : "MANUAL APPROVAL REQUIRED") + "</p>",
      "        <h1>" + O.esc(item.title) + "</h1>",
      '        <p class="hotel-detail-location"><i class="bx bx-map-pin" aria-hidden="true"></i> ' + O.esc(item.area) +
        ' <span>·</span> <i class="bx bxs-star" aria-hidden="true"></i> ' + Number(item.rating).toFixed(1) + " (" + item.reviewCount + " reviews)</p>",
      '        <p class="hotel-detail-description">' + O.esc(item.description) + "</p>",
      "      </header>",
      '      <section class="hotel-feature-panel" aria-labelledby="avail-title">',
      '        <div class="bk-panel-head"><h2 id="avail-title">Live Availability &amp; Schedule</h2><span class="bk-live-pill" id="live-avail-badge">Checking...</span></div>',
      '        <div id="live-avail-body" class="bk-avail-grid"></div>',
      "      </section>",
      '      <section class="hotel-feature-panel" style="margin-top:14px" aria-labelledby="hotel-features-title">',
      '        <h2 id="hotel-features-title">Included Highlights &amp; Amenities</h2>',
      '        <ul class="hotel-feature-list">' + features + "</ul>",
      "      </section>",
      '      <section class="hotel-rules-panel" aria-labelledby="hotel-rules-title">',
      '        <h2 id="hotel-rules-title">Cancellation Policy &amp; Payment Options</h2>',
      "        <p><strong>Policy (" + O.esc(item.cancellationPolicy.toUpperCase()) + "):</strong> " + O.esc(policyText) + "</p>",
      '        <div class="bk-methods-list">' + methodsHTML + "</div>",
      "      </section>",
      '      <section class="hotel-map-panel" style="margin-top:14px" aria-labelledby="hotel-map-title">',
      '        <div class="hotel-map-heading"><div><h2 id="hotel-map-title">Location on Map</h2><p>' + O.esc(item.area) + "</p></div><span>CEBU, PH</span></div>",
      '        <div class="hotel-map-frame">' + mapContent + "</div>",
      "      </section>",
      "    </div>",
      '    <aside class="hotel-booking-panel" aria-labelledby="hotel-booking-title">',
      '      <p class="bk-panel-kicker">' + (isStay ? "RESERVE YOUR STAY" : "RESERVE YOUR SLOT") + "</p>",
      '      <h2 id="hotel-booking-title">' + O.formatMoney(item.price) + " <small>/ " + O.esc(item.pricingUnit) + "</small></h2>",
      '      <form class="hotel-booking-form" id="hotel-booking-form">',
      isStay
        ? '        <label for="detail-checkin">Check-in<input id="detail-checkin" name="checkin" type="date" required></label>' +
          '        <label for="detail-checkout">Check-out<input id="detail-checkout" name="checkout" type="date" required></label>' +
          '        <label for="detail-units">Rooms<select id="detail-units" name="units">' + unitOptions + "</select></label>"
        : '        <label for="detail-checkin">Activity Date<input id="detail-checkin" name="checkin" type="date" required></label>' +
          '        <label for="detail-slot">Time Slot<select id="detail-slot" name="timeSlot">' + slotOptions + "</select></label>",
      '        <label for="detail-guests">Guests<select id="detail-guests" name="guests">' + guestOptions + "</select></label>",
      '        <label for="detail-guest-name" class="od-span-2">Lead Guest Full Name<input id="detail-guest-name" name="guestName" type="text" maxlength="100" required></label>',
      '        <label for="detail-guest-email">Email<input id="detail-guest-email" name="guestEmail" type="email" maxlength="254" required></label>',
      '        <label for="detail-guest-phone">Phone<input id="detail-guest-phone" name="guestPhone" type="tel" maxlength="32" required></label>',
      '        <label for="detail-requests" class="od-span-2">Special Requests (optional)<input id="detail-requests" name="specialRequests" type="text" maxlength="300" placeholder="Early check-in, dietary notes, pick-up point..."></label>',
      "      </form>",
      '      <div class="hotel-price-breakdown" aria-live="polite">',
      "        <h2>Price Summary</h2>",
      '        <p><span id="bk-subtotal-label">Subtotal</span><strong id="hotel-lodging-total"></strong></p>',
      '        <p><span>Platform service fee (10%)</span><strong id="hotel-service-fee"></strong></p>',
      '        <p><span>Local tourism tax (5%)</span><strong id="hotel-tax-total"></strong></p>',
      '        <p class="hotel-estimated-total"><span>Total Amount</span><strong id="hotel-total"></strong></p>',
      "      </div>",
      '      <p class="hotel-booking-status" id="hotel-booking-status" role="status"></p>',
      user
        ? '      <button class="hotel-book-now" id="hotel-book-now" type="submit" form="hotel-booking-form">CONTINUE TO PAYMENT <i class="bx bx-right-arrow-alt" aria-hidden="true"></i></button>'
        : '      <a class="hotel-book-now bk-login-cta" id="bk-login-cta" href="' + O.esc(O.auth.loginRedirectURL()) + '">SIGN IN TO RESERVE &amp; PAY <i class="bx bx-log-in" aria-hidden="true"></i></a>',
      '      <p class="hotel-external-note">' + (item.autoConfirm ? "Instant confirmation upon successful online payment." : "Subject to operator confirmation after payment.") + "</p>",
      "    </aside>",
      "  </div>",
      "</div>"
    ].join("\n");

    var checkinEl = document.getElementById("detail-checkin");
    var checkoutEl = document.getElementById("detail-checkout");
    var slotEl = document.getElementById("detail-slot");
    var unitsEl = document.getElementById("detail-units");
    var guestsEl = document.getElementById("detail-guests");
    var nameEl = document.getElementById("detail-guest-name");
    var emailEl = document.getElementById("detail-guest-email");
    var phoneEl = document.getElementById("detail-guest-phone");
    var reqEl = document.getElementById("detail-requests");
    var statusEl = document.getElementById("hotel-booking-status");
    var form = document.getElementById("hotel-booking-form");

    checkinEl.min = localDateString(today);
    checkinEl.value = defaultIn >= checkinEl.min ? defaultIn : localDateString(tomorrow);
    if (checkoutEl) {
      var minOut = new Date(checkinEl.value + "T00:00:00");
      minOut.setDate(minOut.getDate() + 1);
      checkoutEl.min = localDateString(minOut);
      checkoutEl.value = defaultOut > checkinEl.value ? defaultOut : checkoutEl.min;
    }

    if (user) {
      nameEl.value = user.name || "";
      emailEl.value = user.email || "";
      phoneEl.value = user.phone || "";
    }

    function updatePricing() {
      var g = Number(guestsEl.value) || 1;
      var u = unitsEl ? Number(unitsEl.value) || 1 : 1;
      var qty = 1;
      if (isStay) {
        var d1 = new Date(checkinEl.value + "T00:00:00");
        var d2 = new Date(checkoutEl.value + "T00:00:00");
        qty = Math.round((d2 - d1) / 86400000);
        if (!Number.isFinite(qty) || qty < 1) qty = 0;
        document.getElementById("bk-subtotal-label").textContent =
          u + (u === 1 ? " room" : " rooms") + " × " + qty + (qty === 1 ? " night" : " nights");
      } else {
        qty = item.pricingUnit === "group" ? 1 : g;
        document.getElementById("bk-subtotal-label").textContent =
          item.pricingUnit === "group" ? "Private group rate" : g + (g === 1 ? " participant" : " participants");
      }
      var subtotal = isStay ? item.price * qty * u : item.price * qty;
      var fee = Math.round(subtotal * 0.1);
      var tax = Math.round(subtotal * 0.05);
      document.getElementById("hotel-lodging-total").textContent = O.formatMoney(subtotal);
      document.getElementById("hotel-service-fee").textContent = O.formatMoney(fee);
      document.getElementById("hotel-tax-total").textContent = O.formatMoney(tax);
      document.getElementById("hotel-total").textContent = O.formatMoney(subtotal + fee + tax);
    }

    async function refreshAvailability() {
      var url = "/api/listings/" + encodeURIComponent(item.id) + "/availability?checkin=" + encodeURIComponent(checkinEl.value);
      if (checkoutEl) url += "&checkout=" + encodeURIComponent(checkoutEl.value);
      if (slotEl) url += "&timeSlot=" + encodeURIComponent(slotEl.value);
      try {
        var res = await O.api.get(url);
        var a = res.availability;
        var badge = document.getElementById("live-avail-badge");
        var body = document.getElementById("live-avail-body");
        badge.textContent = a.availableUnits > 0
          ? a.availableUnits + (isStay ? " rooms left" : " slots left")
          : "Sold out";
        badge.className = "bk-live-pill " + (a.availableUnits > 0 ? "is-ok" : "is-full");

        if (isStay) {
          body.innerHTML = "<p><strong>" + a.availableUnits + "</strong> of " + a.totalUnits + " rooms open between " +
            O.formatDate(checkinEl.value) + " and " + O.formatDate(checkoutEl.value) + ".</p>";
        } else {
          body.innerHTML = (a.slots || []).map(function (s) {
            return '<div class="bk-slot-card ' + (slotEl && slotEl.value === s.slot ? "is-selected" : "") + '">' +
              "<strong>" + O.esc(s.slot) + "</strong>" +
              "<span>" + (s.availableUnits > 0 ? s.availableUnits + " of " + a.totalUnits + " spots open" : "Full") + "</span>" +
              "</div>";
          }).join("");
        }
      } catch {
        // ignore transient error
      }
    }

    checkinEl.addEventListener("change", function () {
      if (checkoutEl) {
        var nextDay = new Date(checkinEl.value + "T00:00:00");
        nextDay.setDate(nextDay.getDate() + 1);
        checkoutEl.min = localDateString(nextDay);
        if (checkoutEl.value < checkoutEl.min) checkoutEl.value = checkoutEl.min;
      }
      updatePricing();
      refreshAvailability();
    });
    if (checkoutEl) {
      checkoutEl.addEventListener("change", function () {
        updatePricing();
        refreshAvailability();
      });
    }
    if (slotEl) slotEl.addEventListener("change", refreshAvailability);
    if (unitsEl) unitsEl.addEventListener("change", updatePricing);
    guestsEl.addEventListener("change", updatePricing);

    updatePricing();
    refreshAvailability();

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!user) {
        window.location.href = O.auth.loginRedirectURL();
        return;
      }
      statusEl.textContent = "";
      var btn = document.getElementById("hotel-book-now");
      if (btn) btn.disabled = true;
      try {
        var created = await O.api.post("/api/reservations", {
          listingId: item.id,
          checkinDate: checkinEl.value,
          checkoutDate: checkoutEl ? checkoutEl.value : checkinEl.value,
          timeSlot: slotEl ? slotEl.value : "",
          unitsBooked: unitsEl ? Number(unitsEl.value) : 1,
          guests: Number(guestsEl.value),
          guestName: nameEl.value.trim(),
          guestEmail: emailEl.value.trim(),
          guestPhone: phoneEl.value.trim(),
          specialRequests: reqEl.value.trim()
        });
        window.location.href = "checkout.html?reservationId=" + encodeURIComponent(created.reservation.id);
      } catch (err) {
        statusEl.textContent = err.message || "Could not create reservation.";
        statusEl.setAttribute("role", "alert");
        if (btn) btn.disabled = false;
      }
    });
  }

  function renderMissing() {
    root.innerHTML = [
      '<div class="container hotel-detail-missing">',
      '  <h1 class="ed">LISTING NOT FOUND</h1>',
      "  <p>We could not find that stay or experience. Browse available Cebu listings instead.</p>",
      '  <a class="btn" href="hotels.html">BACK TO STAYS &amp; TOURS <span class="arr" aria-hidden="true"></span></a>',
      "</div>"
    ].join("\n");
  }

  init();
})();
