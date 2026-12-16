/* ODYSSEY - booking confirmation & printable payment receipt. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var root = document.getElementById("confirmation-root");
  if (!root) return;

  var params = new URLSearchParams(window.location.search);
  var reservationId = params.get("id") || "";

  async function init() {
    var user = await O.auth.requireUser();
    if (!user) return;

    if (!reservationId) {
      window.location.href = "reservations.html";
      return;
    }

    var data;
    try {
      data = await O.api.get("/api/reservations/" + encodeURIComponent(reservationId));
    } catch (err) {
      root.innerHTML = '<div class="od-card od-card--light"><h1>Receipt Unavailable</h1><p>' + O.esc(err.message) + '</p><a class="btn" href="reservations.html">BACK TO MY RESERVATIONS</a></div>';
      return;
    }

    var r = data.reservation;
    var pay = r.latestPayment;
    var isConfirmed = r.status === "confirmed" || r.status === "completed";
    var isStay = r.listingKind === "accommodation";
    var schedule = isStay
      ? O.formatDate(r.checkinDate) + " to " + O.formatDate(r.checkoutDate) + " (" + r.nightsOrQty + (r.nightsOrQty === 1 ? " night)" : " nights)")
      : O.formatDate(r.checkinDate) + (r.timeSlot ? " at " + r.timeSlot : "");

    var bannerIcon = isConfirmed ? "bx-check-circle" : r.status === "cancelled" || r.status === "rejected" ? "bx-x-circle" : "bx-time-five";
    var bannerTitle = isConfirmed
      ? "Booking Confirmed!"
      : r.status === "cancelled"
        ? "Reservation Cancelled"
        : r.status === "rejected"
          ? "Booking Request Declined"
          : "Reservation Submitted — Pending Verification";
    var bannerCopy = isConfirmed
      ? "Your reservation is confirmed. Keep your booking reference and official receipt below."
      : r.status === "pending"
        ? "Your payment or booking request is recorded and awaiting administrator confirmation."
        : "Review the updated status and refund details below.";

    root.innerHTML = [
      '<div class="bk-steps no-print" aria-label="Booking progress">',
      '  <span class="is-done"><strong><i class="bx bx-check"></i></strong> Select Dates &amp; Guests</span>',
      '  <span class="is-done"><strong><i class="bx bx-check"></i></strong> Review &amp; Payment</span>',
      '  <span class="is-active"><strong>3</strong> Confirmation &amp; Receipt</span>',
      "</div>",
      '<section class="od-card od-card--light receipt-sheet">',
      '  <div class="receipt-banner status-' + O.esc(r.status) + '">',
      '    <i class="bx ' + bannerIcon + '" aria-hidden="true"></i>',
      "    <div>",
      "      <h1>" + O.esc(bannerTitle) + "</h1>",
      "      <p>" + O.esc(bannerCopy) + "</p>",
      "    </div>",
      '    <div class="receipt-badges">' + O.bookingStatusBadge(r.status, r.cancellationStatus) + " " + O.paymentStatusBadge(r.paymentStatus) + "</div>",
      "  </div>",
      '  <div class="receipt-refs">',
      '    <div><span>BOOKING REFERENCE</span><strong>' + O.esc(r.id) + "</strong></div>",
      '    <div><span>CONFIRMATION #</span><strong>' + O.esc(r.confirmationNumber || "Pending confirmation") + "</strong></div>",
      '    <div><span>TRANSACTION REF</span><strong>' + O.esc(pay ? pay.id : "Unpaid") + "</strong></div>",
      '    <div><span>RECEIPT #</span><strong>' + O.esc(pay ? pay.receiptNumber : "N/A") + "</strong></div>",
      "  </div>",
      '  <div class="receipt-grid">',
      "    <div>",
      "      <h2>Reservation Details</h2>",
      '      <dl class="checkout-facts">',
      "        <div><dt>Service</dt><dd><strong>" + O.esc(r.listingTitle) + "</strong> (" + O.esc(r.listingKind) + ")</dd></div>",
      "        <div><dt>Location</dt><dd>" + O.esc(r.listingArea) + "</dd></div>",
      "        <div><dt>Schedule</dt><dd>" + O.esc(schedule) + "</dd></div>",
      "        <div><dt>Guests</dt><dd>" + r.guests + (r.guests === 1 ? " guest" : " guests") + "</dd></div>",
      "        <div><dt>Lead Guest</dt><dd>" + O.esc(r.guestName) + " · " + O.esc(r.guestEmail) + " · " + O.esc(r.guestPhone) + "</dd></div>",
      r.specialRequests ? "        <div><dt>Special Requests</dt><dd>" + O.esc(r.specialRequests) + "</dd></div>" : "",
      "      </dl>",
      "    </div>",
      "    <div>",
      "      <h2>Official Payment Receipt</h2>",
      '      <dl class="checkout-facts">',
      "        <div><dt>Payment Method</dt><dd>" + O.esc(pay ? O.methodLabel(pay.method) : "Not selected") + "</dd></div>",
      "        <div><dt>Account / Channel</dt><dd>" + O.esc(pay && pay.maskedAccount ? pay.maskedAccount : "—") + "</dd></div>",
      "        <div><dt>Subtotal</dt><dd>" + O.formatMoney(r.subtotal) + "</dd></div>",
      "        <div><dt>Service Fee (10%)</dt><dd>" + O.formatMoney(r.serviceFee) + "</dd></div>",
      "        <div><dt>Local Tax (5%)</dt><dd>" + O.formatMoney(r.taxes) + "</dd></div>",
      '        <div><dt><strong>Total Amount</strong></dt><dd><strong>' + O.formatMoney(r.totalAmount) + "</strong></dd></div>",
      r.refundAmount > 0 ? "        <div><dt>Refunded Amount</dt><dd><strong>" + O.formatMoney(r.refundAmount) + "</strong></dd></div>" : "",
      "      </dl>",
      "    </div>",
      "  </div>",
      '  <div class="checkout-policy-box">',
      "    <strong>Cancellation Policy (" + O.esc(r.cancellationPolicyInfo.policy.toUpperCase()) + ")</strong>",
      "    <p>" + O.esc(r.cancellationPolicyInfo.policyNote) + "</p>",
      "  </div>",
      '  <div class="receipt-actions no-print">',
      '    <button type="button" class="btn" id="print-receipt"><i class="bx bx-printer" aria-hidden="true"></i> PRINT / SAVE RECEIPT</button>',
      r.paymentStatus !== "paid" && ["pending", "confirmed"].includes(r.status)
        ? '<a class="btn" href="checkout.html?reservationId=' + encodeURIComponent(r.id) + '">COMPLETE / RETRY PAYMENT</a>'
        : "",
      '    <a class="hotel-reservation-view" href="reservations.html">MY RESERVATIONS</a>',
      '    <a class="hotel-reservation-view" href="hotels.html">BOOK ANOTHER STAY OR TOUR</a>',
      "  </div>",
      "</section>"
    ].join("\n");

    document.getElementById("print-receipt").addEventListener("click", function () {
      window.print();
    });
  }

  init();
})();
