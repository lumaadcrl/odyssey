/* ODYSSEY - comprehensive Admin Dashboard controller. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var contentEl = document.getElementById("admin-content");
  var welcomeEl = document.getElementById("admin-welcome");
  var navButtons = document.querySelectorAll("[data-admin-tab]");
  var activeTab = "overview";

  async function init() {
    var user = await O.auth.requireUser({ role: "admin" });
    if (!user) return;
    welcomeEl.textContent = "Signed in as " + user.name + " (" + user.email + "). Manage listings, approvals, payments, and platform reports.";
    await refreshNavBadges();
    renderTab("overview");
  }

  async function refreshNavBadges() {
    try {
      var data = await O.api.get("/api/admin/analytics");
      var k = data.kpis;
      document.getElementById("pill-res").textContent = String((k.pendingReservations || 0) + (k.cancellationRequests || 0));
      document.getElementById("pill-pay").textContent = String(k.pendingPayments || 0);
    } catch {
      // ignore
    }
  }

  navButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeTab = btn.dataset.adminTab;
      navButtons.forEach(function (b) { b.classList.toggle("is-active", b === btn); });
      renderTab(activeTab);
    });
  });

  async function renderTab(tab) {
    contentEl.innerHTML = '<div class="od-card od-card--light"><p>Loading ' + O.esc(tab) + "...</p></div>";
    try {
      if (tab === "overview") await renderOverview();
      else if (tab === "reservations") await renderReservations();
      else if (tab === "payments") await renderPayments();
      else if (tab === "listings") await renderListings();
      else if (tab === "destinations") await renderDestinations();
      else if (tab === "customers") await renderCustomers();
      else if (tab === "reports") await renderReports();
    } catch (err) {
      contentEl.innerHTML = '<div class="od-card od-card--light"><p class="od-form-error">' + O.esc(err.message) + "</p></div>";
    }
  }

  /* ---------------- 1. OVERVIEW & ANALYTICS ---------------- */
  async function renderOverview() {
    var data = await O.api.get("/api/admin/analytics");
    var k = data.kpis;
    var maxMethod = Math.max(1, (data.byMethod || []).reduce(function (m, r) { return Math.max(m, r.total); }, 0));
    var maxTop = Math.max(1, (data.topListings || []).reduce(function (m, r) { return Math.max(m, r.volume); }, 0));

    contentEl.innerHTML = [
      '<div class="admin-kpi-grid">',
      '  <div class="admin-kpi"><span>NET COLLECTED REVENUE</span><strong>' + O.formatMoney(k.netRevenue) + "</strong><small>Gross " + O.formatMoney(k.totalRevenue) + " · Refunded " + O.formatMoney(k.refundedTotal) + "</small></div>",
      '  <div class="admin-kpi"><span>TOTAL RESERVATIONS</span><strong>' + k.totalReservations + "</strong><small>" + k.confirmedReservations + " confirmed · " + k.pendingReservations + " pending</small></div>",
      '  <div class="admin-kpi"><span>ACTION QUEUE</span><strong>' + (k.pendingPayments + k.cancellationRequests) + "</strong><small>" + k.pendingPayments + " pending payments · " + k.cancellationRequests + " cancel requests</small></div>",
      '  <div class="admin-kpi"><span>CATALOG &amp; USERS</span><strong>' + k.activeListings + " listings</strong><small>" + k.activeDestinations + " destinations · " + k.customerCount + " customers</small></div>",
      "</div>",
      '<div class="admin-charts-grid">',
      '  <section class="od-card od-card--light">',
      "    <h2>Revenue by Payment Channel</h2>",
      '    <div class="admin-bars">' + ((data.byMethod || []).length
        ? data.byMethod.map(function (m) {
          var pct = Math.round((m.total / maxMethod) * 100);
          return '<div class="admin-bar-row"><div><strong>' + O.esc(O.methodLabel(m.method)) + "</strong><span>" + m.count + " paid · " + O.formatMoney(m.total) + '</span></div><div class="admin-bar-track"><div class="admin-bar-fill" style="width:' + pct + '%"></div></div></div>';
        }).join("")
        : '<p class="od-muted">No paid transactions recorded yet.</p>') + "</div>",
      "  </section>",
      '  <section class="od-card od-card--light">',
      "    <h2>Top Booked Stays &amp; Experiences</h2>",
      '    <div class="admin-bars">' + ((data.topListings || []).length
        ? data.topListings.map(function (item) {
          var pct = Math.round((item.volume / maxTop) * 100);
          return '<div class="admin-bar-row"><div><strong>' + O.esc(item.title) + "</strong><span>" + item.bookings + " bookings · " + O.formatMoney(item.volume) + '</span></div><div class="admin-bar-track"><div class="admin-bar-fill is-sand" style="width:' + pct + '%"></div></div></div>';
        }).join("")
        : '<p class="od-muted">No booking activity yet.</p>') + "</div>",
      "  </section>",
      "</div>"
    ].join("\n");
  }

  /* ---------------- 2. RESERVATIONS & CANCELLATION APPROVALS ---------------- */
  async function renderReservations(filterState) {
    var state = filterState || { status: "all", cancelOnly: false, q: "" };
    var params = new URLSearchParams();
    if (state.status !== "all") params.set("status", state.status);
    if (state.cancelOnly) params.set("cancellationStatus", "requested");
    if (state.q) params.set("q", state.q);

    var data = await O.api.get("/api/admin/reservations?" + params.toString());
    var items = data.reservations || [];

    contentEl.innerHTML = [
      '<section class="od-card od-card--light">',
      '  <div class="admin-section-head">',
      "    <div><h2>Reservations &amp; Approval Queue</h2><p class=\"od-muted\">Confirm pending requests, mark completed trips, and review customer cancellation &amp; refund requests.</p></div>",
      '    <div class="admin-filters">',
      '      <select id="adm-res-status"><option value="all">All Statuses</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option><option value="rejected">Rejected</option></select>',
      '      <label class="admin-check"><input type="checkbox" id="adm-res-cancel-only"' + (state.cancelOnly ? " checked" : "") + "> Cancel Requests Only</label>",
      '      <input type="search" id="adm-res-q" placeholder="Search ref, guest, listing..." value="' + O.esc(state.q) + '">',
      "    </div>",
      "  </div>",
      '  <div class="admin-table-wrap">',
      '    <table class="admin-table">',
      "      <thead><tr><th>Ref / Date</th><th>Service</th><th>Guest</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>",
      "      <tbody>" + (items.length ? items.map(function (r) {
        var actions = [];
        if (r.status === "pending") {
          actions.push('<button type="button" class="adm-btn is-ok" data-res-action="confirm" data-id="' + O.esc(r.id) + '">Confirm</button>');
          actions.push('<button type="button" class="adm-btn is-danger" data-res-action="reject" data-id="' + O.esc(r.id) + '">Reject</button>');
        }
        if (r.status === "confirmed") {
          actions.push('<button type="button" class="adm-btn" data-res-action="complete" data-id="' + O.esc(r.id) + '">Complete</button>');
        }
        if (r.cancellationStatus === "requested") {
          actions.push('<button type="button" class="adm-btn is-warn" data-res-action="approve-cancel" data-id="' + O.esc(r.id) + '">Approve Cancel (' + O.formatMoney(r.cancellationPolicyInfo.refundAmount) + ")</button>");
          actions.push('<button type="button" class="adm-btn" data-res-action="reject-cancel" data-id="' + O.esc(r.id) + '">Decline Cancel</button>');
        }
        actions.push('<a class="adm-btn" href="confirmation.html?id=' + encodeURIComponent(r.id) + '">Receipt</a>');

        return [
          "<tr>",
          "  <td><strong>" + O.esc(r.id) + "</strong><br><small>" + O.esc(O.formatDate(r.checkinDate)) + (r.timeSlot ? " · " + O.esc(r.timeSlot) : "") + "</small></td>",
          "  <td><strong>" + O.esc(r.listingTitle) + "</strong><br><small>" + O.esc(r.listingKind) + " · " + r.guests + " guests</small></td>",
          "  <td>" + O.esc(r.guestName) + "<br><small>" + O.esc(r.guestEmail) + "</small></td>",
          "  <td><strong>" + O.formatMoney(r.totalAmount) + "</strong><br><small>" + O.esc(O.methodLabel(r.paymentMethod)) + "</small></td>",
          "  <td>" + O.bookingStatusBadge(r.status, r.cancellationStatus) + "<br>" + O.paymentStatusBadge(r.paymentStatus) + "</td>",
          '  <td class="adm-actions-cell">' + actions.join(" ") + "</td>",
          "</tr>"
        ].join("");
      }).join("") : '<tr><td colspan="6">No reservations match the current filter.</td></tr>') + "</tbody>",
      "    </table>",
      "  </div>",
      "</section>"
    ].join("\n");

    var statusSel = document.getElementById("adm-res-status");
    var cancelChk = document.getElementById("adm-res-cancel-only");
    var qInput = document.getElementById("adm-res-q");
    statusSel.value = state.status;

    var reload = function () {
      renderReservations({ status: statusSel.value, cancelOnly: cancelChk.checked, q: qInput.value.trim() });
    };
    statusSel.addEventListener("change", reload);
    cancelChk.addEventListener("change", reload);
    qInput.addEventListener("change", reload);

    contentEl.querySelectorAll("[data-res-action]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var action = btn.dataset.resAction;
        var id = btn.dataset.id;
        btn.disabled = true;
        try {
          if (action === "confirm") await O.api.post("/api/admin/reservations/" + encodeURIComponent(id) + "/confirm", {});
          else if (action === "reject") await O.api.post("/api/admin/reservations/" + encodeURIComponent(id) + "/reject", { notes: "Declined by admin." });
          else if (action === "complete") await O.api.post("/api/admin/reservations/" + encodeURIComponent(id) + "/complete", {});
          else if (action === "approve-cancel") await O.api.post("/api/admin/reservations/" + encodeURIComponent(id) + "/cancellation-decision", { decision: "approve" });
          else if (action === "reject-cancel") await O.api.post("/api/admin/reservations/" + encodeURIComponent(id) + "/cancellation-decision", { decision: "reject" });
          await refreshNavBadges();
          reload();
        } catch (err) {
          alert(err.message);
          btn.disabled = false;
        }
      });
    });
  }

  /* ---------------- 3. PAYMENTS & TRANSACTIONS ---------------- */
  async function renderPayments(filterState) {
    var state = filterState || { status: "all", method: "all" };
    var data = await O.api.get("/api/admin/payments?status=" + encodeURIComponent(state.status) + "&method=" + encodeURIComponent(state.method));
    var items = data.payments || [];

    contentEl.innerHTML = [
      '<section class="od-card od-card--light">',
      '  <div class="admin-section-head">',
      "    <div><h2>Payments &amp; Transaction Verification</h2><p class=\"od-muted\">Verify bank transfers &amp; cash payments, inspect receipts, and manage refunds.</p></div>",
      '    <div class="admin-filters">',
      '      <select id="adm-pay-status"><option value="all">All Payment Statuses</option><option value="pending">Pending</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="refunded">Refunded</option></select>',
      '      <select id="adm-pay-method"><option value="all">All Methods</option><option value="gcash">GCash</option><option value="maya">Maya</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option><option value="cash">Cash</option></select>',
      "    </div>",
      "  </div>",
      '  <div class="admin-table-wrap">',
      '    <table class="admin-table">',
      "      <thead><tr><th>TXN / Receipt</th><th>Reservation</th><th>Channel</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>",
      "      <tbody>" + (items.length ? items.map(function (p) {
        var actions = [];
        if (p.status === "pending") {
          actions.push('<button type="button" class="adm-btn is-ok" data-pay-action="verify-paid" data-id="' + O.esc(p.id) + '">Verify Paid</button>');
          actions.push('<button type="button" class="adm-btn is-danger" data-pay-action="verify-failed" data-id="' + O.esc(p.id) + '">Mark Failed</button>');
        }
        if (p.status === "paid") {
          actions.push('<button type="button" class="adm-btn is-warn" data-pay-action="refund" data-id="' + O.esc(p.id) + '">Refund</button>');
        }
        actions.push('<a class="adm-btn" href="confirmation.html?id=' + encodeURIComponent(p.reservationId) + '">Receipt</a>');
        return [
          "<tr>",
          "  <td><strong>" + O.esc(p.id) + "</strong><br><small>" + O.esc(p.receiptNumber) + "</small></td>",
          "  <td><strong>" + O.esc(p.reservationId) + "</strong><br><small>" + O.esc(p.guestName) + " · " + O.esc(p.listingTitle) + "</small></td>",
          "  <td>" + O.esc(O.methodLabel(p.method)) + "<br><small>" + O.esc(p.maskedAccount || p.gatewayReference) + "</small></td>",
          "  <td><strong>" + O.formatMoney(p.amount) + "</strong>" + (p.refundedAmount > 0 ? "<br><small>Refunded " + O.formatMoney(p.refundedAmount) + "</small>" : "") + "</td>",
          "  <td>" + O.paymentStatusBadge(p.status) + "</td>",
          '  <td class="adm-actions-cell">' + actions.join(" ") + "</td>",
          "</tr>"
        ].join("");
      }).join("") : '<tr><td colspan="6">No payment records found.</td></tr>') + "</tbody>",
      "    </table>",
      "  </div>",
      "</section>"
    ].join("\n");

    var sEl = document.getElementById("adm-pay-status");
    var mEl = document.getElementById("adm-pay-method");
    sEl.value = state.status;
    mEl.value = state.method;
    var reload = function () { renderPayments({ status: sEl.value, method: mEl.value }); };
    sEl.addEventListener("change", reload);
    mEl.addEventListener("change", reload);

    contentEl.querySelectorAll("[data-pay-action]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var action = btn.dataset.payAction;
        var id = btn.dataset.id;
        btn.disabled = true;
        try {
          if (action === "verify-paid") await O.api.post("/api/admin/payments/" + encodeURIComponent(id) + "/verify", { status: "paid" });
          else if (action === "verify-failed") await O.api.post("/api/admin/payments/" + encodeURIComponent(id) + "/verify", { status: "failed" });
          else if (action === "refund") await O.api.post("/api/admin/payments/" + encodeURIComponent(id) + "/refund", {});
          await refreshNavBadges();
          reload();
        } catch (err) {
          alert(err.message);
          btn.disabled = false;
        }
      });
    });
  }

  /* ---------------- 4. LISTINGS CRUD (STAYS, TOURS & ACTIVITIES) ---------------- */
  async function renderListings() {
    var data = await O.api.get("/api/admin/listings");
    var items = data.listings || [];

    contentEl.innerHTML = [
      '<section class="od-card od-card--light">',
      '  <div class="admin-section-head">',
      "    <div><h2>Accommodations, Tours &amp; Activities</h2><p class=\"od-muted\">Manage inventory, pricing, confirmation rules, and cancellation policies.</p></div>",
      '    <button type="button" class="btn" id="adm-new-listing"><i class="bx bx-plus"></i> ADD LISTING</button>',
      "  </div>",
      '  <div class="admin-table-wrap">',
      '    <table class="admin-table">',
      "      <thead><tr><th>Listing</th><th>Category</th><th>Rate</th><th>Capacity</th><th>Rules</th><th>Status</th><th>Actions</th></tr></thead>",
      "      <tbody>" + items.map(function (l) {
        return [
          "<tr>",
          "  <td><strong>" + O.esc(l.title) + "</strong><br><small>" + O.esc(l.area) + "</small></td>",
          "  <td>" + O.esc(l.kind.toUpperCase()) + "<br><small>" + O.esc(l.typeLabel) + "</small></td>",
          "  <td><strong>" + O.formatMoney(l.price) + "</strong> / " + O.esc(l.pricingUnit) + "</td>",
          "  <td>" + l.totalUnits + (l.kind === "accommodation" ? " rooms" : " spots") + "<br><small>Max " + l.maxGuests + " guests</small></td>",
          "  <td>" + (l.autoConfirm ? "Auto-confirm" : "Manual approval") + "<br><small>" + O.esc(l.cancellationPolicy) + " (" + l.refundPercent + "%)</small></td>",
          "  <td>" + (l.isActive ? '<span class="od-badge badge--confirmed">ACTIVE</span>' : '<span class="od-badge badge--cancelled">HIDDEN</span>') + "</td>",
          '  <td class="adm-actions-cell"><button type="button" class="adm-btn" data-edit-listing="' + O.esc(l.id) + '">Edit</button> <button type="button" class="adm-btn" data-toggle-listing="' + O.esc(l.id) + '" data-active="' + (l.isActive ? "1" : "0") + '">' + (l.isActive ? "Deactivate" : "Activate") + "</button></td>",
          "</tr>"
        ].join("");
      }).join("") + "</tbody>",
      "    </table>",
      "  </div>",
      "</section>"
    ].join("\n");

    document.getElementById("adm-new-listing").addEventListener("click", function () { openListingModal(null); });
    contentEl.querySelectorAll("[data-edit-listing]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var found = items.find(function (x) { return x.id === btn.dataset.editListing; });
        openListingModal(found);
      });
    });
    contentEl.querySelectorAll("[data-toggle-listing]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var currentlyActive = btn.dataset.active === "1";
        await O.api.put("/api/admin/listings/" + encodeURIComponent(btn.dataset.toggleListing), { isActive: !currentlyActive });
        renderListings();
      });
    });
  }

  function openListingModal(existing) {
    var l = existing || {
      kind: "tour",
      title: "",
      area: "",
      price: 1500,
      totalUnits: 10,
      maxGuests: 6,
      typeLabel: "Guided Tour",
      description: "",
      autoConfirm: true,
      cancellationPolicy: "flexible",
      timeSlots: ["08:00 AM", "01:30 PM"]
    };
    var modal = O.openModal([
      '<div class="admin-modal-form">',
      "  <h2>" + (existing ? "Edit Listing: " + O.esc(l.title) : "Create New Listing") + "</h2>",
      '  <form id="adm-listing-form" class="od-form-grid">',
      '    <div class="od-field"><label>Kind</label><select id="lf-kind"><option value="accommodation">Accommodation</option><option value="tour">Guided Tour</option><option value="activity">Activity</option></select></div>',
      '    <div class="od-field"><label>Type Label</label><input id="lf-type" type="text" value="' + O.esc(l.typeLabel) + '" required></div>',
      '    <div class="od-field od-field--span"><label>Title</label><input id="lf-title" type="text" value="' + O.esc(l.title) + '" required></div>',
      '    <div class="od-field od-field--span"><label>Area / Location</label><input id="lf-area" type="text" value="' + O.esc(l.area) + '" required></div>',
      '    <div class="od-field"><label>Price (PHP)</label><input id="lf-price" type="number" min="100" value="' + l.price + '" required></div>',
      '    <div class="od-field"><label>Rooms / Slot Capacity</label><input id="lf-units" type="number" min="1" value="' + l.totalUnits + '" required></div>',
      '    <div class="od-field"><label>Max Guests</label><input id="lf-guests" type="number" min="1" value="' + l.maxGuests + '" required></div>',
      '    <div class="od-field"><label>Cancellation Policy</label><select id="lf-policy"><option value="flexible">Flexible (100%)</option><option value="moderate">Moderate (50%)</option><option value="strict">Strict (0%)</option></select></div>',
      '    <div class="od-field od-field--span"><label>Time Slots (comma-separated, for tours/activities)</label><input id="lf-slots" type="text" value="' + O.esc((l.timeSlots || []).join(", ")) + '"></div>',
      '    <div class="od-field od-field--span"><label>Description</label><textarea id="lf-desc" rows="3" required>' + O.esc(l.description) + "</textarea></div>",
      '    <label class="od-field--span admin-check" style="color:var(--color-mist)"><input type="checkbox" id="lf-autoconfirm"' + (l.autoConfirm ? " checked" : "") + "> Auto-confirm immediately after online payment</label>",
      '    <p class="od-form-error od-field--span" id="lf-err"></p>',
      '    <div class="od-field--span" style="display:flex;gap:10px;justify-content:flex-end"><button type="button" class="hotel-cancel-keep" data-close>Cancel</button><button type="submit" class="btn">SAVE LISTING</button></div>',
      "  </form>",
      "</div>"
    ].join("\n"), { label: existing ? "Edit Listing" : "New Listing" });

    modal.root.querySelector("#lf-kind").value = l.kind;
    modal.root.querySelector("#lf-policy").value = l.cancellationPolicy;

    modal.root.querySelector("#adm-listing-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var slotsRaw = modal.root.querySelector("#lf-slots").value;
      var slots = slotsRaw ? slotsRaw.split(",").map(function (s) { return s.trim(); }).filter(Boolean) : [];
      var pol = modal.root.querySelector("#lf-policy").value;
      var payload = {
        kind: modal.root.querySelector("#lf-kind").value,
        typeLabel: modal.root.querySelector("#lf-type").value.trim(),
        title: modal.root.querySelector("#lf-title").value.trim(),
        area: modal.root.querySelector("#lf-area").value.trim(),
        price: Number(modal.root.querySelector("#lf-price").value),
        totalUnits: Number(modal.root.querySelector("#lf-units").value),
        maxGuests: Number(modal.root.querySelector("#lf-guests").value),
        cancellationPolicy: pol,
        refundPercent: pol === "flexible" ? 100 : pol === "moderate" ? 50 : 0,
        timeSlots: slots,
        description: modal.root.querySelector("#lf-desc").value.trim(),
        autoConfirm: modal.root.querySelector("#lf-autoconfirm").checked
      };
      try {
        if (existing) await O.api.put("/api/admin/listings/" + encodeURIComponent(existing.id), payload);
        else await O.api.post("/api/admin/listings", payload);
        modal.close();
        renderListings();
      } catch (err) {
        modal.root.querySelector("#lf-err").textContent = err.message;
      }
    });
  }

  /* ---------------- 5. DESTINATIONS CRUD ---------------- */
  async function renderDestinations(queryText) {
    var data = await O.api.get("/api/admin/destinations");
    var q = (queryText || "").toLowerCase();
    var items = (data.destinations || []).filter(function (d) {
      return !q || (d.title + " " + d.address + " " + d.label).toLowerCase().includes(q);
    });

    contentEl.innerHTML = [
      '<section class="od-card od-card--light">',
      '  <div class="admin-section-head">',
      "    <div><h2>Destinations &amp; Attractions</h2><p class=\"od-muted\">Manage Cebu attractions displayed on the public Destinations directory and Interactive Map.</p></div>",
      '    <div class="admin-filters"><input type="search" id="adm-dest-q" placeholder="Filter destinations..." value="' + O.esc(queryText || "") + '"><button type="button" class="btn" id="adm-new-dest"><i class="bx bx-plus"></i> ADD DESTINATION</button></div>',
      "  </div>",
      '  <div class="admin-table-wrap">',
      '    <table class="admin-table">',
      "      <thead><tr><th>Destination</th><th>Category</th><th>Region / Address</th><th>Status</th><th>Actions</th></tr></thead>",
      "      <tbody>" + items.slice(0, 30).map(function (d) {
        return [
          "<tr>",
          "  <td><strong>" + O.esc(d.title) + "</strong><br><small>" + O.esc(d.hours) + "</small></td>",
          "  <td>" + O.esc(d.label) + "</td>",
          "  <td>" + O.esc(d.address) + "<br><small>" + O.esc(d.region) + "</small></td>",
          "  <td>" + (d.isActive ? '<span class="od-badge badge--confirmed">ACTIVE</span>' : '<span class="od-badge badge--cancelled">HIDDEN</span>') + "</td>",
          '  <td class="adm-actions-cell"><button type="button" class="adm-btn" data-edit-dest="' + O.esc(d.id) + '">Edit</button> <button type="button" class="adm-btn" data-toggle-dest="' + O.esc(d.id) + '" data-active="' + (d.isActive ? "1" : "0") + '">' + (d.isActive ? "Hide" : "Show") + "</button></td>",
          "</tr>"
        ].join("");
      }).join("") + "</tbody>",
      "    </table>",
      "  </div>",
      "</section>"
    ].join("\n");

    document.getElementById("adm-dest-q").addEventListener("change", function (e) {
      renderDestinations(e.target.value.trim());
    });
    document.getElementById("adm-new-dest").addEventListener("click", function () { openDestModal(null); });
    contentEl.querySelectorAll("[data-edit-dest]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openDestModal(items.find(function (x) { return x.id === btn.dataset.editDest; }));
      });
    });
    contentEl.querySelectorAll("[data-toggle-dest]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var active = btn.dataset.active === "1";
        await O.api.put("/api/admin/destinations/" + encodeURIComponent(btn.dataset.toggleDest), { isActive: !active });
        renderDestinations(q);
      });
    });
  }

  function openDestModal(existing) {
    var d = existing || { title: "", address: "", region: "city", cats: ["p"], hours: "Open daily", fee: "Free", short: "" };
    var modal = O.openModal([
      '<div class="admin-modal-form">',
      "  <h2>" + (existing ? "Edit Destination" : "Add Destination") + "</h2>",
      '  <form id="adm-dest-form" class="od-form-grid">',
      '    <div class="od-field od-field--span"><label>Title</label><input id="df-title" type="text" value="' + O.esc(d.title) + '" required></div>',
      '    <div class="od-field od-field--span"><label>Address</label><input id="df-address" type="text" value="' + O.esc(d.address) + '" required></div>',
      '    <div class="od-field"><label>Category</label><select id="df-cat"><option value="h">Heritage &amp; Culture</option><option value="b">Beaches &amp; Island</option><option value="p">Parks &amp; Nature</option><option value="w">Waterfalls &amp; Adventure</option><option value="m">Marine Attractions</option><option value="f">Festivals &amp; Events</option></select></div>',
      '    <div class="od-field"><label>Region</label><select id="df-region"><option value="city">Cebu City</option><option value="mactan">Mactan</option><option value="south">South Cebu</option><option value="north">North Cebu</option><option value="west">West Cebu</option><option value="uplands">Uplands</option><option value="camotes">Camotes</option></select></div>',
      '    <div class="od-field"><label>Hours</label><input id="df-hours" type="text" value="' + O.esc(d.hours) + '"></div>',
      '    <div class="od-field"><label>Entrance Fee</label><input id="df-fee" type="text" value="' + O.esc(d.fee) + '"></div>',
      '    <div class="od-field od-field--span"><label>Short Summary</label><textarea id="df-short" rows="3">' + O.esc(d.short) + "</textarea></div>",
      '    <p class="od-form-error od-field--span" id="df-err"></p>',
      '    <div class="od-field--span" style="display:flex;gap:10px;justify-content:flex-end"><button type="button" class="hotel-cancel-keep" data-close>Cancel</button><button type="submit" class="btn">SAVE DESTINATION</button></div>',
      "  </form>",
      "</div>"
    ].join("\n"), { label: existing ? "Edit Destination" : "Add Destination" });

    modal.root.querySelector("#df-cat").value = (d.cats && d.cats[0]) || "p";
    modal.root.querySelector("#df-region").value = d.region || "city";

    modal.root.querySelector("#adm-dest-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var payload = {
        title: modal.root.querySelector("#df-title").value.trim(),
        address: modal.root.querySelector("#df-address").value.trim(),
        cats: [modal.root.querySelector("#df-cat").value],
        region: modal.root.querySelector("#df-region").value,
        hours: modal.root.querySelector("#df-hours").value.trim(),
        fee: modal.root.querySelector("#df-fee").value.trim(),
        short: modal.root.querySelector("#df-short").value.trim()
      };
      try {
        if (existing) await O.api.put("/api/admin/destinations/" + encodeURIComponent(existing.id), payload);
        else await O.api.post("/api/admin/destinations", payload);
        modal.close();
        renderDestinations();
      } catch (err) {
        modal.root.querySelector("#df-err").textContent = err.message;
      }
    });
  }

  /* ---------------- 6. CUSTOMER ACCOUNTS ---------------- */
  async function renderCustomers() {
    var data = await O.api.get("/api/admin/customers");
    var items = data.customers || [];

    contentEl.innerHTML = [
      '<section class="od-card od-card--light">',
      '  <div class="admin-section-head"><div><h2>Customer &amp; User Accounts</h2><p class="od-muted">Review registered travelers, lifetime spend, and account status.</p></div></div>',
      '  <div class="admin-table-wrap">',
      '    <table class="admin-table">',
      "      <thead><tr><th>User</th><th>Contact</th><th>Role</th><th>Bookings / Spend</th><th>Status</th><th>Actions</th></tr></thead>",
      "      <tbody>" + items.map(function (c) {
        var toggleBtn = c.role === "admin"
          ? "<small>Protected</small>"
          : '<button type="button" class="adm-btn" data-cust-id="' + c.id + '" data-next="' + (c.status === "active" ? "suspended" : "active") + '">' + (c.status === "active" ? "Suspend" : "Activate") + "</button>";
        return [
          "<tr>",
          "  <td><strong>" + O.esc(c.name) + "</strong><br><small>Joined " + O.esc(O.formatDate(c.createdAt)) + "</small></td>",
          "  <td>" + O.esc(c.email) + "<br><small>" + O.esc(c.phone || "—") + "</small></td>",
          "  <td>" + O.esc(c.role.toUpperCase()) + "</td>",
          "  <td>" + c.bookingCount + " bookings<br><small>" + O.formatMoney(c.totalSpent) + " paid</small></td>",
          "  <td>" + (c.status === "active" ? '<span class="od-badge badge--confirmed">ACTIVE</span>' : '<span class="od-badge badge--rejected">SUSPENDED</span>') + "</td>",
          "  <td>" + toggleBtn + "</td>",
          "</tr>"
        ].join("");
      }).join("") + "</tbody>",
      "    </table>",
      "  </div>",
      "</section>"
    ].join("\n");

    contentEl.querySelectorAll("[data-cust-id]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        await O.api.put("/api/admin/customers/" + btn.dataset.custId + "/status", { status: btn.dataset.next });
        renderCustomers();
      });
    });
  }

  /* ---------------- 7. REPORTS & EXPORTS ---------------- */
  async function renderReports(filterState) {
    var state = filterState || { from: "", to: "", status: "all", method: "all" };
    var params = new URLSearchParams();
    if (state.from) params.set("from", state.from);
    if (state.to) params.set("to", state.to);
    if (state.status !== "all") params.set("status", state.status);
    if (state.method !== "all") params.set("method", state.method);

    var data = await O.api.get("/api/admin/reports?" + params.toString());
    var s = data.summary;
    var rows = data.rows || [];
    var csvParams = new URLSearchParams(params);
    csvParams.set("format", "csv");

    contentEl.innerHTML = [
      '<section class="od-card od-card--light">',
      '  <div class="admin-section-head no-print">',
      "    <div><h2>Reservation &amp; Transaction Reports</h2><p class=\"od-muted\">Filter by date, booking status, or payment channel and export CSV or print.</p></div>",
      '    <div class="admin-filters">',
      '      <input type="date" id="rep-from" value="' + O.esc(state.from) + '" aria-label="From date">',
      '      <input type="date" id="rep-to" value="' + O.esc(state.to) + '" aria-label="To date">',
      '      <select id="rep-status"><option value="all">All Statuses</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>',
      '      <select id="rep-method"><option value="all">All Methods</option><option value="gcash">GCash</option><option value="maya">Maya</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option><option value="cash">Cash</option></select>',
      '      <a class="btn" href="/api/admin/reports?' + csvParams.toString() + '"><i class="bx bx-download"></i> EXPORT CSV</a>',
      '      <button type="button" class="adm-btn" id="rep-print"><i class="bx bx-printer"></i> Print</button>',
      "    </div>",
      "  </div>",
      '  <div class="admin-kpi-grid" style="margin-bottom:18px">',
      '    <div class="admin-kpi"><span>MATCHING BOOKINGS</span><strong>' + s.totalBookings + "</strong></div>",
      '    <div class="admin-kpi"><span>GROSS VOLUME</span><strong>' + O.formatMoney(s.grossVolume) + "</strong></div>",
      '    <div class="admin-kpi"><span>COLLECTED REVENUE</span><strong>' + O.formatMoney(s.collectedRevenue) + "</strong></div>",
      '    <div class="admin-kpi"><span>REFUNDED TOTAL</span><strong>' + O.formatMoney(s.refundedTotal) + "</strong></div>",
      "  </div>",
      '  <div class="admin-table-wrap">',
      '    <table class="admin-table">',
      "      <thead><tr><th>Ref #</th><th>Listing</th><th>Guest</th><th>Dates</th><th>Booking Status</th><th>Payment</th><th>Total</th></tr></thead>",
      "      <tbody>" + (rows.length ? rows.map(function (r) {
        return "<tr><td><strong>" + O.esc(r.id) + "</strong></td><td>" + O.esc(r.listing_title) + "</td><td>" + O.esc(r.guest_name) + "</td><td>" + O.esc(r.checkin_date) + "</td><td>" + O.esc(r.status.toUpperCase()) + "</td><td>" + O.esc((r.payment_method || "—") + " (" + (r.payment_status || "unpaid") + ")") + "</td><td><strong>" + O.formatMoney(r.total_amount) + "</strong></td></tr>";
      }).join("") : '<tr><td colspan="7">No records match these report filters.</td></tr>') + "</tbody>",
      "    </table>",
      "  </div>",
      "</section>"
    ].join("\n");

    var fEl = document.getElementById("rep-from");
    var tEl = document.getElementById("rep-to");
    var stEl = document.getElementById("rep-status");
    var mtEl = document.getElementById("rep-method");
    stEl.value = state.status;
    mtEl.value = state.method;

    var reload = function () {
      renderReports({ from: fEl.value, to: tEl.value, status: stEl.value, method: mtEl.value });
    };
    [fEl, tEl, stEl, mtEl].forEach(function (el) { el.addEventListener("change", reload); });
    document.getElementById("rep-print").addEventListener("click", function () { window.print(); });
  }

  init();
})();
