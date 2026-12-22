/* ODYSSEY - verified property details and browser-local reservations. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var root = document.getElementById("hotel-detail-root");
  if (!root) return;

  var query = O.query();
  var hotel = (window.HOTELS || []).filter(function (item) {
    return item.id === query.get("id");
  })[0];

  if (!hotel) {
    root.innerHTML = [
      '<div class="container hotel-detail-missing">',
      '  <h1 class="ed">STAY NOT FOUND</h1>',
      "  <p>We could not find that stay. Browse the available listings instead.</p>",
      '  <a class="btn" href="hotels.html">BACK TO STAYS <span class="arr" aria-hidden="true"></span></a>',
      "</div>"
    ].join("\n");
    return;
  }

  document.title = hotel.name + " | Odyssey";
  var meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", "View property details and a sample stay estimate for " + hotel.name + " in " + hotel.area + ".");

  function dateValue(value, fallback) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
    var date = new Date(value + "T00:00:00");
    return Number.isNaN(date.getTime()) ? fallback : value;
  }

  function localDateString(date) {
    var offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
  }

  var today = new Date();
  var firstDefault = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  var secondDefault = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3);
  var checkinValue = dateValue(query.get("checkin"), localDateString(firstDefault));
  var checkoutValue = dateValue(query.get("checkout"), localDateString(secondDefault));
  var guestValue = String(Math.max(1, Math.min(5, Number(query.get("guests")) || 2)));
  var photoPath = O.root + hotel.photo;
  var backURL = O.root + "pages/hotels.html";
  if (query.get("destination")) {
    backURL += "?destination=" + encodeURIComponent(query.get("destination"));
  }

  var featureLabels = {
    beach: "Coastal setting",
    nature: "Nature setting",
    family: "Family-friendly style",
    pool: "Pool access",
    boutique: "Boutique style",
    city: "City location",
    budget: "Value-oriented"
  };
  var featureIcons = ["bx-wifi", "bx-map", "bx-home", "bx-leaf"];
  var featureItems = hotel.amenities && hotel.amenities.length
    ? hotel.amenities
    : hotel.tags.map(function (tag) { return featureLabels[tag] || tag; });
  var features = featureItems.map(function (label, index) {
    return '<li><i class="bx ' + featureIcons[index % featureIcons.length] + '" aria-hidden="true"></i> ' + O.esc(label) + "</li>";
  }).join("");
  var photoCredit = 'Photo: <a href="' + O.esc(hotel.photoSource) +
    '" target="_blank" rel="noopener noreferrer">' + O.esc(hotel.photoCredit) +
    '</a> (' + O.esc(hotel.photoDate) + ') · <a href="' + O.esc(hotel.photoLicenseUrl) +
    '" target="_blank" rel="noopener noreferrer">' + O.esc(hotel.photoLicense) + "</a>";
  var propertyLink = hotel.propertySource
    ? '<p class="hotel-property-source"><a href="' + O.esc(hotel.propertySource) +
      '" target="_blank" rel="noopener noreferrer">' + O.esc(hotel.propertySourceLabel) +
      ' <i class="bx bx-link-external" aria-hidden="true"></i></a></p>'
    : "";
  var mapContent = Number.isFinite(hotel.lat) && Number.isFinite(hotel.lng)
    ? '<iframe src="https://maps.google.com/maps?q=' + encodeURIComponent(hotel.lat + "," + hotel.lng) +
      '&amp;z=15&amp;output=embed" title="Google Map showing ' + O.esc(hotel.name) +
      '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>'
    : '<p class="hotel-map-unavailable">A map location is not available for this property yet.</p>';

  root.innerHTML = [
    '<div class="container hotel-detail-page">',
    '  <nav class="hotel-detail-crumbs" aria-label="Breadcrumb">',
    '    <a href="' + O.esc(backURL) + '"><i class="bx bx-left-arrow-alt" aria-hidden="true"></i> Back to Stays</a>',
    '    <span aria-hidden="true">/</span><span>Stay details &amp; estimate</span>',
    "  </nav>",
    '  <div class="hotel-detail-layout">',
    '    <aside class="hotel-booking-panel" aria-labelledby="hotel-booking-title">',
    '      <h1 id="hotel-booking-title">A stay shaped around your journey</h1>',
    '      <p class="hotel-booking-intro">Choose your stay dates and enter the lead guest details for ' + O.esc(hotel.name) + ".</p>",
    '      <form class="hotel-booking-form" id="hotel-booking-form">',
    '        <label for="detail-checkin">Check-in<input id="detail-checkin" name="checkin" type="date" required></label>',
    '        <label for="detail-checkout">Check-out<input id="detail-checkout" name="checkout" type="date" required></label>',
    '        <label for="detail-guests">Guests<select id="detail-guests" name="guests"><option value="1">1 guest</option><option value="2">2 guests</option><option value="3">3 guests</option><option value="4">4 guests</option><option value="5">5+ guests</option></select></label>',
    '        <label for="detail-guest-name">Lead guest<input id="detail-guest-name" name="guestName" type="text" autocomplete="name" maxlength="100" required></label>',
    '        <label for="detail-guest-email">Email<input id="detail-guest-email" name="guestEmail" type="email" autocomplete="email" maxlength="254" required></label>',
    '        <label for="detail-guest-phone">Phone<input id="detail-guest-phone" name="guestPhone" type="tel" autocomplete="tel" maxlength="32" required></label>',
    '        <label class="hotel-booking-consent" for="detail-local-consent"><input id="detail-local-consent" name="localConsent" type="checkbox" required><span>I understand this reservation is saved on this browser and is not submitted to the hotel.</span></label>',
    "      </form>",
    '      <div class="hotel-booking-stay">',
    '        <img src="' + O.esc(photoPath) + '" width="678" height="452" alt="' + O.esc(hotel.photoAlt) + '">',
    '        <div><strong>' + O.esc(hotel.name) + '</strong><span>' + O.esc(hotel.type) + "</span></div>",
    "      </div>",
    '      <div class="hotel-price-breakdown" aria-live="polite">',
    '        <h2>Estimated price</h2>',
    '        <p><span>Lodging <span id="hotel-night-count"></span></span><strong id="hotel-lodging-total"></strong></p>',
    '        <p><span>Estimated service fee (10%)</span><strong id="hotel-service-fee"></strong></p>',
    '        <p class="hotel-estimated-total"><span>Estimated total</span><strong id="hotel-total"></strong></p>',
    "      </div>",
    '      <p class="hotel-price-note">Illustrative estimate only. Actual rates, taxes, fees, and availability must be confirmed with the provider.</p>',
    '      <a class="hotel-continue" id="hotel-continue" href="#" target="_blank" rel="noopener noreferrer">CHECK AVAILABILITY <i class="bx bx-right-arrow-alt" aria-hidden="true"></i></a>',
    '      <p class="hotel-external-note">Opens an external search. Bookings must be made with the provider.</p>',
    '      <button class="hotel-book-now" id="hotel-book-now" type="submit" form="hotel-booking-form">BOOK HOTEL</button>',
    '      <p class="hotel-external-note">This saves your reservation details in this browser only. The hotel is not notified, no room is confirmed, and no payment is collected.</p>',
    '      <p class="hotel-booking-status" id="hotel-booking-status" role="status"></p>',
    '      <a class="hotel-reservations-link hotel-reservations-link--detail" href="' + O.esc(O.root + "pages/reservations.html") + '"><i class="bx bx-calendar-check" aria-hidden="true"></i> VIEW MY RESERVATIONS</a>',
    "    </aside>",
    '    <div class="hotel-detail-main">',
    '      <figure class="hotel-detail-gallery">',
    '        <img src="' + O.esc(photoPath) + '" width="678" height="452" alt="' + O.esc(hotel.photoAlt) + '">',
    '        <figcaption>' + photoCredit + "</figcaption>",
    "      </figure>",
    '      <header class="hotel-detail-heading">',
    '        <p class="hotel-detail-type">' + O.esc(hotel.type) + ' <span>· SAMPLE PRICE &amp; SCORE</span></p>',
    '        <h2>' + O.esc(hotel.name) + "</h2>",
    '        <p class="hotel-detail-location"><i class="bx bx-map-pin" aria-hidden="true"></i> ' + O.esc(hotel.area) + ' <span>·</span> <i class="bx bxs-star" aria-hidden="true"></i> ' + hotel.rating.toFixed(1) + " sample rating</p>",
    '        <p class="hotel-detail-description">' + O.esc(hotel.description) + "</p>",
    propertyLink,
    "      </header>",
    '      <section class="hotel-map-panel" aria-labelledby="hotel-map-title">',
    '        <div class="hotel-map-heading"><div><h2 id="hotel-map-title">Hotel location</h2><p>Explore ' + O.esc(hotel.name) + " on the map.</p></div><span>GOOGLE MAPS</span></div>",
    '        <div class="hotel-map-frame">' + mapContent + "</div>",
    "      </section>",
    '      <section class="hotel-feature-panel" aria-labelledby="hotel-features-title">',
    '        <h2 id="hotel-features-title">Property details</h2>',
    '        <ul class="hotel-feature-list">' + features + "</ul>",
    "      </section>",
    '      <section class="hotel-rules-panel" aria-labelledby="hotel-rules-title">',
    '        <h2 id="hotel-rules-title">Booking information</h2>',
    '        <p>The property name, location, and credited photo identify the listed hotel. Prices and scores are illustrative, not live inventory. Creating or cancelling a reservation only updates this browser; it does not reserve or cancel a room. Confirm current rates, availability, and terms directly with the provider.</p>',
    '        <a id="hotel-provider-link" href="' + O.esc(O.hotelSearchURL(hotel, checkinValue, checkoutValue, guestValue)) + '" target="_blank" rel="noopener noreferrer">Review provider options <i class="bx bx-link-external" aria-hidden="true"></i></a>',
    "      </section>",
    "    </div>",
    "  </div>",
    "</div>"
  ].join("\n");

  var checkin = document.getElementById("detail-checkin");
  var checkout = document.getElementById("detail-checkout");
  var guestSelect = document.getElementById("detail-guests");
  var guestName = document.getElementById("detail-guest-name");
  var guestEmail = document.getElementById("detail-guest-email");
  var guestPhone = document.getElementById("detail-guest-phone");
  var bookingForm = document.getElementById("hotel-booking-form");
  var status = document.getElementById("hotel-booking-status");
  var continueLink = document.getElementById("hotel-continue");
  var providerLink = document.getElementById("hotel-provider-link");
  var AUTH_SESSION_KEY = "odyssey.auth-session.v1";
  var BOOKING_DRAFT_KEY = "odyssey.hotel-booking-draft.v1";
  function getSignedInUser() {
    try {
      var user = JSON.parse(localStorage.getItem(AUTH_SESSION_KEY) || "null");
      return user && typeof user.email === "string" && user.email ? user : null;
    } catch (error) {
      return null;
    }
  }

  function restoreBookingDraft() {
    try {
      var draft = JSON.parse(sessionStorage.getItem(BOOKING_DRAFT_KEY) || "null");
      if (!draft || draft.hotelId !== hotel.id) return;
      checkin.value = dateValue(draft.checkin, checkin.value);
      checkout.value = dateValue(draft.checkout, checkout.value);
      guestSelect.value = String(Math.max(1, Math.min(5, Number(draft.guests) || Number(guestSelect.value))));
      guestName.value = String(draft.name || "").slice(0, 100);
      guestEmail.value = String(draft.email || "").slice(0, 254);
      guestPhone.value = String(draft.phone || "").slice(0, 32);
      var consent = document.getElementById("detail-local-consent");
      if (consent) consent.checked = Boolean(draft.consent);
      sessionStorage.removeItem(BOOKING_DRAFT_KEY);
    } catch (error) {
      // Ignore unavailable or malformed browser storage and keep the form usable.
    }
  }

  checkin.min = localDateString(today);
  checkin.value = checkinValue;
  checkout.value = checkoutValue > checkinValue ? checkoutValue : localDateString(secondDefault);
  guestSelect.value = guestValue;
  var signedInUser = getSignedInUser();
  if (signedInUser) {
    if (!guestName.value) guestName.value = signedInUser.displayName || signedInUser.email.split("@")[0];
    if (!guestEmail.value) guestEmail.value = signedInUser.email;
  }
  restoreBookingDraft();

  function formatMoney(amount) {
    return "PHP " + amount.toLocaleString("en-PH");
  }

  function formatDate(value) {
    return new Date(value + "T00:00:00").toLocaleDateString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  function updateEstimate() {
    var first = new Date(checkin.value + "T00:00:00");
    var last = new Date(checkout.value + "T00:00:00");
    var count = Math.round((last - first) / 86400000);
    if (!Number.isFinite(count) || count < 1) {
      status.textContent = "Choose a check-out date after check-in to update the estimate.";
      checkout.setCustomValidity("Check-out must be after check-in.");
      continueLink.removeAttribute("href");
      continueLink.setAttribute("aria-disabled", "true");
      providerLink.removeAttribute("href");
      providerLink.setAttribute("aria-disabled", "true");
      return;
    }
    checkout.setCustomValidity("");
    status.setAttribute("role", "status");
    status.textContent = "";
    var lodging = hotel.price * count;
    var service = Math.round(lodging * 0.1);
    document.getElementById("hotel-night-count").textContent = " · " + count + (count === 1 ? " night" : " nights");
    document.getElementById("hotel-lodging-total").textContent = formatMoney(lodging);
    document.getElementById("hotel-service-fee").textContent = formatMoney(service);
    document.getElementById("hotel-total").textContent = formatMoney(lodging + service);
    var searchURL = O.hotelSearchURL(hotel, checkin.value, checkout.value, guestSelect.value);
    continueLink.href = searchURL;
    continueLink.removeAttribute("aria-disabled");
    providerLink.href = searchURL;
    providerLink.removeAttribute("aria-disabled");
  }

  checkin.addEventListener("change", function () {
    var minCheckout = new Date(checkin.value + "T00:00:00");
    minCheckout.setDate(minCheckout.getDate() + 1);
    checkout.min = localDateString(minCheckout);
    if (checkout.value < checkout.min) checkout.value = checkout.min;
    updateEstimate();
  });
  checkout.addEventListener("change", updateEstimate);
  guestSelect.addEventListener("change", updateEstimate);
  updateEstimate();

  bookingForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var signedInUser = getSignedInUser();
    if (!signedInUser) {
      try {
        sessionStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify({
          hotelId: hotel.id,
          checkin: checkin.value,
          checkout: checkout.value,
          guests: guestSelect.value,
          name: guestName.value.trim(),
          email: guestEmail.value.trim(),
          phone: guestPhone.value.trim(),
          consent: document.getElementById("detail-local-consent").checked
        }));
      } catch (error) {
        // Sign-in still works if storage is unavailable; the guest can re-enter the details.
      }
      var returnTo = window.location.pathname + window.location.search + window.location.hash;
      var signInURL = O.root + "pages/auth/sign-in.html?redirect=" + encodeURIComponent(returnTo);
      O.openModal([
        '<section class="hotel-review-dialog" aria-labelledby="hotel-signin-required-title">',
        '  <p class="hotel-review-eyebrow">SIGN IN REQUIRED</p>',
        '  <h2 id="hotel-signin-required-title">Sign in to book this stay</h2>',
        '  <p class="hotel-review-disclosure">Sign in before continuing with your reservation. We’ll return you to ' + O.esc(hotel.name) + ' afterward.</p>',
        '  <div class="hotel-review-actions">',
        '    <button class="hotel-review-edit" type="button" data-close>KEEP BROWSING</button>',
        '    <a class="hotel-review-confirm" href="' + O.esc(signInURL) + '">SIGN IN TO CONTINUE</a>',
        '  </div>',
        '</section>'
      ].join("\n"), { className: "hotel-booking-review-modal", label: "Sign in required to book" });
      return;
    }
    if (checkout.value <= checkin.value) {
      checkout.setCustomValidity("Check-out must be after check-in.");
      checkout.reportValidity();
      checkout.setCustomValidity("");
      return;
    }

    var nightCount = Math.round((new Date(checkout.value + "T00:00:00") - new Date(checkin.value + "T00:00:00")) / 86400000);
    var lodging = hotel.price * nightCount;
    var service = Math.round(lodging * 0.1);
    var guest = {
      name: guestName.value.trim(),
      email: guestEmail.value.trim(),
      phone: guestPhone.value.trim()
    };
    var review = O.openModal([
      '<section class="hotel-review-dialog" aria-labelledby="hotel-review-title">',
      '  <p class="hotel-review-eyebrow">REVIEW YOUR STAY</p>',
      '  <h2 id="hotel-review-title">Check your reservation details</h2>',
      '  <div class="hotel-review-property"><strong>' + O.esc(hotel.name) + '</strong><span>' + O.esc(hotel.area) + '</span></div>',
      '  <dl class="hotel-review-summary">',
      '    <div><dt>Check-in</dt><dd>' + O.esc(formatDate(checkin.value)) + '</dd></div>',
      '    <div><dt>Check-out</dt><dd>' + O.esc(formatDate(checkout.value)) + '</dd></div>',
      '    <div><dt>Length of stay</dt><dd>' + nightCount + (nightCount === 1 ? ' night' : ' nights') + '</dd></div>',
      '    <div><dt>Guests</dt><dd>' + Number(guestSelect.value) + (Number(guestSelect.value) === 1 ? ' guest' : ' guests') + '</dd></div>',
      '    <div><dt>Lead guest</dt><dd>' + O.esc(guest.name) + '</dd></div>',
      '    <div><dt>Contact</dt><dd>' + O.esc(guest.email) + '<br>' + O.esc(guest.phone) + '</dd></div>',
      '  </dl>',
      '  <div class="hotel-review-total"><span>Illustrative total</span><strong>' + O.esc(formatMoney(lodging + service)) + '</strong><small>' + O.esc(formatMoney(lodging)) + ' lodging + ' + O.esc(formatMoney(service)) + ' estimated service fee</small></div>',
      '  <p class="hotel-review-disclosure">This is a local demo reservation only. It does not check live availability, contact the property, or process payment.</p>',
      '  <div class="hotel-review-actions">',
      '    <button class="hotel-review-edit" type="button" data-close>EDIT DETAILS</button>',
      '    <button class="hotel-review-confirm" type="button" data-confirm-booking>CONFIRM LOCAL RESERVATION</button>',
      '  </div>',
      '</section>'
    ].join("\n"), { className: "hotel-booking-review-modal", label: "Review reservation details" });

    review.root.querySelector("[data-confirm-booking]").addEventListener("click", function (confirmEvent) {
      var confirmButton = confirmEvent.currentTarget;
      confirmButton.disabled = true;
      try {
        var booking = O.hotelBookings.create(hotel, checkin.value, checkout.value, guestSelect.value, guest);
        review.close();
        status.setAttribute("role", "status");
        status.textContent = "Reservation " + booking.id + " was saved on this browser. It was not sent to the hotel and is not confirmed.";
        var bookButton = document.getElementById("hotel-book-now");
        bookButton.disabled = true;
        bookButton.textContent = "RESERVATION SAVED LOCALLY";
        O.openModal([
          '<section class="hotel-review-dialog hotel-confirmation-dialog" aria-labelledby="hotel-confirmation-title">',
          '  <i class="bx bx-check-circle hotel-confirmation-icon" aria-hidden="true"></i>',
          '  <p class="hotel-review-eyebrow">LOCAL RESERVATION SAVED</p>',
          '  <h2 id="hotel-confirmation-title">Your details are saved</h2>',
          '  <p class="hotel-confirmation-reference">Reference <strong>' + O.esc(booking.id) + '</strong></p>',
          '  <p class="hotel-review-disclosure">The property has not received this reservation. Check current price and availability directly before making travel plans.</p>',
          '  <div class="hotel-review-actions">',
          '    <a class="hotel-review-edit" href="' + O.esc(O.root + "pages/reservations.html") + '">VIEW MY RESERVATIONS</a>',
          '    <a class="hotel-review-confirm" href="' + O.esc(O.hotelSearchURL(hotel, checkin.value, checkout.value, guestSelect.value)) + '" target="_blank" rel="noopener noreferrer">CHECK PROVIDER OPTIONS <i class="bx bx-link-external" aria-hidden="true"></i></a>',
          '  </div>',
          '</section>'
        ].join("\n"), { className: "hotel-booking-review-modal", label: "Local reservation saved" });
      } catch (error) {
        confirmButton.disabled = false;
        review.close();
        status.setAttribute("role", "alert");
        status.textContent = error.message;
      }
    });
  });

})();
