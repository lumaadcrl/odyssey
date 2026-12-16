/* Injects the shared header + footer (one source of markup for every page) with live auth & reservations state. */
(function () {
  "use strict";

  var root = document.body.dataset.root || "";
  var page = document.body.dataset.page || "";
  var logo = '<img class="brand-icon" src="' + root + 'assets/images/brand-icon-white.png" width="50" height="50" alt="" aria-hidden="true" decoding="async">';
  var link = function (href, label, currentPage) {
    return '<a href="' + root + href + '"' + (page === currentPage ? ' aria-current="page"' : "") + ">" + label + "</a>";
  };

  var header = [
    '<header class="site-header">',
    '  <div class="container nav">',
    '    <a class="brand" href="' + root + 'pages/index.html" aria-label="Odyssey home">',
    "      " + logo,
    "      <span>ODYSSEY.</span>",
    "    </a>",
    '    <button class="nav-toggle" type="button" aria-label="Open menu" aria-controls="nav-links" aria-expanded="false">',
    '      <i class="bx bx-menu" aria-hidden="true"></i>',
    "    </button>",
    '    <nav class="nav-links" id="nav-links" aria-label="Primary">',
    "      " + link("pages/index.html", "Home", "home"),
    "      " + link("pages/destinations.html", "Destinations", "destinations"),
    "      " + link("pages/hotels.html", "Stays &amp; Tours", "hotels"),
    "      " + link("pages/explore-map.html", "Explore Map", "map"),
    "      " + link("pages/reservations.html", "Reservations", "reservations"),
    "      " + link("pages/about.html", "About", "about"),
    "      " + link("pages/contact.html", "Contact", "contact"),
    '      <div class="nav-auth-slot" id="nav-auth-slot">',
    '        <a class="btn nav-login-btn" href="' + root + 'pages/auth.html"><i class="bx bx-user" aria-hidden="true"></i> LOGIN / REGISTER</a>',
    "      </div>",
    "    </nav>",
    "  </div>",
    "</header>"
  ].join("\n");

  var footer = [
    '<footer class="site-footer">',
    '  <div class="container">',
    '    <div class="foot">',
    "      <div>",
    '        <a class="brand" href="' + root + 'pages/index.html">',
    "          " + logo,
    "          <span>ODYSSEY.</span>",
    "        </a>",
    '        <p class="tag">Discover More. Explore Beyond.</p>',
    '        <p class="about">Your guide to discovering Cebu\'s remarkable destinations, curated stays, guided tours, and unforgettable experiences.</p>',
    '        <div class="socials">',
    '          <a href="https://facebook.com" aria-label="Facebook" target="_blank" rel="noopener"><i class="bx bxl-facebook" aria-hidden="true"></i></a>',
    '          <a href="https://instagram.com" aria-label="Instagram" target="_blank" rel="noopener"><i class="bx bxl-instagram" aria-hidden="true"></i></a>',
    "        </div>",
    "      </div>",
    "      <div>",
    "        <h4>Explore &amp; Book</h4>",
    "        <ul>",
    "          <li>" + link("pages/destinations.html", "Destinations", "x") + "</li>",
    "          <li>" + link("pages/hotels.html", "Stays &amp; Tours", "x") + "</li>",
    "          <li>" + link("pages/reservations.html", "My Reservations", "x") + "</li>",
    "          <li>" + link("pages/explore-map.html", "Interactive Map", "x") + "</li>",
    "          <li>" + link("pages/auth.html", "Account &amp; Login", "x") + "</li>",
    "        </ul>",
    "      </div>",
    "      <div>",
    "        <h4>Information</h4>",
    '        <ul class="tight">',
    "          <li>" + link("pages/about.html", "About Odyssey", "x") + "</li>",
    "          <li>" + link("pages/contact.html", "Contact Us", "x") + "</li>",
    "          <li>" + link("pages/documents/privacy-policy.html", "Privacy Policy", "x") + "</li>",
    "          <li>" + link("pages/documents/terms-of-service.html", "Terms of Service", "x") + "</li>",
    "        </ul>",
    "      </div>",
    "    </div>",
    '    <div class="copy">',
    "      <span>© 2026 ODYSSEY. ALL RIGHTS RESERVED.</span>",
    "      <span>MADE FOR THE CURIOUS. INSPIRED BY THE JOURNEY.</span>",
    "    </div>",
    "  </div>",
    "</footer>"
  ].join("\n");

  document.body.insertAdjacentHTML("afterbegin", header);
  document.body.insertAdjacentHTML("beforeend", footer);

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("nav-links");
  var setMenu = function (open) {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.firstElementChild.className = open ? "bx bx-x" : "bx bx-menu";
    document.body.classList.toggle("menu-open", open);
  };

  toggle.addEventListener("click", function () { setMenu(!nav.classList.contains("open")); });
  nav.addEventListener("click", function (event) {
    if (event.target.closest("a") && !event.target.closest(".nav-account-trigger")) setMenu(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && nav.classList.contains("open")) setMenu(false);
  });

  var toc = document.querySelectorAll(".toc a");
  if (toc.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          toc.forEach(function (item) {
            item.classList.toggle("on", item.getAttribute("href") === "#" + entry.target.id);
          });
        }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });

    toc.forEach(function (item) {
      var section = document.querySelector(item.getAttribute("href"));
      if (section) observer.observe(section);
    });
    toc[0].classList.add("on");
  }

  function esc(val) {
    return String(val == null ? "" : val).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function renderAuthSlot(session) {
    var slot = document.getElementById("nav-auth-slot");
    if (!slot) return;
    if (!session || !session.user) {
      slot.innerHTML = '<a class="btn nav-login-btn" href="' + root + 'pages/auth.html"><i class="bx bx-user" aria-hidden="true"></i> LOGIN / REGISTER</a>';
      return;
    }
    var user = session.user;
    var firstName = (user.name || "Account").split(/\s+/)[0];
    var unread = Number(session.unreadNotifications || 0);
    var badge = unread > 0 ? '<span class="nav-notif-dot" aria-label="' + unread + ' unread notifications">' + unread + "</span>" : "";
    var adminLink = user.role === "admin"
      ? '<a href="' + root + 'pages/admin.html"><i class="bx bx-shield-quarter" aria-hidden="true"></i> Admin Dashboard</a>'
      : "";
    slot.innerHTML = [
      '<div class="nav-account">',
      '  <button class="btn nav-account-trigger" type="button" aria-expanded="false" aria-haspopup="menu">',
      '    <i class="bx bxs-user-circle" aria-hidden="true"></i> ' + esc(firstName) + badge + ' <i class="bx bx-chevron-down" aria-hidden="true"></i>',
      "  </button>",
      '  <div class="nav-account-menu" role="menu" hidden>',
      '    <div class="nav-account-head"><strong>' + esc(user.name) + "</strong><span>" + esc(user.role === "admin" ? "Administrator" : user.email) + "</span></div>",
      "    " + adminLink,
      '    <a href="' + root + 'pages/reservations.html"><i class="bx bx-calendar-check" aria-hidden="true"></i> My Reservations</a>',
      '    <a href="' + root + 'pages/profile.html"><i class="bx bx-id-card" aria-hidden="true"></i> Profile &amp; Settings</a>',
      '    <button type="button" class="nav-logout-btn"><i class="bx bx-log-out" aria-hidden="true"></i> Sign Out</button>',
      "  </div>",
      "</div>"
    ].join("\n");

    var trigger = slot.querySelector(".nav-account-trigger");
    var menu = slot.querySelector(".nav-account-menu");
    trigger.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = menu.hidden;
      menu.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", function (e) {
      if (!slot.contains(e.target)) {
        menu.hidden = true;
        trigger.setAttribute("aria-expanded", "false");
      }
    });
    slot.querySelector(".nav-logout-btn").addEventListener("click", function () {
      if (window.Odyssey && window.Odyssey.auth) {
        window.Odyssey.auth.logout();
      } else {
        fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).finally(function () {
          window.location.href = root + "pages/index.html";
        });
      }
    });
  }

  if (window.location.protocol === "http:" || window.location.protocol === "https:") {
    if (window.Odyssey && window.Odyssey.auth) {
      window.Odyssey.auth.getSession().then(renderAuthSlot);
    } else {
      fetch("/api/auth/me", { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) { if (data) renderAuthSlot(data); })
        .catch(function () {});
    }
  }
})();
