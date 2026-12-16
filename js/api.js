/* ODYSSEY - shared REST API client, auth helpers, and formatting utilities. */
(function () {
  "use strict";

  var O = (window.Odyssey = window.Odyssey || {});
  var root = document.body.dataset.root || "";
  O.root = root;

  function isHttpOrigin() {
    return window.location.protocol === "http:" || window.location.protocol === "https:";
  }

  async function request(path, options) {
    if (!isHttpOrigin()) {
      throw new Error("Start the Odyssey Node server (npm start) and open http://127.0.0.1:3000 to use live bookings and accounts.");
    }
    var opts = Object.assign(
      {
        method: "GET",
        credentials: "same-origin",
        headers: {}
      },
      options || {}
    );
    if (opts.body && typeof opts.body !== "string") {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(opts.body);
    }
    var response = await fetch(path, opts);
    var contentType = response.headers.get("content-type") || "";
    var data = contentType.includes("application/json") ? await response.json() : await response.text();
    if (!response.ok) {
      var err = new Error((data && data.error) || "Request failed (" + response.status + ")");
      err.status = response.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  O.api = {
    get: function (path) { return request(path, { method: "GET" }); },
    post: function (path, body) { return request(path, { method: "POST", body: body || {} }); },
    put: function (path, body) { return request(path, { method: "PUT", body: body || {} }); },
    del: function (path) { return request(path, { method: "DELETE" }); }
  };

  var cachedAuth = null;

  O.auth = {
    getSession: async function (force) {
      if (!isHttpOrigin()) return { user: null, unreadNotifications: 0 };
      if (cachedAuth && !force) return cachedAuth;
      try {
        cachedAuth = await O.api.get("/api/auth/me");
      } catch {
        cachedAuth = { user: null, unreadNotifications: 0 };
      }
      return cachedAuth;
    },
    clearCache: function () {
      cachedAuth = null;
    },
    loginRedirectURL: function (returnTo) {
      var target = returnTo || (window.location.pathname + window.location.search);
      return root + "pages/auth.html?redirect=" + encodeURIComponent(target);
    },
    requireUser: async function (options) {
      var session = await O.auth.getSession(true);
      if (!session.user) {
        window.location.href = O.auth.loginRedirectURL();
        return null;
      }
      if (options && options.role && session.user.role !== options.role) {
        window.location.href = root + "pages/reservations.html";
        return null;
      }
      return session.user;
    },
    logout: async function () {
      try {
        await O.api.post("/api/auth/logout", {});
      } catch {
        // ignore network errors during logout
      }
      cachedAuth = { user: null, unreadNotifications: 0 };
      window.location.href = root + "pages/index.html";
    }
  };

  O.formatMoney = function (amount) {
    return "PHP " + Number(amount || 0).toLocaleString("en-PH");
  };

  O.formatDate = function (isoDate) {
    if (!isoDate) return "";
    var d = new Date(isoDate.slice(0, 10) + "T00:00:00");
    if (Number.isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  };

  O.formatDateTime = function (iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  };

  O.esc = O.esc || function (value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  O.methodLabel = function (method) {
    return {
      gcash: "GCash",
      maya: "Maya",
      card: "Credit / Debit Card",
      bank_transfer: "Bank Transfer",
      cash: "Cash on Arrival"
    }[method] || String(method || "Pending");
  };

  O.bookingStatusBadge = function (status, cancellationStatus) {
    var map = {
      pending: { label: "PENDING", cls: "badge--pending" },
      confirmed: { label: "CONFIRMED", cls: "badge--confirmed" },
      completed: { label: "COMPLETED", cls: "badge--completed" },
      cancelled: { label: "CANCELLED", cls: "badge--cancelled" },
      rejected: { label: "REJECTED", cls: "badge--rejected" }
    };
    var item = map[status] || { label: String(status || "").toUpperCase(), cls: "badge--pending" };
    var extra = cancellationStatus === "requested"
      ? ' <span class="od-badge badge--warning">CANCELLATION REQUESTED</span>'
      : "";
    return '<span class="od-badge ' + item.cls + '">' + O.esc(item.label) + "</span>" + extra;
  };

  O.paymentStatusBadge = function (status) {
    var map = {
      pending: { label: "PAYMENT PENDING", cls: "badge--pending" },
      paid: { label: "PAID", cls: "badge--paid" },
      failed: { label: "PAYMENT FAILED", cls: "badge--failed" },
      refunded: { label: "REFUNDED", cls: "badge--refunded" }
    };
    var item = map[status] || { label: String(status || "PENDING").toUpperCase(), cls: "badge--pending" };
    return '<span class="od-badge ' + item.cls + '">' + O.esc(item.label) + "</span>";
  };
})();
