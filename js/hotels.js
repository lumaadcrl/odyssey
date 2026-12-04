/* ODYSSEY – hotel discovery prototype: budget/preference filtering, local ranking and comparison. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var hotels = window.HOTELS || [];
  var destinations = window.DESTINATIONS || [];
  var form = document.getElementById("hotel-filters");
  if (!form) return;

  var destinationSelect = document.getElementById("hotel-destination");
  var budgetInput = document.getElementById("hotel-budget");
  var budgetValue = document.getElementById("budget-value");
  var checkin = document.getElementById("check-in");
  var checkout = document.getElementById("check-out");
  var guests = document.getElementById("hotel-guests");
  var grid = document.getElementById("hotel-grid");
  var resultsTitle = document.getElementById("hotel-results-title");
  var summary = document.getElementById("hotel-summary");
  var locationStatus = document.getElementById("hotel-location-status");
  var compareSection = document.getElementById("hotel-compare");
  var compareTable = document.getElementById("hotel-compare-table");
  var reservationsList = document.getElementById("hotel-reservation-list");
  var reservationStatus = document.getElementById("hotel-reservation-status");
  var selected = [];
  var userLocation = null;
  var currentSort = "recommended";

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

  var requestedDestination = O.query().get("destination") || "";
  destinationSelect.innerHTML = '<option value="">All Cebu destinations</option>' + destinations.map(function (d) {
    return '<option value="' + O.esc(d.id) + '">' + O.esc(d.title) + " — " + O.esc(d.address) + "</option>";
  }).join("");
  if (destinations.some(function (d) { return d.id === requestedDestination; })) {
    destinationSelect.value = requestedDestination;
  }

  function selectedPreferences() {
    return Array.prototype.map.call(form.querySelectorAll('input[name="preference"]:checked'), function (input) {
      return input.value;
    });
  }

  function nights() {
    var start = new Date(checkin.value + "T00:00:00");
    var end = new Date(checkout.value + "T00:00:00");
    var count = Math.round((end - start) / 86400000);
    return Number.isFinite(count) && count > 0 ? count : 1;
  }

  function activeOrigin() {
    if (userLocation) return userLocation;
    var id = destinationSelect.value;
    var destination = destinations.filter(function (d) { return d.id === id; })[0];
    return destination && O.hasCoords(destination) ? { lat: destination.lat, lng: destination.lng } : null;
  }

  function distance(hotel) {
    var origin = activeOrigin();
    return origin ? O.distanceKm(origin.lat, origin.lng, hotel.lat, hotel.lng) : null;
  }

  function matches() {
    var maxPrice = Number(budgetInput.value);
    var preferences = selectedPreferences();
    return hotels.filter(function (hotel) {
      return hotel.price <= maxPrice &&
        (!preferences.length || preferences.some(function (tag) { return hotel.tags.indexOf(tag) !== -1; }));
    }).map(function (hotel) {
      return {
        hotel: hotel,
        distance: distance(hotel),
        preferenceScore: preferences.filter(function (tag) { return hotel.tags.indexOf(tag) !== -1; }).length
      };
    });
  }

  function sorted(list) {
    return list.sort(function (a, b) {
      if (currentSort === "price") return a.hotel.price - b.hotel.price;
      if (currentSort === "distance") {
        if (a.distance == null) return b.distance == null ? 0 : 1;
        if (b.distance == null) return -1;
        return a.distance - b.distance;
      }
      if (b.preferenceScore !== a.preferenceScore) return b.preferenceScore - a.preferenceScore;
      if (a.distance != null && b.distance != null && a.distance !== b.distance) return a.distance - b.distance;
      return a.hotel.price - b.hotel.price;
    });
  }

  function hotelDetailsURL(hotel) {
    var params = new URLSearchParams({
      id: hotel.id,
      checkin: checkin.value,
      checkout: checkout.value,
      guests: guests.value
    });
    if (destinationSelect.value) params.set("destination", destinationSelect.value);
    return "hotel-details.html?" + params.toString();
  }

  function propertyCount(count) {
    return count + (count === 1 ? " property" : " properties");
  }

  function photoCreditHTML(hotel) {
    return '<p class="hotel-photo-credit">Photo: <a href="' + O.esc(hotel.photoSource) +
      '" target="_blank" rel="noopener noreferrer">' + O.esc(hotel.photoCredit) +
      '</a> (' + O.esc(hotel.photoDate) + ') · <a href="' + O.esc(hotel.photoLicenseUrl) +
      '" target="_blank" rel="noopener noreferrer">' + O.esc(hotel.photoLicense) + "</a></p>";
  }

  function cardHTML(item) {
    var hotel = item.hotel;
    var selectedClass = selected.indexOf(hotel.id) !== -1 ? " is-selected" : "";
    var distanceText = item.distance == null ? "" : '<span><i class="bx bx-map-pin" aria-hidden="true"></i> ' + item.distance.toFixed(1) + " km from " + (userLocation ? "you" : "destination") + "</span>";
    var tags = hotel.tags.filter(function (tag) { return tag !== "budget"; }).slice(0, 4).map(function (tag) {
      return '<span class="hotel-tag">' + O.esc(tag) + "</span>";
    }).join("");
    return [
      '<li class="hotel-card' + selectedClass + '">',
      '  <div class="hotel-card__photo"><img src="' + O.esc(O.root + hotel.photo) + '" width="678" height="452" alt="' + O.esc(hotel.photoAlt) + '" loading="lazy" decoding="async"><span>PROPERTY PHOTO</span>' + photoCreditHTML(hotel) + "</div>",
      '  <div class="hotel-card__info">',
      '    <div class="hotel-card__top"><span class="hotel-type">' + O.esc(hotel.type) + '</span><span class="hotel-rating"><i class="bx bxs-star" aria-hidden="true"></i> ' + hotel.rating.toFixed(1) + ' <small>sample rating</small></span></div>',
      '    <h3><a href="' + O.esc(hotelDetailsURL(hotel)) + '">' + O.esc(hotel.name) + "</a></h3>",
      '    <p class="hotel-area"><i class="bx bx-map" aria-hidden="true"></i> ' + O.esc(hotel.area) + (item.distance == null ? "" : " · " + item.distance.toFixed(1) + " km") + "</p>",
      '    <p class="hotel-description">' + O.esc(hotel.description) + "</p>",
      '    <div class="hotel-tags" aria-label="Stay features">' + tags + "</div>",
      '    <p class="hotel-distance">' + distanceText + "</p>",
      "  </div>",
      '  <div class="hotel-card__actions">',
      '    <p class="hotel-price"><span>Sample rate from</span><strong>PHP ' + hotel.price.toLocaleString("en-PH") + '</strong> <span>/ night</span><small>PHP ' + (hotel.price * nights()).toLocaleString("en-PH") + " estimated lodging for " + nights() + (nights() === 1 ? " night" : " nights") + "</small></p>",
      '    <a class="hotel-detail-link" href="' + O.esc(hotelDetailsURL(hotel)) + '">VIEW DETAILS <i class="bx bx-right-arrow-alt" aria-hidden="true"></i></a>',
      '    <a class="hotel-book-link" href="' + O.esc(O.hotelSearchURL(hotel, checkin.value, checkout.value, guests.value)) + '" target="_blank" rel="noopener noreferrer">CHECK AVAILABILITY <i class="bx bx-link-external" aria-hidden="true"></i></a>',
      '    <button class="hotel-compare-toggle" type="button" data-compare="' + O.esc(hotel.id) + '" aria-pressed="' + (selected.indexOf(hotel.id) !== -1) + '">' + (selected.indexOf(hotel.id) !== -1 ? "ADDED TO COMPARE" : "ADD TO COMPARE") + "</button>",
      "  </div>",
      "</li>"
    ].join("\n");
  }

  function renderComparison() {
    var selectedHotels = selected.map(function (id) {
      var hotel = hotels.filter(function (item) { return item.id === id; })[0];
      return hotel ? { hotel: hotel, distance: distance(hotel) } : null;
    }).filter(Boolean);
    compareSection.hidden = !selectedHotels.length;
    if (!selectedHotels.length) {
      compareTable.innerHTML = "";
      return;
    }

    var columns = selectedHotels.map(function (item) {
      return '<th scope="col"><span>' + O.esc(item.hotel.name) + '</span><button type="button" class="hotel-remove" data-remove="' + O.esc(item.hotel.id) + '" aria-label="Remove ' + O.esc(item.hotel.name) + ' from comparison">Remove</button></th>';
    }).join("");
    var rows = [
      ["Area", function (item) { return O.esc(item.hotel.area); }],
      ["Type", function (item) { return O.esc(item.hotel.type); }],
      ["Sample price / night", function (item) { return "PHP " + item.hotel.price.toLocaleString("en-PH"); }],
      ["Estimated total (" + nights() + (nights() === 1 ? " night)" : " nights)"), function (item) { return "PHP " + (item.hotel.price * nights()).toLocaleString("en-PH"); }],
      ["Rating (sample)", function (item) { return item.hotel.rating.toFixed(1) + " / 5"; }],
      ["Distance", function (item) { return item.distance == null ? "Choose a destination for distance" : item.distance.toFixed(1) + " km"; }],
      ["Features", function (item) { return O.esc(item.hotel.tags.filter(function (tag) { return tag !== "budget"; }).join(", ")); }]
    ];
    compareTable.innerHTML = '<table><thead><tr><th scope="col">Details</th>' + columns + "</tr></thead><tbody>" +
      rows.map(function (row) {
        return "<tr><th scope=\"row\">" + row[0] + "</th>" + selectedHotels.map(function (item) {
          return "<td>" + row[1](item) + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }

  function render() {
    budgetValue.textContent = "PHP " + Number(budgetInput.value).toLocaleString("en-PH");
    var items = sorted(matches());
    var destination = destinations.filter(function (d) { return d.id === destinationSelect.value; })[0];
    resultsTitle.textContent = userLocation ? "STAYS NEAR YOU" : destination ? "STAYS NEAR " + destination.title.toUpperCase() : "HOTELS IN CEBU";
    if (userLocation) {
      summary.textContent = propertyCount(items.length) + " within your budget and preferences, ranked from your location. Prices and scores are illustrative.";
    } else if (destination) {
      summary.textContent = O.hasCoords(destination)
        ? propertyCount(items.length) + " matched; nearest to " + destination.title + " are shown first. Prices and scores are illustrative."
        : propertyCount(items.length) + " matched. This destination has no confirmed map pin, so stays are ranked by price.";
    } else {
      summary.textContent = propertyCount(items.length) + " matched your budget and preferences across Cebu. Prices and scores are illustrative.";
    }
    grid.innerHTML = items.length
      ? items.map(cardHTML).join("")
      : '<li class="hotel-empty">No stays match these filters. Try increasing your budget or changing your preferences.</li>';
    renderComparison();
  }

  function renderReservations() {
    try {
      O.hotelBookings.render(reservationsList);
    } catch (error) {
      reservationsList.innerHTML = '<li class="hotel-reservation-empty">' + O.esc(error.message) + "</li>";
    }
  }

  O.hotelBookings.bindCancel(reservationsList, function () {
    renderReservations();
    reservationStatus.textContent = "Sample booking cancelled in this browser. The hotel was not contacted.";
  }, function (error) {
    reservationStatus.textContent = error.message;
  });
  window.addEventListener("storage", renderReservations);

  budgetInput.addEventListener("input", render);
  form.addEventListener("change", function (event) {
    if (event.target === checkin) {
      var nextDay = new Date(checkin.value + "T00:00:00");
      nextDay.setDate(nextDay.getDate() + 1);
      checkout.min = localDateString(nextDay);
      if (checkout.value < checkout.min) checkout.value = checkout.min;
    }
    if (event.target === destinationSelect) {
      userLocation = null;
      locationStatus.textContent = "Stays are ranked by distance from the selected destination.";
    }
    render();
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (checkout.value <= checkin.value) {
      checkout.setCustomValidity("Check-out must be after check-in.");
      checkout.reportValidity();
      checkout.setCustomValidity("");
      return;
    }
    render();
  });
  document.getElementById("hotel-sort").addEventListener("change", function (event) {
    currentSort = event.target.value;
    render();
  });
  document.getElementById("hotel-near-me").addEventListener("click", function (event) {
    var button = event.currentTarget;
    button.disabled = true;
    locationStatus.textContent = "Requesting your location...";
    O.requestLocation().then(function (location) {
      userLocation = location;
      destinationSelect.value = "";
      locationStatus.textContent = "Nearby stays are ranked using your location. Your coordinates are not saved.";
      render();
    }).catch(function (error) {
      locationStatus.textContent = error.message || "We could not access your location. Choose a destination instead.";
    }).then(function () {
      button.disabled = false;
    });
  });
  grid.addEventListener("click", function (event) {
    var button = event.target.closest("[data-compare]");
    if (!button) return;
    var id = button.dataset.compare;
    if (selected.indexOf(id) !== -1) {
      selected = selected.filter(function (item) { return item !== id; });
    } else if (selected.length >= 3) {
      locationStatus.textContent = "You can compare up to three stays at a time. Remove one to add another.";
      return;
    } else {
      selected.push(id);
    }
    render();
  });
  compareTable.addEventListener("click", function (event) {
    var button = event.target.closest("[data-remove]");
    if (!button) return;
    selected = selected.filter(function (id) { return id !== button.dataset.remove; });
    render();
  });
  document.getElementById("hotel-clear").addEventListener("click", function () {
    selected = [];
    render();
  });

  if (requestedDestination && destinationSelect.value) {
    locationStatus.textContent = "Stays are ranked by distance from the destination you selected.";
  }
  renderReservations();
  render();
})();
