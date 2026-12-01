/**
 * ODYSSEY – live map module (window.OdysseyMap)
 *
 *  1. Google Maps JavaScript API  – when ODYSSEY_CONFIG.googleMapsApiKey is set
 *  2. Leaflet + OpenStreetMap tiles – default, live, no API key needed
 *  3. Island outline map (SVG)     – offline / blocked-tiles fallback
 *
 * Markers never open a card inside the map. Choosing a marker calls
 * options.onSelect(destination), which opens the card on top of the page.
 * Every provider returns the same API: { focus(id), fitAll(), markUser(lat, lng) }.
 */
(function () {
  "use strict";

  var O = window.Odyssey;
  var CFG = window.ODYSSEY_CONFIG || {};

  var PIN_HTML = "<div class='pin'><i class='bx bxs-landscape' aria-hidden='true'></i></div>";

  var GOOGLE_DARK_STYLE = [
    { elementType: "geometry", stylers: [{ color: "#0d1522" }] },
    { elementType: "labels.text.fill", stylers: [{ color: "#9fc3d6" }] },
    { elementType: "labels.text.stroke", stylers: [{ color: "#0d1522" }] },
    { featureType: "water", elementType: "geometry", stylers: [{ color: "#0a2a43" }] },
    { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#0f3550" }] },
    { featureType: "road", elementType: "geometry", stylers: [{ color: "#17496a" }] },
    { featureType: "poi", stylers: [{ visibility: "off" }] },
    { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#2b6a90" }] }
  ];

  /* ---------- Leaflet ---------- */

  function createLeaflet(el, items, opts) {
    var map = L.map(el, { scrollWheelZoom: false }).setView([opts.center.lat, opts.center.lng], opts.zoom);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    }).addTo(map);

    var icon = L.divIcon({ className: "", html: PIN_HTML, iconSize: [34, 34], iconAnchor: [17, 34], tooltipAnchor: [0, -34] });
    var markers = {};

    items.forEach(function (d) {
      var marker = L.marker([d.lat, d.lng], { icon: icon, title: d.title, alt: d.title, keyboard: true })
        .addTo(map)
        .bindTooltip(d.title, { direction: "top", permanent: !!opts.label, className: "odyssey-tip" });
      if (opts.onSelect) marker.on("click", function () { opts.onSelect(d); });
      markers[d.id] = marker;
    });

    return {
      focus: function (id) {
        var d = items.filter(function (x) { return x.id === id; })[0];
        if (!d) return;
        map.flyTo([d.lat, d.lng], 13, { duration: 0.9 });
        markers[id].openTooltip();
      },
      fitAll: function () {
        if (items.length > 1) map.fitBounds(items.map(function (d) { return [d.lat, d.lng]; }), { padding: [40, 40] });
      },
      markUser: function (lat, lng) {
        L.circleMarker([lat, lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#F2A65A", fillOpacity: 1 })
          .addTo(map).bindTooltip("You are here", { permanent: true, direction: "top", className: "odyssey-tip" });
        map.flyTo([lat, lng], 11, { duration: 0.9 });
      }
    };
  }

  /* ---------- Google Maps ---------- */

  var googleLoader = null;

  function loadGoogle() {
    if (googleLoader) return googleLoader;
    googleLoader = new Promise(function (resolve, reject) {
      window.__odysseyGoogleReady = resolve;
      var s = document.createElement("script");
      s.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(CFG.googleMapsApiKey) + "&callback=__odysseyGoogleReady&loading=async";
      s.async = true;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return googleLoader;
  }

  function createGoogle(el, items, opts) {
    var map = new google.maps.Map(el, {
      center: opts.center, zoom: opts.zoom, styles: GOOGLE_DARK_STYLE,
      mapTypeControl: false, streetViewControl: false, fullscreenControl: true
    });
    var pinSvg = "data:image/svg+xml;utf8," + encodeURIComponent(
      "<svg xmlns='http://www.w3.org/2000/svg' width='38' height='46' viewBox='0 0 38 46'>" +
      "<path d='M19 45C19 45 3 28 3 17a16 16 0 0 1 32 0c0 11-16 28-16 28z' fill='#2FA876' stroke='#fff' stroke-width='2.5'/>" +
      "<path d='M10 24l6-10 4 6 3-4 5 8z' fill='#fff'/></svg>"
    );
    var markers = {};

    items.forEach(function (d) {
      var marker = new google.maps.Marker({
        position: { lat: d.lat, lng: d.lng }, map: map, title: d.title,
        icon: { url: pinSvg, scaledSize: new google.maps.Size(38, 46) }
      });
      if (opts.onSelect) marker.addListener("click", function () { opts.onSelect(d); });
      markers[d.id] = marker;
    });

    return {
      focus: function (id) {
        var d = items.filter(function (x) { return x.id === id; })[0];
        if (!d) return;
        map.panTo({ lat: d.lat, lng: d.lng });
        map.setZoom(13);
        markers[id].setAnimation(google.maps.Animation.BOUNCE);
        setTimeout(function () { markers[id].setAnimation(null); }, 1400);
      },
      fitAll: function () {
        if (items.length < 2) return;
        var bounds = new google.maps.LatLngBounds();
        items.forEach(function (d) { bounds.extend({ lat: d.lat, lng: d.lng }); });
        map.fitBounds(bounds, 40);
      },
      markUser: function (lat, lng) {
        new google.maps.Marker({ position: { lat: lat, lng: lng }, map: map, title: "You are here" });
        map.panTo({ lat: lat, lng: lng });
        map.setZoom(11);
      }
    };
  }

  /* ---------- Island outline map (offline fallback) ---------- */

  /* Simplified coastlines [lng, lat] */
  var CEBU = [[124.03,11.29],[124.0,11.12],[124.0,11.05],[124.02,10.95],[124.03,10.83],[124.0,10.72],[124.02,10.58],[124.03,10.52],[123.99,10.4],[123.95,10.33],[123.9,10.3],[123.84,10.25],[123.75,10.2],[123.64,10.11],[123.58,10.0],[123.54,9.88],[123.5,9.71],[123.39,9.5],[123.33,9.43],[123.31,9.53],[123.35,9.65],[123.37,9.85],[123.4,9.97],[123.43,10.05],[123.5,10.12],[123.55,10.23],[123.63,10.38],[123.72,10.5],[123.82,10.73],[123.93,11.07],[123.97,11.22]];
  var ISLANDS = {
    mactan: [[123.93,10.3],[123.97,10.36],[124.04,10.34],[124.05,10.27],[123.99,10.24]],
    bantayan: [[123.68,11.2],[123.76,11.26],[123.8,11.17],[123.72,11.12]],
    camotes: [[124.28,10.66],[124.42,10.7],[124.5,10.62],[124.4,10.55],[124.3,10.58]],
    malapascua: [[124.09,11.34],[124.13,11.35],[124.13,11.31]]
  };
  var CITIES = [["Cebu City", 123.9, 10.31], ["Moalboal", 123.4, 9.95], ["Bantayan", 123.7, 11.3], ["Camotes", 124.4, 10.75], ["Oslob", 123.45, 9.45]];

  function createSchematic(el, items, opts) {
    var NS = "http://www.w3.org/2000/svg";
    var single = items.length === 1;
    var c = single ? items[0] : null;
    var minLng = single ? c.lng - 0.35 : 123.15, maxLng = single ? c.lng + 0.35 : 124.6;
    var minLat = single ? c.lat - 0.3 : 9.3, maxLat = single ? c.lat + 0.3 : 11.45;
    var k = Math.cos(10.4 * Math.PI / 180), S = 600;
    var W = (maxLng - minLng) * k * S, H = (maxLat - minLat) * S;
    var px = function (lng, lat) { return [((lng - minLng) * k * S).toFixed(1), ((maxLat - lat) * S).toFixed(1)]; };
    var poly = function (pts) { return pts.map(function (p) { return px(p[0], p[1]).join(","); }).join(" "); };
    var pin = single ? W * 0.035 : W * 0.024;

    var svg = '<svg xmlns="' + NS + '" viewBox="0 0 ' + W.toFixed(0) + " " + H.toFixed(0) + '" preserveAspectRatio="xMidYMid ' + (single ? "slice" : "meet") + '" role="img" aria-label="Map of Cebu with destination markers">';
    svg += '<defs><radialGradient id="sea" cx=".35" cy=".25" r="1"><stop offset="0" stop-color="#14507a"/><stop offset="1" stop-color="#0b1d33"/></radialGradient></defs>';
    svg += '<rect width="' + W + '" height="' + H + '" fill="url(#sea)"/>';
    for (var gx = Math.ceil(minLng * 5) / 5; gx < maxLng; gx += 0.2) { var a = px(gx, minLat); svg += '<line class="s-grid" x1="' + a[0] + '" y1="0" x2="' + a[0] + '" y2="' + H + '"/>'; }
    for (var gy = Math.ceil(minLat * 5) / 5; gy < maxLat; gy += 0.2) { var b = px(minLng, gy); svg += '<line class="s-grid" x1="0" y1="' + b[1] + '" x2="' + W + '" y2="' + b[1] + '"/>'; }
    svg += '<polygon class="s-land" points="' + poly(CEBU) + '"/>';
    Object.keys(ISLANDS).forEach(function (n) { svg += '<polygon class="s-land" points="' + poly(ISLANDS[n]) + '"/>'; });
    if (!single) {
      CITIES.forEach(function (t) { var p = px(t[1], t[2]); svg += '<text class="s-label" x="' + (+p[0] + pin * 0.7) + '" y="' + (+p[1] + pin * 0.2) + '" font-size="' + (pin * 0.62).toFixed(1) + '">' + t[0] + "</text>"; });
    }
    items.forEach(function (d) {
      var p = px(d.lng, d.lat);
      svg += '<g class="s-pin" data-id="' + d.id + '" transform="translate(' + p[0] + " " + p[1] + ')" tabindex="0" role="button" aria-label="' + O.esc(d.title) + '">' +
        "<title>" + O.esc(d.title) + "</title>" +
        '<path class="s-body" d="M0 0 C ' + (-pin * 0.9) + " " + (-pin * 0.9) + " " + (-pin * 0.9) + " " + (-pin * 1.9) + " 0 " + (-pin * 1.9) + " C " + (pin * 0.9) + " " + (-pin * 1.9) + " " + (pin * 0.9) + " " + (-pin * 0.9) + ' 0 0Z"/>' +
        '<circle cx="0" cy="' + (-pin * 1.15) + '" r="' + (pin * 0.32) + '" fill="#fff"/></g>';
      if (opts.label) svg += '<text class="s-label s-label--pin" x="' + p[0] + '" y="' + (+p[1] + pin * 1.1) + '" text-anchor="middle" font-size="' + (pin * 0.75).toFixed(1) + '">' + O.esc(d.title) + "</text>";
    });
    svg += "</svg>";

    el.classList.add("schematic");
    el.innerHTML = '<p class="schematic__note">Offline map view. The live map loads when you are online.</p>' + svg;

    function pick(g) {
      var d = items.filter(function (x) { return x.id === g.dataset.id; })[0];
      if (d && opts.onSelect) opts.onSelect(d);
    }
    el.addEventListener("click", function (e) { var g = e.target.closest(".s-pin"); if (g) pick(g); });
    el.addEventListener("keydown", function (e) {
      var g = e.target.closest && e.target.closest(".s-pin");
      if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(g); }
    });

    return {
      focus: function (id) {
        el.querySelectorAll(".s-pin").forEach(function (g) { g.classList.toggle("active", g.dataset.id === id); });
      },
      fitAll: function () {},
      markUser: function () {}
    };
  }

  /* ---------- Public API ---------- */

  /**
   * @param {HTMLElement} el
   * @param {Array} items  destinations
   * @param {Object} options { center, zoom, onSelect(d), label }
   */
  function create(el, items, options) {
    options = options || {};
    var opts = {
      center: options.center || CFG.mapCenter || { lat: 10.25, lng: 123.75 },
      zoom: options.zoom || CFG.mapZoom || 9,
      onSelect: options.onSelect || null,
      label: !!options.label
    };
    var pins = items.filter(O.hasCoords);

    if (CFG.googleMapsApiKey) {
      return loadGoogle()
        .then(function () { return createGoogle(el, pins, opts); })
        .catch(function () { return typeof L !== "undefined" ? createLeaflet(el, pins, opts) : createSchematic(el, pins, opts); });
    }
    if (typeof L !== "undefined") return Promise.resolve(createLeaflet(el, pins, opts));
    return Promise.resolve(createSchematic(el, pins, opts));
  }

  window.OdysseyMap = { create: create };
})();
