/* ODYSSEY - Booking.com-inspired checkout & multi-method payment flow. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var root = document.getElementById("checkout-root");
  if (!root) return;

  var params = new URLSearchParams(window.location.search);
  var reservationId = params.get("reservationId") || "";

  async function init() {
    var user = await O.auth.requireUser();
    if (!user) return;

    if (!reservationId) {
      root.innerHTML = '<div class="od-card od-card--light"><h1>Missing Reservation</h1><p>Select a reservation from your bookings list to complete payment.</p><a class="btn" href="reservations.html">GO TO MY RESERVATIONS</a></div>';
      return;
    }

    var data;
    try {
      data = await O.api.get("/api/reservations/" + encodeURIComponent(reservationId));
    } catch (err) {
      root.innerHTML = '<div class="od-card od-card--light"><h1>Reservation Unavailable</h1><p>' + O.esc(err.message) + '</p><a class="btn" href="reservations.html">BACK TO RESERVATIONS</a></div>';
      return;
    }

    var r = data.reservation;
    if (r.paymentStatus === "paid") {
      window.location.href = "confirmation.html?id=" + encodeURIComponent(r.id);
      return;
    }

    var methods = r.supportedMethods && r.supportedMethods.length
      ? r.supportedMethods
      : ["gcash", "maya", "card", "bank_transfer"];

    var methodMeta = {
      gcash: { label: "GCash E-Wallet", icon: "bx-wallet", desc: "Instant online verification" },
      maya: { label: "Maya Wallet", icon: "bx-mobile-alt", desc: "Instant online verification" },
      card: { label: "Credit / Debit Card", icon: "bx-credit-card", desc: "Tokenized gateway (card numbers never stored)" },
      bank_transfer: { label: "Bank Transfer", icon: "bx-buildings", desc: "BPI / BDO transfer · verified by Odyssey Admin" },
      cash: { label: "Cash on Arrival", icon: "bx-money", desc: "Pay directly at check-in / meetup" }
    };

    var methodCards = methods.map(function (m, idx) {
      var info = methodMeta[m] || { label: m, icon: "bx-credit-card", desc: "" };
      return [
        '<label class="pay-method-option">',
        '  <input type="radio" name="paymentMethod" value="' + O.esc(m) + '"' + (idx === 0 ? " checked" : "") + ">",
        '  <span class="pay-method-box">',
        '    <i class="bx ' + info.icon + '" aria-hidden="true"></i>',
        "    <span><strong>" + O.esc(info.label) + "</strong><small>" + O.esc(info.desc) + "</small></span>",
        "  </span>",
        "</label>"
      ].join("\n");
    }).join("");

    var isStay = r.listingKind === "accommodation";
    var dateSummary = isStay
      ? O.formatDate(r.checkinDate) + " → " + O.formatDate(r.checkoutDate) + " (" + r.nightsOrQty + (r.nightsOrQty === 1 ? " night)" : " nights)")
      : O.formatDate(r.checkinDate) + (r.timeSlot ? " · " + r.timeSlot : "");

    root.innerHTML = [
      '<div class="bk-steps" aria-label="Booking progress">',
      '  <span class="is-done"><strong><i class="bx bx-check"></i></strong> Select Dates &amp; Guests</span>',
      '  <span class="is-active"><strong>2</strong> Review &amp; Payment</span>',
      '  <span><strong>3</strong> Confirmation &amp; Receipt</span>',
      "</div>",
      '<header class="checkout-head">',
      '  <p class="hotels-eyebrow">SECURE CHECKOUT · REF ' + O.esc(r.id) + "</p>",
      "  <h1>REVIEW &amp; COMPLETE PAYMENT</h1>",
      "</header>",
      '<div class="checkout-layout">',
      '  <section class="od-card od-card--light">',
      "    <h2>Choose Payment Method</h2>",
      '    <p class="od-muted">All online card payments are tokenized via gateway simulation. Odyssey never stores full card numbers or CVV codes.</p>',
      '    <form id="checkout-form" novalidate>',
      '      <div class="pay-methods-grid">' + methodCards + "</div>",
      '      <div id="pay-method-fields" class="pay-method-fields"></div>',
      '      <label class="pay-sim-toggle"><input type="checkbox" id="simulate-fail"> <span>Test mode: simulate a declined/failed payment transaction</span></label>',
      '      <p class="od-form-error" id="checkout-error" role="alert"></p>',
      '      <div class="checkout-actions">',
      '        <button type="submit" class="btn od-btn-full" id="pay-submit-btn">COMPLETE PAYMENT · ' + O.formatMoney(r.totalAmount) + ' <span class="arr" aria-hidden="true"></span></button>',
      '        <a class="checkout-later-link" href="reservations.html">Save as Pending &amp; Pay Later</a>',
      "      </div>",
      "    </form>",
      "  </section>",
      '  <aside class="od-card od-card--light checkout-summary">',
      '    <div class="checkout-listing">',
      '      <img src="' + O.esc(O.root + r.listingPhoto) + '" alt="' + O.esc(r.listingTitle) + '">',
      '      <div><span class="od-kicker">' + O.esc(r.listingKind.toUpperCase()) + "</span><h3>" + O.esc(r.listingTitle) + "</h3><p>" + O.esc(r.listingArea) + "</p></div>",
      "    </div>",
      '    <dl class="checkout-facts">',
      "      <div><dt>Booking Reference</dt><dd><strong>" + O.esc(r.id) + "</strong></dd></div>",
      "      <div><dt>Schedule</dt><dd>" + O.esc(dateSummary) + "</dd></div>",
      "      <div><dt>Guests</dt><dd>" + r.guests + (r.guests === 1 ? " guest" : " guests") + "</dd></div>",
      "      <div><dt>Lead Guest</dt><dd>" + O.esc(r.guestName) + " (" + O.esc(r.guestEmail) + ")</dd></div>",
      "    </dl>",
      '    <div class="hotel-price-breakdown">',
      "      <h2>Payment Breakdown</h2>",
      "      <p><span>Subtotal</span><strong>" + O.formatMoney(r.subtotal) + "</strong></p>",
      "      <p><span>Service fee (10%)</span><strong>" + O.formatMoney(r.serviceFee) + "</strong></p>",
      "      <p><span>Tourism tax (5%)</span><strong>" + O.formatMoney(r.taxes) + "</strong></p>",
      '      <p class="hotel-estimated-total"><span>Total Due</span><strong>' + O.formatMoney(r.totalAmount) + "</strong></p>",
      "    </div>",
      '    <div class="checkout-policy-box">',
      "      <strong>Cancellation Policy (" + O.esc(r.cancellationPolicyInfo.policy.toUpperCase()) + ")</strong>",
      "      <p>" + O.esc(r.cancellationPolicyInfo.policyNote) + "</p>",
      "    </div>",
      "  </aside>",
      "</div>"
    ].join("\n");

    var fieldsBox = document.getElementById("pay-method-fields");
    var form = document.getElementById("checkout-form");
    var errEl = document.getElementById("checkout-error");
    var submitBtn = document.getElementById("pay-submit-btn");

    function renderMethodFields(method) {
      if (method === "gcash" || method === "maya") {
        var label = method === "gcash" ? "GCash" : "Maya";
        fieldsBox.innerHTML = [
          '<div class="od-field">',
          '  <label for="wallet-mobile">' + label + " Registered Mobile Number</label>",
          '  <input id="wallet-mobile" type="tel" value="' + O.esc(r.guestPhone || "+63 917 555 0148") + '" required>',
          "</div>"
        ].join("\n");
        submitBtn.innerHTML = "PAY VIA " + label.toUpperCase() + " · " + O.formatMoney(r.totalAmount) + ' <span class="arr" aria-hidden="true"></span>';
      } else if (method === "card") {
        fieldsBox.innerHTML = [
          '<div class="od-form-grid">',
          '  <div class="od-field od-field--span"><label for="card-holder">Cardholder Name</label><input id="card-holder" type="text" value="' + O.esc(r.guestName) + '" required></div>',
          '  <div class="od-field"><label for="card-brand">Card Network</label><select id="card-brand"><option value="Visa">Visa</option><option value="Mastercard">Mastercard</option><option value="JCB">JCB</option></select></div>',
          '  <div class="od-field"><label for="card-last4">Card Number (Demo — only last 4 tokenized)</label><input id="card-last4" type="text" maxlength="19" placeholder="4242 4242 4242 4242" value="4242 4242 4242 4242" required></div>',
          "</div>"
        ].join("\n");
        submitBtn.innerHTML = "PAY WITH CARD · " + O.formatMoney(r.totalAmount) + ' <span class="arr" aria-hidden="true"></span>';
      } else if (method === "bank_transfer") {
        fieldsBox.innerHTML = [
          '<div class="checkout-bank-info">',
          "  <p><strong>Odyssey Cebu Tourism Escrow (BPI / BDO):</strong> Account #0049-8821-77 · Transfer exact total and enter your bank reference below for admin verification.</p>",
          "</div>",
          '<div class="od-form-grid">',
          '  <div class="od-field"><label for="bank-name">Source Bank</label><select id="bank-name"><option value="BPI">BPI</option><option value="BDO">BDO</option><option value="UnionBank">UnionBank</option><option value="Metrobank">Metrobank</option></select></div>',
          '  <div class="od-field"><label for="bank-ref">Transfer Reference #</label><input id="bank-ref" type="text" placeholder="e.g. BPI9930182" required></div>',
          "</div>"
        ].join("\n");
        submitBtn.innerHTML = "SUBMIT BANK TRANSFER · " + O.formatMoney(r.totalAmount) + ' <span class="arr" aria-hidden="true"></span>';
      } else {
        fieldsBox.innerHTML = '<div class="checkout-bank-info"><p><strong>Cash on Arrival:</strong> Your reservation will be recorded as pending payment verification. Settle ' + O.formatMoney(r.totalAmount) + " directly upon arrival or meetup.</p></div>";
        submitBtn.innerHTML = "RESERVE WITH CASH ON ARRIVAL · " + O.formatMoney(r.totalAmount) + ' <span class="arr" aria-hidden="true"></span>';
      }
    }

    var checkedRadio = form.querySelector('input[name="paymentMethod"]:checked');
    renderMethodFields(checkedRadio ? checkedRadio.value : methods[0]);

    form.addEventListener("change", function (e) {
      if (e.target.name === "paymentMethod") {
        errEl.textContent = "";
        renderMethodFields(e.target.value);
      }
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      errEl.textContent = "";
      var method = form.querySelector('input[name="paymentMethod"]:checked').value;
      var simulateOutcome = document.getElementById("simulate-fail").checked ? "failed" : "default";

      var payload = { method: method, simulateOutcome: simulateOutcome };
      if (method === "gcash" || method === "maya") {
        payload.walletMobile = document.getElementById("wallet-mobile").value.trim();
      } else if (method === "card") {
        var digits = document.getElementById("card-last4").value.replace(/\D/g, "");
        if (digits.length < 4) {
          errEl.textContent = "Enter at least the last 4 digits of your card.";
          return;
        }
        payload.cardBrand = document.getElementById("card-brand").value;
        payload.cardLast4 = digits.slice(-4);
      } else if (method === "bank_transfer") {
        payload.bankName = document.getElementById("bank-name").value;
        payload.referenceInput = document.getElementById("bank-ref").value.trim();
      }

      submitBtn.disabled = true;
      try {
        var result = await O.api.post("/api/reservations/" + encodeURIComponent(r.id) + "/pay", payload);
        var updated = result.reservation;
        if (updated.paymentStatus === "failed") {
          errEl.textContent = (updated.latestPayment && updated.latestPayment.failureReason) ||
            "Payment failed. Please retry or choose another payment method.";
          submitBtn.disabled = false;
          return;
        }
        window.location.href = "confirmation.html?id=" + encodeURIComponent(updated.id);
      } catch (err) {
        errEl.textContent = err.message || "Payment could not be processed.";
        submitBtn.disabled = false;
      }
    });
  }

  init();
})();
