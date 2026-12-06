/* ODYSSEY - browser-local hotel reservations. */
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
      throw new Error("Your browser does not allow access to local storage, so reservations are unavailable.");
    }
    if (!saved) return [];

    var bookings;
    try {
      bookings = JSON.parse(saved);
    } catch (error) {
      throw new Error("Saved reservations could not be read. Clear this site's saved data to reset them.");
    }
    if (!Array.isArray(bookings)) {
      throw new Error("Saved reservations are invalid. Clear this site's saved data to reset them.");
    }
    var migrated = false;
    bookings.forEach(function (booking) {
      if (!booking || typeof booking.id !== "string" || typeof booking.hotelId !== "string" ||
          typeof booking.hotelName !== "string" || !isDate(booking.checkin) || !isDate(booking.checkout) ||
          booking.checkout <= booking.checkin || !Number.isInteger(booking.guests) ||
          !Number.isFinite(booking.estimatedTotal) || !["active", "cancelled"].includes(booking.status)) {
        throw new Error("A saved reservation is invalid. Clear this site's saved data to reset it.");
      }
      if (booking.id.indexOf("DEMO-") === 0) {
        booking.id = "OD-" + booking.id.slice(5);
        migrated = true;
      }
    });
    if (migrated) write(bookings);
    return bookings;
  }

  function write(bookings) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch (error) {
      throw new Error("Could not save your reservation. Check your browser's storage permissions and available space.");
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

    create: function (hotel, checkin, checkout, guests, guestDetails) {
      var nightCount = nightsBetween(checkin, checkout);
      var guestCount = Number(guests);
      var name = guestDetails && guestDetails.name ? guestDetails.name.trim() : "";
      var email = guestDetails && guestDetails.email ? guestDetails.email.trim() : "";
      var phone = guestDetails && guestDetails.phone ? guestDetails.phone.trim() : "";
      var phoneDigits = phone.replace(/\D/g, "");
      if (!hotel || !isDate(checkin) || !isDate(checkout) || nightCount < 1 ||
          !Number.isInteger(guestCount) || guestCount < 1 || guestCount > 5 ||
          !name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          email.length > 254 || !/^[+0-9().\-\s]+$/.test(phone) ||
          phone.length > 32 || phoneDigits.length < 7 || phoneDigits.length > 15) {
        throw new Error("Enter valid stay dates, guest details, and contact information to continue.");
      }
      var lodging = hotel.price * nightCount;
      var booking = {
        id: "OD-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
        hotelId: hotel.id,
        hotelName: hotel.name,
        hotelArea: hotel.area,
        checkin: checkin,
        checkout: checkout,
        guests: guestCount,
        guestName: name,
        guestEmail: email,
        guestPhone: phone,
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
        throw new Error("This active reservation could not be found.");
      }
      booking.status = "cancelled";
      booking.cancelledAt = new Date().toISOString();
      write(bookings);
      return booking;
    },

    render: function (container) {
      var bookings = read();
      if (!bookings.length) {
        container.innerHTML = [
          '<li class="hotel-reservation-empty">',
          '  <i class="bx bx-calendar-x" aria-hidden="true"></i>',
          "  <h3>No saved stays yet</h3>",
          "  <p>When you save a stay, its dates and details will appear here.</p>",
          '  <a class="hotel-reservation-view" href="' + O.esc(O.root + "pages/hotels.html") + '">EXPLORE STAYS <i class="bx bx-right-arrow-alt" aria-hidden="true"></i></a>',
          "</li>"
        ].join("\n");
        return;
      }
      container.innerHTML = bookings.map(function (booking) {
        var active = booking.status === "active";
        var status = active ? "SAVED · NOT CONFIRMED" : "CANCELLED";
        var action = active
          ? '<button class="hotel-reservation-cancel" type="button" data-cancel-booking="' + O.esc(booking.id) +
            '" aria-label="Cancel reservation for ' + O.esc(booking.hotelName) + ", " +
            O.esc(formatDate(booking.checkin)) + " to " + O.esc(formatDate(booking.checkout)) +
            '">Cancel reservation</button>'
          : '<span class="hotel-reservation-cancelled">Cancelled' + (booking.cancelledAt ? " " + O.esc(formatDate(booking.cancelledAt.slice(0, 10))) : "") + "</span>";
        return [
          '<li class="hotel-reservation-card' + (active ? "" : " is-cancelled") + '">',
          '  <div class="hotel-reservation-heading">',
          '    <div><p class="hotel-reservation-kicker">' + O.esc(booking.hotelArea || "CEBU") + '</p><h3><a href="' + O.esc(detailURL(booking)) + '">' + O.esc(booking.hotelName) + "</a></h3></div>",
          '    <span class="hotel-reservation-badge' + (active ? " is-active" : "") + '">' + status + "</span>",
          "  </div>",
          '  <div class="hotel-reservation-summary">',
          '    <div><span>CHECK-IN</span><strong>' + O.esc(formatDate(booking.checkin)) + "</strong></div>",
          '    <div><span>CHECK-OUT</span><strong>' + O.esc(formatDate(booking.checkout)) + "</strong></div>",
          '    <div><span>GUESTS</span><strong>' + booking.guests + (booking.guests === 1 ? " guest" : " guests") + "</strong></div>",
          '    <div><span>ESTIMATED TOTAL</span><strong>PHP ' + booking.estimatedTotal.toLocaleString("en-PH") + "</strong></div>",
          "  </div>",
          '  <div class="hotel-reservation-details">',
          booking.guestName
            ? '    <p><i class="bx bx-user" aria-hidden="true"></i> ' + O.esc(booking.guestName) + ' <span>·</span> ' + O.esc(booking.guestEmail) + ' <span>·</span> ' + O.esc(booking.guestPhone) + "</p>"
            : '    <p>Guest contact details were not saved with this older reservation.</p>',
          '    <p class="hotel-reservation-reference">REFERENCE ' + O.esc(booking.id) + "</p>",
          "  </div>",
          '  <div class="hotel-reservation-actions"><a class="hotel-reservation-view" href="' + O.esc(detailURL(booking)) + '">VIEW STAY <i class="bx bx-right-arrow-alt" aria-hidden="true"></i></a>' + action + "</div>",
          "</li>"
        ].join("\n");
      }).join("\n");
    },

    bindCancel: function (container, onChange, onError) {
      container.addEventListener("click", function (event) {
        var button = event.target.closest("[data-cancel-booking]");
        if (!button || !container.contains(button)) return;
        var bookingId = button.dataset.cancelBooking;
        var dialog = O.openModal([
          '<div class="hotel-cancel-dialog">',
          '  <p class="hotel-cancel-eyebrow">RESERVATION MANAGEMENT</p>',
          '  <h2>Cancel this reservation?</h2>',
          '  <p>This will mark the reservation as cancelled in this browser. The hotel will not be notified, and no room or payment will be affected.</p>',
          '  <div class="hotel-cancel-actions">',
          '    <button class="hotel-cancel-keep" type="button" data-close>KEEP RESERVATION</button>',
          '    <button class="hotel-cancel-confirm" type="button" data-confirm-cancel>CONFIRM CANCELLATION</button>',
          "  </div>",
          "</div>"
        ].join("\n"), { className: "hotel-cancel-modal", label: "Cancel reservation" });
        dialog.root.querySelector("[data-confirm-cancel]").addEventListener("click", function () {
          try {
            var booking = O.hotelBookings.cancel(bookingId);
            dialog.close();
            if (onChange) onChange(booking);
          } catch (error) {
            dialog.close();
            if (onError) onError(error);
          }
        });
      });
    }
  };
})();
