/* ODYSSEY - local-only sample hotel bookings. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var STORAGE_KEY = "odyssey.hotel-bookings.v1";

  function isDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var date = new Date(value + "T00:00:00");
    return Number.isFinite(date.getTime()) &&
      date.getFullYear() === Number(value.slice(0, 4)) &&
      date.getMonth() + 1 === Number(value.slice(5, 7)) &&
      date.getDate() === Number(value.slice(8, 10));
  }

  function read() {
    var saved;
    try {
      saved = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      throw new Error("Your browser does not allow access to local storage, so sample bookings are unavailable.");
    }
    if (!saved) return [];

    var bookings;
    try {
      bookings = JSON.parse(saved);
    } catch (error) {
      throw new Error("Saved sample bookings could not be read. Clear this site's saved data to reset them.");
    }
    if (!Array.isArray(bookings)) {
      throw new Error("Saved sample bookings are invalid. Clear this site's saved data to reset them.");
    }
    bookings.forEach(function (booking) {
      if (!booking || typeof booking.id !== "string" || typeof booking.hotelId !== "string" ||
          typeof booking.hotelName !== "string" || !isDate(booking.checkin) || !isDate(booking.checkout) ||
          booking.checkout <= booking.checkin || !Number.isInteger(booking.guests) ||
          !Number.isFinite(booking.estimatedTotal) || !["active", "cancelled"].includes(booking.status)) {
        throw new Error("A saved sample booking is invalid. Clear this site's saved data to reset it.");
      }
    });
    return bookings;
  }

  function write(bookings) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch (error) {
      throw new Error("Could not save your sample booking. Check your browser's storage permissions and available space.");
    }
  }

  function nightsBetween(checkin, checkout) {
    return Math.round((new Date(checkout + "T00:00:00") - new Date(checkin + "T00:00:00")) / 86400000);
  }

  function detailURL(booking) {
    var params = new URLSearchParams({
      id: booking.hotelId,
      checkin: booking.checkin,
      checkout: booking.checkout,
      guests: String(booking.guests)
    });
    return O.root + "pages/hotel-details.html?" + params.toString();
  }

  function formatDate(value) {
    return new Date(value + "T00:00:00").toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  O.hotelBookings = {
    list: read,

    create: function (hotel, checkin, checkout, guests) {
      var nightCount = nightsBetween(checkin, checkout);
      var guestCount = Number(guests);
      if (!hotel || !isDate(checkin) || !isDate(checkout) || nightCount < 1 ||
          !Number.isInteger(guestCount) || guestCount < 1 || guestCount > 5) {
        throw new Error("Choose valid stay dates and guest numbers before creating a sample booking.");
      }
      var lodging = hotel.price * nightCount;
      var booking = {
        id: "DEMO-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
        hotelId: hotel.id,
        hotelName: hotel.name,
        hotelArea: hotel.area,
        checkin: checkin,
        checkout: checkout,
        guests: guestCount,
        estimatedTotal: lodging + Math.round(lodging * 0.1),
        createdAt: new Date().toISOString(),
        status: "active"
      };
      var bookings = read();
      bookings.unshift(booking);
      write(bookings);
      return booking;
    },

    cancel: function (id) {
      var bookings = read();
      var booking = bookings.filter(function (item) { return item.id === id; })[0];
      if (!booking || booking.status !== "active") {
        throw new Error("This active sample booking could not be found.");
      }
      booking.status = "cancelled";
      booking.cancelledAt = new Date().toISOString();
      write(bookings);
      return booking;
    },

    render: function (container) {
      var bookings = read();
      if (!bookings.length) {
        container.innerHTML = '<li class="hotel-reservation-empty">No sample bookings yet. Create one from a stay details page.</li>';
        return;
      }
      container.innerHTML = bookings.map(function (booking) {
        var active = booking.status === "active";
        var status = active ? "SAMPLE — NOT CONFIRMED" : "CANCELLED SAMPLE";
        var action = active
          ? '<button class="hotel-reservation-cancel" type="button" data-cancel-booking="' + O.esc(booking.id) +
            '" aria-label="Cancel sample booking for ' + O.esc(booking.hotelName) + ", " +
            O.esc(formatDate(booking.checkin)) + " to " + O.esc(formatDate(booking.checkout)) +
            '">Cancel sample booking</button>'
          : '<span class="hotel-reservation-cancelled">Cancelled' + (booking.cancelledAt ? " " + O.esc(formatDate(booking.cancelledAt.slice(0, 10))) : "") + "</span>";
        return [
          '<li class="hotel-reservation-card' + (active ? "" : " is-cancelled") + '">',
          '  <div class="hotel-reservation-heading"><strong><a href="' + O.esc(detailURL(booking)) + '">' + O.esc(booking.hotelName) + '</a></strong><span class="hotel-reservation-badge">' + status + "</span></div>",
          '  <p>' + O.esc(formatDate(booking.checkin)) + " – " + O.esc(formatDate(booking.checkout)) + " · " + booking.guests + (booking.guests === 1 ? " guest" : " guests") + " · PHP " + booking.estimatedTotal.toLocaleString("en-PH") + " estimated total</p>",
          '  <p class="hotel-reservation-reference">Demo reference: ' + O.esc(booking.id) + "</p>",
          '  <div class="hotel-reservation-actions">' + action + "</div>",
          "</li>"
        ].join("\n");
      }).join("\n");
    },

    bindCancel: function (container, onChange, onError) {
      container.addEventListener("click", function (event) {
        var button = event.target.closest("[data-cancel-booking]");
        if (!button || !container.contains(button)) return;
        if (!window.confirm("Cancel this sample booking? This only updates this browser and does not contact the hotel.")) return;
        try {
          var booking = O.hotelBookings.cancel(button.dataset.cancelBooking);
          if (onChange) onChange(booking);
        } catch (error) {
          if (onError) onError(error);
        }
      });
    }
  };
})();
