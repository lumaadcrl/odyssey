/* ODYSSEY - authenticated customer reservations dashboard & booking history. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var listEl = document.getElementById("hotel-reservation-list");
  var statusEl = document.getElementById("hotel-reservation-status");
  var kpisEl = document.getElementById("res-kpis");
  var welcomeEl = document.getElementById("res-welcome");
  var notifBox = document.getElementById("res-notifications");
  var notifList = document.getElementById("res-notif-list");
  var searchInput = document.getElementById("res-search");
  var tabs = document.querySelectorAll(".res-tab");

  var allReservations = [];
  var currentCategory = "all";
  var currentQuery = "";

  async function init() {
    var user = await O.auth.requireUser();
    if (!user) return;

    welcomeEl.textContent = "Signed in as " + user.name + " (" + user.email + "). Track upcoming plans, payments, receipts, and refunds.";
    await Promise.all([loadReservations(), loadNotifications()]);
  }

  async function loadNotifications() {
    try {
      var data = await O.api.get("/api/notifications");
      var items = data.notifications || [];
      if (!items.length) {
        notifBox.hidden = true;
        return;
      }
      notifBox.hidden = false;
      notifList.innerHTML = items.slice(0, 5).map(function (n) {
        return '<li class="res-notif-item' + (n.is_read ? " is-read" : " is-unread") + '">' +
          "<div><strong>" + O.esc(n.title) + "</strong><p>" + O.esc(n.message) + "</p></div>" +
          "<small>" + O.esc(O.formatDateTime(n.created_at)) + "</small>" +
          "</li>";
      }).join("");
    } catch {
      notifBox.hidden = true;
    }
  }

  async function loadReservations() {
    try {
      var data = await O.api.get("/api/reservations?category=all");
      allReservations = data.reservations || [];
      renderKpis();
      renderList();
    } catch (err) {
      listEl.innerHTML = '<li class="hotel-reservation-error">' + O.esc(err.message) + "</li>";
    }
  }

  function renderKpis() {
    var upcoming = allReservations.filter(function (r) { return r.status === "pending" || r.status === "confirmed"; }).length;
    var pendingPay = allReservations.filter(function (r) { return (r.status === "pending" || r.status === "confirmed") && r.paymentStatus !== "paid"; }).length;
    var completed = allReservations.filter(function (r) { return r.status === "completed"; }).length;
    var cancelled = allReservations.filter(function (r) { return r.status === "cancelled" || r.status === "rejected"; }).length;

    kpisEl.innerHTML = [
      '<div class="res-kpi"><span>TOTAL BOOKINGS</span><strong>' + allReservations.length + "</strong></div>",
      '<div class="res-kpi"><span>UPCOMING</span><strong>' + upcoming + "</strong></div>",
      '<div class="res-kpi"><span>PAYMENT DUE / PENDING</span><strong>' + pendingPay + "</strong></div>",
      '<div class="res-kpi"><span>COMPLETED</span><strong>' + completed + "</strong></div>",
      '<div class="res-kpi"><span>CANCELLED / DECLINED</span><strong>' + cancelled + "</strong></div>"
    ].join("");
  }

  function filteredReservations() {
    return allReservations.filter(function (r) {
      var matchCat = true;
      if (currentCategory === "upcoming") matchCat = r.status === "pending" || r.status === "confirmed";
      else if (currentCategory === "completed") matchCat = r.status === "completed";
      else if (currentCategory === "cancelled") matchCat = r.status === "cancelled" || r.status === "rejected";

      if (!matchCat) return false;
      if (!currentQuery) return true;
      var hay = (r.id + " " + r.confirmationNumber + " " + r.listingTitle + " " + r.listingArea).toLowerCase();
      return hay.indexOf(currentQuery) !== -1;
    });
  }

  function renderList() {
    var items = filteredReservations();
    if (!items.length) {
      listEl.innerHTML = [
        '<li class="hotel-reservation-empty">',
        '  <i class="bx bx-calendar-x" aria-hidden="true"></i>',
        "  <h3>No reservations in this category</h3>",
        "  <p>Explore Cebu stays, guided tours, and island activities to start your next trip.</p>",
        '  <a class="hotel-reservation-view" href="hotels.html">BROWSE STAYS &amp; TOURS <i class="bx bx-right-arrow-alt" aria-hidden="true"></i></a>',
        "</li>"
      ].join("\n");
      return;
    }

    listEl.innerHTML = items.map(function (r) {
      var isStay = r.listingKind === "accommodation";
      var scheduleLabel = isStay ? O.formatDate(r.checkinDate) + " → " + O.formatDate(r.checkoutDate) : O.formatDate(r.checkinDate);
      var slotOrNights = isStay
        ? r.nightsOrQty + (r.nightsOrQty === 1 ? " night" : " nights") + " · " + r.unitsBooked + (r.unitsBooked === 1 ? " room" : " rooms")
        : (r.timeSlot || "Flexible schedule");
      var canPay = (r.status === "pending" || r.status === "confirmed") && r.paymentStatus !== "paid";
      var canCancel = (r.status === "pending" || r.status === "confirmed") && r.cancellationStatus !== "requested";

      return [
        '<li class="hotel-reservation-card' + (r.status === "cancelled" || r.status === "rejected" ? " is-cancelled" : "") + '">',
        '  <div class="hotel-reservation-heading">',
        '    <div class="res-card-title-wrap">',
        '      <img class="res-card-thumb" src="' + O.esc(O.root + r.listingPhoto) + '" alt="' + O.esc(r.listingTitle) + '">',
        "      <div>",
        '        <p class="hotel-reservation-kicker">' + O.esc(r.listingKind.toUpperCase()) + " · " + O.esc(r.listingArea) + "</p>",
        '        <h3><a href="hotel-details.html?id=' + encodeURIComponent(r.listingId) + '">' + O.esc(r.listingTitle) + "</a></h3>",
        "      </div>",
        "    </div>",
        '    <div class="res-badges-col">' + O.bookingStatusBadge(r.status, r.cancellationStatus) + " " + O.paymentStatusBadge(r.paymentStatus) + "</div>",
        "  </div>",
        '  <div class="hotel-reservation-summary">',
        '    <div><span>DATES</span><strong>' + O.esc(scheduleLabel) + "</strong></div>",
        '    <div><span>SCHEDULE / STAY</span><strong>' + O.esc(slotOrNights) + "</strong></div>",
        '    <div><span>GUESTS</span><strong>' + r.guests + (r.guests === 1 ? " guest" : " guests") + "</strong></div>",
        '    <div><span>TOTAL AMOUNT</span><strong>' + O.formatMoney(r.totalAmount) + "</strong></div>",
        "  </div>",
        '  <div class="hotel-reservation-details">',
        "    <p><strong>REF:</strong> " + O.esc(r.id) +
          (r.confirmationNumber ? " <span>·</span> <strong>CONFIRMATION:</strong> " + O.esc(r.confirmationNumber) : "") +
          (r.paymentMethod ? " <span>·</span> <strong>METHOD:</strong> " + O.esc(O.methodLabel(r.paymentMethod)) : "") +
        "</p>",
        r.refundAmount > 0 ? '<p class="res-refund-note"><strong>Refund Processed:</strong> ' + O.formatMoney(r.refundAmount) + "</p>" : "",
        r.cancellationStatus === "requested" ? '<p class="res-cancel-pending">Cancellation request pending admin approval: "' + O.esc(r.cancellationReason) + '"</p>' : "",
        r.adminNotes ? '<p class="res-admin-note"><strong>Note:</strong> ' + O.esc(r.adminNotes) + "</p>" : "",
        "  </div>",
        '  <div class="hotel-reservation-actions">',
        '    <div class="res-actions-left">',
        '      <a class="hotel-reservation-view" href="confirmation.html?id=' + encodeURIComponent(r.id) + '"><i class="bx bx-receipt" aria-hidden="true"></i> RECEIPT &amp; DETAILS</a>',
        canPay ? '      <a class="btn res-pay-btn" href="checkout.html?reservationId=' + encodeURIComponent(r.id) + '">COMPLETE PAYMENT</a>' : "",
        "    </div>",
        canCancel
          ? '    <button class="hotel-reservation-cancel" type="button" data-cancel-id="' + O.esc(r.id) + '">Request Cancellation</button>'
          : "",
        "  </div>",
        "</li>"
      ].join("\n");
    }).join("\n");
  }

  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      currentCategory = tab.dataset.cat;
      tabs.forEach(function (t) {
        var active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderList();
    });
  });

  searchInput.addEventListener("input", function () {
    currentQuery = searchInput.value.trim().toLowerCase();
    renderList();
  });

  document.getElementById("mark-all-read").addEventListener("click", async function () {
    await O.api.post("/api/notifications/read", {});
    O.auth.clearCache();
    loadNotifications();
  });

  listEl.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-cancel-id]");
    if (!btn) return;
    var id = btn.dataset.cancelId;
    var r = allReservations.find(function (item) { return item.id === id; });
    if (!r) return;

    var isPaid = r.paymentStatus === "paid";
    var pol = r.cancellationPolicyInfo || {};
    var modal = O.openModal([
      '<div class="hotel-cancel-dialog">',
      '  <p class="hotel-cancel-eyebrow">CANCELLATION &amp; REFUND POLICY</p>',
      "  <h2>" + (isPaid ? "Request cancellation for " : "Cancel unpaid reservation ") + O.esc(r.id) + "?</h2>",
      "  <p><strong>Service:</strong> " + O.esc(r.listingTitle) + "</p>",
      "  <p><strong>Policy (" + O.esc((pol.policy || "flexible").toUpperCase()) + "):</strong> " + O.esc(pol.policyNote || "") + "</p>",
      isPaid
        ? "  <p><strong>Estimated Refund:</strong> " + O.formatMoney(pol.refundAmount || 0) + " (" + (pol.refundPercent || 0) + "%). An administrator will review and process your refund.</p>"
        : "  <p>Since no online payment has been collected yet, this reservation will be cancelled immediately and availability will be released.</p>",
      '  <div class="od-field" style="margin-top:14px"><label for="cancel-reason-input" style="color:var(--color-white)">Reason for cancellation</label><textarea id="cancel-reason-input" rows="3" placeholder="e.g., Flight rescheduled, change of travel dates..." style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--neutral-40);font:inherit" required></textarea></div>',
      '  <p class="od-form-error" id="cancel-modal-err" role="alert"></p>',
      '  <div class="hotel-cancel-actions">',
      '    <button class="hotel-cancel-keep" type="button" data-close>KEEP BOOKING</button>',
      '    <button class="hotel-cancel-confirm" type="button" id="confirm-cancel-btn">' + (isPaid ? "SUBMIT CANCELLATION REQUEST" : "CONFIRM CANCELLATION") + "</button>",
      "  </div>",
      "</div>"
    ].join("\n"), { className: "hotel-cancel-modal", label: "Request cancellation" });

    modal.root.querySelector("#confirm-cancel-btn").addEventListener("click", async function () {
      var reasonEl = modal.root.querySelector("#cancel-reason-input");
      var errBox = modal.root.querySelector("#cancel-modal-err");
      errBox.textContent = "";
      try {
        await O.api.post("/api/reservations/" + encodeURIComponent(id) + "/cancel", {
          reason: reasonEl.value.trim()
        });
        modal.close();
        statusEl.textContent = isPaid
          ? "Cancellation request submitted for " + id + ". Pending administrator review."
          : "Reservation " + id + " was cancelled and availability updated.";
        await Promise.all([loadReservations(), loadNotifications()]);
      } catch (err) {
        errBox.textContent = err.message || "Could not submit cancellation.";
      }
    });
  });

  init();
})();
