/**
 * ODYSSEY – Explore Map page
 * Destination list beside the live map, plus an opt-in "find places near me".
 */
(function () {
  "use strict";

  var O = window.Odyssey;
  var mapEl = document.getElementById("map");
  if (!mapEl || !window.OdysseyMap) return;

  var items = window.DESTINATIONS.filter(O.hasCoords);
  var list = document.getElementById("map-list");
  var status = document.getElementById("map-status");
  var nearBtn = document.getElementById("near-me");

  list.innerHTML = items.map(function (d) {
    return '<li><button type="button" class="mi" data-id="' + d.id + '"><b>' + O.esc(d.name) + "</b><span>" + O.esc(d.label) + "</span></button></li>";
  }).join("");

  window.OdysseyMap.create(mapEl, items, { onSelect: O.showSpot }).then(function (api) {
    api.fitAll();

    function focus(id) {
      api.focus(id);
      list.querySelectorAll(".mi").forEach(function (b) { b.classList.toggle("active", b.dataset.id === id); });
      mapEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    list.addEventListener("click", function (e) {
      var btn = e.target.closest(".mi");
      if (btn) focus(btn.dataset.id);
    });

    var hash = (window.__ODYSSEY_HASH !== undefined ? window.__ODYSSEY_HASH : window.location.hash).replace("#", "");
    if (hash) focus(hash);

    nearBtn.addEventListener("click", function () {
      status.textContent = "Waiting for your permission...";
      O.requestLocation()
        .then(function (pos) {
          var nearest = items
            .map(function (d) { return { d: d, km: O.distanceKm(pos.lat, pos.lng, d.lat, d.lng) }; })
            .sort(function (a, b) { return a.km - b.km; })[0];
          api.markUser(pos.lat, pos.lng);
          status.textContent = "Nearest: " + nearest.d.title + " (about " + nearest.km.toFixed(1) + " km away).";
          focus(nearest.d.id);
        })
        .catch(function (err) { status.textContent = err.message; });
    });
  });
})();
