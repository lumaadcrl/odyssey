/**
 * ODYSSEY – Destinations page
 * Search, category filters, 6-per-page pagination, "tap for more details" popup, live map.
 */
(function () {
  "use strict";

  var O = window.Odyssey;
  var CFG = window.ODYSSEY_CONFIG;
  var grid = document.getElementById("dest-grid");
  if (!grid) return;

  var PAGE_SIZE = CFG.pageSize || 6;
  var CAT_KEY = {
    "heritage & culture": "h", "beaches & island": "b", "parks & nature": "p",
    "waterfalls & adventures": "w", "marine attractions": "m", "festivals & events": "f"
  };

  var state = { filter: "all destinations", query: "", page: 1 };

  var chips = document.getElementById("chips");
  var searchInput = document.getElementById("search");
  var searchForm = document.getElementById("search-form");
  var pager = document.getElementById("pagination");
  var summary = document.getElementById("results-summary");

  /* ---------- Data ---------- */

  function filtered() {
    var key = CAT_KEY[state.filter];
    var q = state.query;
    return window.DESTINATIONS.filter(function (d) {
      var inCategory = state.filter === "all destinations" || d.cats.indexOf(key) !== -1;
      var haystack = (d.title + " " + d.label + " " + d.address).toLowerCase();
      return inCategory && (!q || haystack.indexOf(q) !== -1);
    });
  }

  /* ---------- Rendering ---------- */

  function cardHTML(d) {
    return [
      '<li>',
      '  <button type="button" class="dcard" data-id="' + d.id + '" aria-label="' + O.esc(d.title) + ', tap for more details">',
      '    <span class="ph">',
      '      <img data-spot="' + d.id + '" data-index="0" width="400" height="306" alt="' + O.esc(d.title) + '" loading="lazy" decoding="async">',
      "    </span>",
      '    <span class="row">',
      "      <h3>" + O.esc(d.name) + "</h3>",
      "      <span class=\"more\">TAP FOR MORE DETAILS <i class='bx bx-right-arrow-alt' aria-hidden='true'></i></span>",
      "    </span>",
      '    <span class="cat">' + O.esc(d.label) + "</span>",
      "  </button>",
      "</li>"
    ].join("\n");
  }

  function render() {
    var list = filtered();
    var pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (state.page > pages) state.page = pages;

    var start = (state.page - 1) * PAGE_SIZE;
    var slice = list.slice(start, start + PAGE_SIZE);

    grid.innerHTML = slice.length
      ? slice.map(cardHTML).join("")
      : '<li class="empty">No destinations match "' + O.esc(state.query) + '". Try another place or category.</li>';
    O.hydratePhotos(grid);

    summary.textContent = list.length
      ? "Showing " + (start + 1) + "-" + (start + slice.length) + " of " + list.length + " destinations"
      : "No destinations found";

    renderPagination(pages);
  }

  function pageNumbers(current, total) {
    if (total <= 7) return Array.from({ length: total }, function (_, i) { return i + 1; });
    var set = [1, total, current - 1, current, current + 1].filter(function (n) { return n >= 1 && n <= total; });
    set = Array.from(new Set(set)).sort(function (a, b) { return a - b; });
    var out = [];
    set.forEach(function (n, i) {
      if (i && n - set[i - 1] > 1) out.push("...");
      out.push(n);
    });
    return out;
  }

  function renderPagination(pages) {
    if (pages <= 1) { pager.innerHTML = ""; return; }

    var html = [];
    html.push('<button type="button" class="page-btn page-btn--nav" data-page="' + (state.page - 1) + '" aria-label="Previous page"' + (state.page === 1 ? " disabled" : "") + "><i class='bx bx-chevron-left' aria-hidden='true'></i></button>");
    pageNumbers(state.page, pages).forEach(function (n) {
      if (n === "...") { html.push('<span class="page-gap" aria-hidden="true">&hellip;</span>'); return; }
      html.push('<button type="button" class="page-btn' + (n === state.page ? " is-active" : "") + '" data-page="' + n + '" aria-label="Page ' + n + '"' + (n === state.page ? ' aria-current="page"' : "") + ">" + n + "</button>");
    });
    html.push('<button type="button" class="page-btn page-btn--nav" data-page="' + (state.page + 1) + '" aria-label="Next page"' + (state.page === pages ? " disabled" : "") + "><i class='bx bx-chevron-right' aria-hidden='true'></i></button>");
    pager.innerHTML = html.join("");
  }

  /* ---------- Events ---------- */

  chips.addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) return;
    state.filter = chip.dataset.f;
    state.page = 1;
    chips.querySelectorAll(".chip").forEach(function (c) {
      var on = c === chip;
      c.classList.toggle("active", on);
      c.setAttribute("aria-pressed", on);
    });
    render();
  });

  searchInput.addEventListener("input", function () {
    state.query = searchInput.value.trim().toLowerCase();
    state.page = 1;
    render();
  });

  searchForm.addEventListener("submit", function (e) {
    e.preventDefault();
    document.getElementById("categories").scrollIntoView({ behavior: "smooth" });
  });

  pager.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-page]");
    if (!btn || btn.disabled) return;
    state.page = Number(btn.dataset.page);
    render();
    document.getElementById("results").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  grid.addEventListener("click", function (e) {
    var card = e.target.closest(".dcard");
    if (!card) return;
    var d = window.DESTINATIONS.filter(function (x) { return x.id === card.dataset.id; })[0];
    if (d) O.showSpot(d);
  });

  render();

  /* ---------- Live map ---------- */

  var mapEl = document.getElementById("map");
  var mapApiPromise = mapEl && window.OdysseyMap
    ? window.OdysseyMap.create(mapEl, window.DESTINATIONS, { onSelect: O.showSpot }).then(function (api) { api.fitAll(); return api; })
    : null;

  if (window.location.protocol.startsWith("http") && window.fetch) {
    fetch("/api/destinations")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && Array.isArray(data.destinations)) {
          window.DESTINATIONS = data.destinations;
          render();
        }
      })
      .catch(function () {});
  }
})();
