/* ODYSSEY - Booking.com-inspired search, filtering, and availability directory for stays, tours & activities. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var form = document.getElementById("hotel-filters");
  if (!form) return;

  var keywordInput = document.getElementById("search-keyword");
  var destinationSelect = document.getElementById("hotel-destination");
  var kindSelect = document.getElementById("service-kind");
  var checkin = document.getElementById("check-in");
  var checkout = document.getElementById("check-out");
  var guests = document.getElementById("hotel-guests");
  var budgetInput = document.getElementById("hotel-budget");
  var budgetValue = document.getElementById("budget-value");
  var filterFreeCancel = document.getElementById("filter-free-cancel");
  var filterAutoConfirm = document.getElementById("filter-auto-confirm");
  var filterCash = document.getElementById("filter-cash");
  var filterRating = document.getElementById("filter-rating");
  var sortSelect = document.getElementById("hotel-sort");
  var grid = document.getElementById("hotel-grid");
  var resultsTitle = document.getElementById("hotel-results-title");
  var summary = document.getElementById("hotel-summary");
  var locationStatus = document.getElementById("hotel-location-status");
  var sidebar = document.getElementById("bk-sidebar");
  var filterToggle = document.getElementById("bk-filter-toggle");

  var userLocation = null;
  var destinations = window.DESTINATIONS || [];

  function localDateString(date) {
    var offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
  }

  var today = new Date();
  var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  var dayAfter = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3);
  checkin.min = localDateString(today);
  checkout.min = localDateString(tomorrow);
  checkin.value = localDateString(tomorrow);
  checkout.value = localDateString(dayAfter);

  var queryParams = O.query();
  if (queryParams.get("q")) keywordInput.value = queryParams.get("q");
  if (queryParams.get("kind") && ["all", "accommodation", "tour", "activity"].includes(queryParams.get("kind"))) {
    kindSelect.value = queryParams.get("kind");
  }

  function populateDestinations(list) {
    destinations = list || [];
    var requested = queryParams.get("destination") || destinationSelect.value || "";
    destinationSelect.innerHTML = '<option value="">All Cebu destinations</option>' + destinations.map(function (d) {
      return '<option value="' + O.esc(d.id) + '">' + O.esc(d.title) + " — " + O.esc(d.address) + "</option>";
    }).join("");
    if (destinations.some(function (d) { return d.id === requested; })) {
      destinationSelect.value = requested;
    }
  }

  populateDestinations(destinations);

  function selectedPreferences() {
    return Array.prototype.map.call(document.querySelectorAll('input[name="preference"]:checked'), function (input) {
      return input.value;
    });
  }

  function nights() {
    var start = new Date(checkin.value + "T00:00:00");
    var end = new Date(checkout.value + "T00:00:00");
    var count = Math.round((end - start) / 86400000);
    return Number.isFinite(count) && count > 0 ? count : 1;
  }

  function ratingLabel(score) {
    if (score >= 4.7) return "Exceptional";
    if (score >= 4.5) return "Wonderful";
    if (score >= 4.2) return "Very Good";
    return "Good";
  }

  function kindBadge(kind) {
    if (kind === "accommodation") return "STAY";
    if (kind === "tour") return "GUIDED TOUR";
    return "ACTIVITY";
  }

  function listingDetailsURL(item) {
    var params = new URLSearchParams({
      id: item.id,
      checkin: checkin.value,
      checkout: checkout.value,
      guests: guests.value
    });
    if (destinationSelect.value) params.set("destination", destinationSelect.value);
    return "hotel-details.html?" + params.toString();
  }

  function cardHTML(item) {
    var distanceText = item.distanceKm == null
      ? ""
      : '<span><i class="bx bx-map-pin" aria-hidden="true"></i> ' + item.distanceKm.toFixed(1) + " km from " + (userLocation ? "you" : "destination") + "</span>";
    var tags = (item.tags || []).filter(function (tag) { return tag !== "budget"; }).slice(0, 4).map(function (tag) {
      return '<span class="hotel-tag">' + O.esc(tag) + "</span>";
    }).join("");

    var guestCount = Number(guests.value) || 2;
    var nightCount = nights();
    var estBase = item.kind === "accommodation"
      ? item.price * nightCount
      : item.price * (item.pricingUnit === "group" ? 1 : guestCount);
    var estLabel = item.kind === "accommodation"
      ? O.formatMoney(estBase) + " for " + nightCount + (nightCount === 1 ? " night" : " nights")
      : O.formatMoney(estBase) + " for " + guestCount + (guestCount === 1 ? " guest" : " guests");

    var policyBadge = item.cancellationPolicy === "flexible"
      ? '<span class="bk-pill bk-pill--green"><i class="bx bx-check-circle" aria-hidden="true"></i> Free cancellation</span>'
      : '<span class="bk-pill"><i class="bx bx-info-circle" aria-hidden="true"></i> ' + O.esc(item.cancellationPolicy) + " policy</span>";
    var confirmBadge = item.autoConfirm
      ? '<span class="bk-pill bk-pill--accent"><i class="bx bx-bolt-circle" aria-hidden="true"></i> Instant confirmation</span>'
      : '<span class="bk-pill"><i class="bx bx-time-five" aria-hidden="true"></i> Host approval</span>';

    var availCount = item.availableUnits != null ? item.availableUnits : item.totalUnits;
    var availText = availCount > 0
      ? (availCount <= 3 ? "Only " + availCount + (item.kind === "accommodation" ? " rooms left!" : " spots left!") : availCount + (item.kind === "accommodation" ? " rooms available" : " spots open"))
      : "Sold out for selected dates";

    return [
      '<li class="hotel-card bk-card">',
      '  <div class="hotel-card__photo">',
      '    <img src="' + O.esc(O.root + item.photo) + '" width="678" height="452" alt="' + O.esc(item.photoAlt || item.title) + '" loading="lazy" decoding="async">',
      '    <span class="bk-kind-chip">' + kindBadge(item.kind) + "</span>",
      '    <p class="hotel-photo-credit">' + O.esc(item.photoCredit || "Odyssey") + " · " + O.esc(item.typeLabel || item.type) + "</p>",
      "  </div>",
      '  <div class="hotel-card__info">',
      '    <div class="hotel-card__top">',
      '      <span class="hotel-type">' + O.esc(item.typeLabel || item.type) + "</span>",
      '      <span class="bk-score-box"><span>' + ratingLabel(item.rating) + "</span><strong>" + Number(item.rating).toFixed(1) + "</strong></span>",
      "    </div>",
      '    <h3><a href="' + O.esc(listingDetailsURL(item)) + '">' + O.esc(item.title || item.name) + "</a></h3>",
      '    <p class="hotel-area"><i class="bx bx-map" aria-hidden="true"></i> ' + O.esc(item.area) + (item.distanceKm == null ? "" : " · " + item.distanceKm.toFixed(1) + " km") + "</p>",
      '    <p class="hotel-description">' + O.esc(item.description) + "</p>",
      '    <div class="bk-badges-row">' + policyBadge + confirmBadge + "</div>",
      '    <div class="hotel-tags" aria-label="Features">' + tags + "</div>",
      '    <p class="hotel-distance">' + distanceText + "</p>",
      "  </div>",
      '  <div class="hotel-card__actions">',
      '    <p class="bk-avail ' + (availCount > 0 ? (availCount <= 3 ? "is-low" : "is-ok") : "is-full") + '">' + O.esc(availText) + "</p>",
      '    <p class="hotel-price"><span>From</span><strong>' + O.formatMoney(item.price) + "</strong> <span>/ " + O.esc(item.pricingUnit || "night") + "</span><small>" + O.esc(estLabel) + " (+ fees &amp; tax)</small></p>",
      '    <a class="hotel-book-link" href="' + O.esc(listingDetailsURL(item)) + '">SEE AVAILABILITY &amp; BOOK <i class="bx bx-right-arrow-alt" aria-hidden="true"></i></a>',
      "  </div>",
      "</li>"
    ].join("\n");
  }

  async function loadAndRender() {
    budgetValue.textContent = O.formatMoney(budgetInput.value);
    var params = new URLSearchParams({
      kind: kindSelect.value,
      q: keywordInput.value.trim(),
      destination: destinationSelect.value,
      maxPrice: budgetInput.value,
      minRating: filterRating.value,
      guests: guests.value,
      checkin: checkin.value,
      checkout: checkout.value,
      sort: sortSelect.value
    });
    var prefs = selectedPreferences();
    if (prefs.length) params.set("tags", prefs.join(","));
    if (filterFreeCancel.checked) params.set("freeCancel", "1");
    if (filterAutoConfirm.checked) params.set("autoConfirm", "1");
    if (filterCash.checked) params.set("cashAllowed", "1");
    if (userLocation) {
      params.set("lat", String(userLocation.lat));
      params.set("lng", String(userLocation.lng));
    }

    try {
      var data = await O.api.get("/api/listings?" + params.toString());
      var items = data.listings || [];
      var dest = destinations.find(function (d) { return d.id === destinationSelect.value; });
      resultsTitle.textContent = userLocation
        ? "STAYS & TOURS NEAR YOU"
        : dest
          ? "STAYS & TOURS NEAR " + dest.title.toUpperCase()
          : "CEBU STAYS & EXPERIENCES";

      summary.textContent = items.length + (items.length === 1 ? " property or experience" : " properties & experiences") +
        " available matching your criteria.";

      grid.innerHTML = items.length
        ? items.map(cardHTML).join("")
        : '<li class="hotel-empty">No stays, tours, or activities match your current filters. Try adjusting your budget, dates, or category.</li>';
    } catch (err) {
      grid.innerHTML = '<li class="hotel-empty">' + O.esc(err.message) + "</li>";
    }
  }

  if (window.location.protocol.startsWith("http")) {
    O.api.get("/api/destinations").then(function (data) {
      if (data && data.destinations) populateDestinations(data.destinations);
    }).catch(function () {});
  }

  budgetInput.addEventListener("input", function () {
    budgetValue.textContent = O.formatMoney(budgetInput.value);
  });
  budgetInput.addEventListener("change", loadAndRender);

  [keywordInput, destinationSelect, kindSelect, guests, filterFreeCancel, filterAutoConfirm, filterCash, filterRating, sortSelect].forEach(function (el) {
    el.addEventListener("change", function () {
      if (el === destinationSelect) {
        userLocation = null;
        locationStatus.textContent = destinationSelect.value
          ? "Ranked by distance from the selected destination."
          : "Select a destination or use your location to rank nearby options.";
      }
      loadAndRender();
    });
  });

  document.querySelectorAll('input[name="preference"]').forEach(function (box) {
    box.addEventListener("change", loadAndRender);
  });

  checkin.addEventListener("change", function () {
    var nextDay = new Date(checkin.value + "T00:00:00");
    nextDay.setDate(nextDay.getDate() + 1);
    checkout.min = localDateString(nextDay);
    if (checkout.value < checkout.min) checkout.value = checkout.min;
    loadAndRender();
  });
  checkout.addEventListener("change", loadAndRender);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (checkout.value <= checkin.value && kindSelect.value === "accommodation") {
      checkout.setCustomValidity("Check-out must be after check-in.");
      checkout.reportValidity();
      checkout.setCustomValidity("");
      return;
    }
    loadAndRender();
  });

  document.getElementById("bk-reset-filters").addEventListener("click", function () {
    keywordInput.value = "";
    destinationSelect.value = "";
    kindSelect.value = "all";
    budgetInput.value = "15000";
    filterFreeCancel.checked = false;
    filterAutoConfirm.checked = false;
    filterCash.checked = false;
    filterRating.value = "0";
    document.querySelectorAll('input[name="preference"]').forEach(function (b) { b.checked = false; });
    userLocation = null;
    loadAndRender();
  });

  document.getElementById("hotel-near-me").addEventListener("click", function (event) {
    var button = event.currentTarget;
    button.disabled = true;
    locationStatus.textContent = "Requesting your location...";
    O.requestLocation().then(function (loc) {
      userLocation = loc;
      destinationSelect.value = "";
      sortSelect.value = "distance";
      locationStatus.textContent = "Listings ranked by distance from your current location.";
      loadAndRender();
    }).catch(function (err) {
      locationStatus.textContent = err.message || "Could not access your location.";
    }).then(function () {
      button.disabled = false;
    });
  });

  if (filterToggle && sidebar) {
    filterToggle.addEventListener("click", function () {
      var open = sidebar.classList.toggle("is-open");
      filterToggle.setAttribute("aria-expanded", String(open));
    });
  }

  loadAndRender();
})();
