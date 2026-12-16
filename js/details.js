/**
 * ODYSSEY – Destination details page (details.html?id=...)
 * Renders: overview & history, photo gallery, activities, hours, fees, facilities,
 * how to get there, travel tips, contact information and an interactive map.
 */
(function () {
  "use strict";

  var O = window.Odyssey;
  var root = document.getElementById("details-root");
  if (!root) return;

  var id = O.query().get("id");
  var staticD = window.DESTINATIONS.filter(function (x) { return x.id === id; })[0];

  function renderDetails(d) {
    if (!d) {
      root.innerHTML = [
        '<div class="container d-missing">',
        '  <h1 class="ed">DESTINATION NOT FOUND</h1>',
        "  <p>We could not find that destination. Browse the full list instead.</p>",
        '  <a class="btn" href="../destinations.html">EXPLORE DESTINATIONS <span class="arr" aria-hidden="true"></span></a>',
        "</div>"
      ].join("\n");
      return;
    }

  document.title = d.title + " | Odyssey";
  var meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", d.short);

  function list(items) {
    return '<ul class="d-list">' + items.map(function (i) { return "<li>" + O.esc(i) + "</li>"; }).join("") + "</ul>";
  }

  function section(idAttr, title, body) {
    return [
      '<section class="d-section" id="' + idAttr + '" aria-labelledby="' + idAttr + '-title">',
      '  <h2 class="ed" id="' + idAttr + '-title">' + title + "</h2>",
      body,
      "</section>"
    ].join("\n");
  }

  var related = window.DESTINATIONS.filter(function (x) {
    return x.id !== d.id && x.cats[0] === d.cats[0];
  }).slice(0, 3);

  var html = [
    /* Hero */
    '<header class="d-hero">',
    '  <img class="d-hero__img" data-spot="' + d.id + '" data-index="0" width="1440" height="640" alt="' + O.esc(d.title) + '" fetchpriority="high" decoding="async">',
    '  <div class="container d-hero__inner">',
    '    <nav class="crumbs" aria-label="Breadcrumb"><a href="../destinations.html">Destinations</a><span aria-hidden="true">/</span><span aria-current="page">' + O.esc(d.title) + "</span></nav>",
    '    <p class="d-hero__cat">' + O.esc(d.label) + "</p>",
    "    <h1>" + O.esc(d.name) + "</h1>",
    "    <p class=\"d-hero__loc\"><i class='bx bx-map-pin' aria-hidden='true'></i> " + O.esc(d.address) + "</p>",
    '    <div class="d-hero__actions">',
    '      <a class="btn" href="#map-section"><i class=\'bx bx-map\' aria-hidden=\'true\'></i> VIEW ON MAP</a>',
    '      <a class="btn btn-ghost" href="' + O.hotelsURL(d) + '"><i class="bx bx-building-house" aria-hidden="true"></i> FIND STAYS NEARBY</a>',
    "    </div>",
    "  </div>",
    "</header>",

    '<div class="container d-layout">',

    /* Sidebar: quick facts */
    '  <aside class="d-aside glass" aria-label="Quick facts">',
    "    <h2 class=\"ed\">QUICK FACTS</h2>",
    "    <dl>",
    "      <div><dt>Category</dt><dd>" + O.esc(d.label) + "</dd></div>",
    "      <div><dt>Location</dt><dd>" + O.esc(d.address) + "</dd></div>",
    "      <div><dt>Operating hours</dt><dd>" + O.esc(d.hours) + "</dd></div>",
    "      <div><dt>Entrance fee</dt><dd>" + O.esc(d.fee) + "</dd></div>",
    "    </dl>",
    "    <p class=\"d-aside__note\">Details are indicative. Please confirm with the venue or the local tourism office before you go.</p>",
    "  </aside>",

    /* Main column */
    '  <div class="d-main">',
    section("overview", "OVERVIEW AND HISTORY",
      "<p>" + O.esc(d.story) + "</p>" + (d.note ? '<p class="d-note"><i class="bx bx-info-circle" aria-hidden="true"></i> ' + O.esc(d.note) + "</p>" : "")),

    section("gallery", "PHOTO GALLERY",
      '<ul class="d-gallery">' + [0, 1, 2, 3, 4, 5].map(function (i) {
        return '<li><button type="button" class="d-gallery__item" aria-label="Open photo ' + (i + 1) + " of " + O.esc(d.title) + '">' +
          '<img data-slot="' + i + '" width="480" height="360" alt="' + O.esc(d.title) + ", view " + (i + 1) + '" loading="lazy" decoding="async"></button></li>';
      }).join("") + "</ul>" +
      '<p class="d-muted">Only destination-matched photos are displayed. If a photo cannot be verified, that gallery slot remains a placeholder. Check the original file page for reuse and licensing terms.</p>'),

    section("activities", "ACTIVITIES AND ATTRACTIONS", list(d.activities)),

    section("hours", "OPERATING HOURS",
      "<p><i class='bx bx-time-five' aria-hidden='true'></i> " + O.esc(d.hours) + "</p><p class=\"d-muted\">Hours can change with weather, holidays and local events.</p>"),

    section("fees", "ENTRANCE FEES AND OTHER COSTS",
      "<p><i class='bx bx-money' aria-hidden='true'></i> " + O.esc(d.fee) + "</p>" +
      list(["Transport: bus, tricycle, habal-habal or ride-hailing fares", "Guides, boats or equipment rental where applicable", "Food, drinks and parking", "Donations or tips for community guides"])),

    section("facilities", "FACILITIES AND AMENITIES", list(d.facilities)),

    section("how", "HOW TO GET THERE", "<p>" + O.esc(d.how) + "</p>" +
      '<p><a class="text-link" href="#map-section">See this destination on our interactive map <i class=\'bx bx-right-arrow-alt\' aria-hidden=\'true\'></i></a></p>'),

    section("tips", "TRAVEL TIPS AND REMINDERS", list(d.tips)),

    section("contact", "CONTACT INFORMATION",
      [
        '<ul class="d-list d-list--plain">',
        "  <li><strong>Local tourism office:</strong> Contact the Cebu Provincial Tourism Office or the city or municipal tourism office for current rates, schedules and permits.</li>",
        "  <li><strong>Venue contact:</strong> Check the venue's official page for the latest phone number.</li>",
        "  <li><strong>Odyssey team:</strong> <a href=\"mailto:odyssey.ph@gmail.com\">odyssey.ph@gmail.com</a> &mdash; report outdated details or suggest corrections via the <a href=\"../contact.html\">contact form</a>.</li>",
        "</ul>"
      ].join("\n")),

    section("map-section", "INTERACTIVE MAP",
      O.hasCoords(d)
        ? '<div id="map" class="d-map" role="application" aria-label="Map showing ' + O.esc(d.title) + '"></div>'
        : '<p class="d-muted">The exact map pin for this destination is not confirmed yet. Please check with local guides or the tourism office.</p>'),

    "  </div>",
    "</div>",

    /* Related */
    related.length ? [
      '<section class="container d-related" aria-labelledby="related-title">',
      '  <h2 class="ed" id="related-title">MORE TO EXPLORE</h2>',
      '  <ul class="dgrid">',
      related.map(function (r) {
        return '<li><a class="dcard" href="' + O.detailsURL(r) + '">' +
          '<span class="ph"><img data-spot="' + r.id + '" data-index="0" width="400" height="306" alt="' + O.esc(r.title) + '" loading="lazy" decoding="async"></span>' +
          '<span class="row"><h3>' + O.esc(r.name) + '</h3><span class="more">VIEW DETAILS <i class="bx bx-right-arrow-alt" aria-hidden="true"></i></span></span>' +
          '<span class="cat">' + O.esc(r.label) + "</span></a></li>";
      }).join(""),
      "  </ul>",
      "</section>"
    ].join("\n") : ""
  ].join("\n");

  root.innerHTML = html;
  O.hydratePhotos(root);

  /* Gallery: six slots, each a different view of the destination */
  root.querySelectorAll(".d-gallery img").forEach(function (img) {
    O.setPhoto(img, d, Number(img.dataset.slot));
  });

  /* Gallery lightbox */
  root.querySelector(".d-gallery").addEventListener("click", function (e) {
    var item = e.target.closest(".d-gallery__item");
    if (!item) return;
    var img = item.querySelector("img");
    O.lightbox(img.src, img.alt);
  });

  /* Live map for this destination */
  var mapEl = document.getElementById("map");
  if (mapEl && window.OdysseyMap) {
    /* Marker + name label only: no pop-up card inside the map. */
    window.OdysseyMap.create(mapEl, [d], { center: { lat: d.lat, lng: d.lng }, zoom: 13, label: true });
  }
  }

  if (window.location.protocol.startsWith("http") && window.fetch && id) {
    fetch("/api/destinations/" + encodeURIComponent(id))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.destination) renderDetails(data.destination);
        else renderDetails(staticD);
      })
      .catch(function () { renderDetails(staticD); });
  } else {
    renderDetails(staticD);
  }
})();
