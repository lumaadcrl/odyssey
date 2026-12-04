/**
 * ODYSSEY – shared utilities (namespace: window.Odyssey)
 */
(function () {
  "use strict";

  var O = (window.Odyssey = window.Odyssey || {});
  var CFG = window.ODYSSEY_CONFIG || {};

  O.root = document.body.dataset.root || "";

  /* ---------- Helpers ---------- */

  O.esc = function (value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  O.asset = function (name) {
    if (window.__IMG && window.__IMG[name]) return window.__IMG[name];
    return O.root + "assets/images/" + name + ".jpg";
  };

  O.query = function () {
    var q = window.__ODYSSEY_QUERY !== undefined ? window.__ODYSSEY_QUERY : window.location.search;
    return new URLSearchParams(q);
  };

  O.detailsURL = function (d) {
    return O.root + "pages/destination/details.html?id=" + encodeURIComponent(d.id);
  };

  O.hotelsURL = function (d) {
    return O.root + "pages/hotels.html?destination=" + encodeURIComponent(d.id);
  };

  O.hotelSearchURL = function (hotel, checkin, checkout, guests) {
    var params = new URLSearchParams({ q: hotel.name + " " + hotel.area + " Cebu" });
    if (checkin) params.set("checkin", checkin);
    if (checkout) params.set("checkout", checkout);
    params.set("adults", guests || "2");
    return "https://www.google.com/travel/search?" + params.toString();
  };

  O.directionsURL = function (d) {
    if (d.lat == null) {
      return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(d.title + " Cebu Philippines");
    }
    return "https://www.google.com/maps/dir/?api=1&destination=" + d.lat + "," + d.lng;
  };

  O.hasCoords = function (d) {
    return typeof d.lat === "number" && typeof d.lng === "number";
  };

  /* ---------- Destination-specific photos ---------- */
  var GENERIC = ["cebu", "city", "island", "islands", "beach", "falls", "park", "festival", "street", "house", "the", "and", "del", "sugbo", "sanctuary", "marine", "heritage", "zone", "mount", "river", "lake", "shrine", "museum"];
  var photoCache = {};

  function tokens(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(function (w) {
      return w.length > 3 && GENERIC.indexOf(w) === -1;
    });
  }
  function related(title, d) {
    var want = tokens(d.title);
    var have = tokens(title);
    return want.length > 0 && want.some(function (t) { return have.indexOf(t) !== -1; });
  }
  function pagesOf(json) {
    var pages = (json && json.query && json.query.pages) || {};
    return Object.keys(pages).map(function (k) { return pages[k]; }).sort(function (a, b) { return a.index - b.index; });
  }
  function searchTerm(d) {
    var base = d.wp || d.title;
    return /cebu/i.test(base) ? base : base + " Cebu";
  }

  function commonsPhotos(d) {
    var url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|mime&iiurlwidth=960&gsrsearch=" + encodeURIComponent(searchTerm(d));
    return fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      return pagesOf(j).filter(function (p) {
        var info = p.imageinfo && p.imageinfo[0];
        return info && info.mime === "image/jpeg" && related(p.title, d);
      }).map(function (p) { return p.imageinfo[0].thumburl; });
    }).catch(function () { return []; });
  }

  /** Resolves with a de-duplicated list of live photo URLs for a destination. */
  O.livePhotos = function (d) {
    if (CFG.preview) return Promise.resolve([]);
    if (photoCache[d.id]) return photoCache[d.id];
    var key = "odyssey.photos.v4." + d.id;
    try {
      var saved = JSON.parse(sessionStorage.getItem(key));
      if (saved) return (photoCache[d.id] = Promise.resolve(saved));
    } catch (e) { /* storage unavailable */ }
    photoCache[d.id] = commonsPhotos(d).then(function (photos) {
      var all = photos.filter(function (url, i, list) { return url && list.indexOf(url) === i; });
      try { sessionStorage.setItem(key, JSON.stringify(all)); } catch (e) { /* ignore */ }
      return all;
    });
    return photoCache[d.id];
  };

  function preload(url) {
    return new Promise(function (resolve) {
      var probe = new Image();
      probe.onload = function () { resolve(true); };
      probe.onerror = function () { resolve(false); };
      probe.src = url;
    });
  }

  function setPhotoPlaceholder(img, state) {
    var frame = img.closest(".ph, .spot-card__media, .d-gallery__item, .d-hero");
    if (!frame) return;
    var placeholder = frame.querySelector(".photo-placeholder");
    if (!placeholder) {
      placeholder = document.createElement("span");
      placeholder.className = "photo-placeholder";
      frame.appendChild(placeholder);
    }
    placeholder.textContent = state === "loading"
      ? "Searching for a verified destination photo..."
      : "No verified photo is available for this destination.";
    placeholder.setAttribute("role", "status");
    img.hidden = true;
  }

  function clearPhotoPlaceholder(img) {
    var frame = img.closest(".ph, .spot-card__media, .d-gallery__item, .d-hero");
    if (!frame) return;
    var placeholder = frame.querySelector(".photo-placeholder");
    if (placeholder) placeholder.remove();
    img.hidden = false;
  }

  /** Uses only photos assigned to this place or live results matched to its name. */
  O.setPhoto = function (img, d, index) {
    index = index || 0;
    setPhotoPlaceholder(img, "loading");
    if (d.im && d.im[index]) {
      return preload(O.asset(d.im[index])).then(function (ok) {
        if (!ok) {
          setPhotoPlaceholder(img, "unavailable");
          return false;
        }
        img.src = O.asset(d.im[index]);
        clearPhotoPlaceholder(img);
        return true;
      });
    }
    var offset = d.im ? d.im.length : 0;
    return O.livePhotos(d).then(function (list) {
      var url = list[index - offset];
      if (!url) {
        setPhotoPlaceholder(img, "unavailable");
        return false;
      }
      return preload(url).then(function (ok) {
        if (ok) {
          img.src = url;
          clearPhotoPlaceholder(img);
          return true;
        }
        setPhotoPlaceholder(img, "unavailable");
        return false;
      });
    });
  };

  O.hydratePhotos = function (scope) {
    var map = {};
    (window.DESTINATIONS || []).forEach(function (d) { map[d.id] = d; });
    (scope || document).querySelectorAll("img[data-spot]").forEach(function (img) {
      var d = map[img.dataset.spot];
      if (d) O.setPhoto(img, d, Number(img.dataset.index || 0));
    });
  };

  /* ---------- Essential info card (map popup + "tap for more details") ---------- */

  O.spotCard = function (d, headingTag) {
    var h = headingTag || "h3";
    var labels = d.label;
    return [
      '<article class="spot-card" aria-labelledby="spot-' + d.id + '">',
      '  <div class="spot-card__media">',
      '    <img data-spot="' + d.id + '" data-index="0" width="640" height="360" alt="' + O.esc(d.title) + '" decoding="async">',
      "  </div>",
      '  <div class="spot-card__body">',
      '    <p class="spot-card__cat">' + O.esc(labels) + "</p>",
      "    <" + h + ' class="spot-card__name" id="spot-' + d.id + '">' + O.esc(d.name) + "</" + h + ">",
      '    <p class="spot-card__desc">' + O.esc(d.short) + "</p>",
      '    <dl class="spot-card__facts">',
      "      <div><dt><i class='bx bx-map-pin' aria-hidden='true'></i> Location</dt><dd>" + O.esc(d.address) + "</dd></div>",
      "      <div><dt><i class='bx bx-time-five' aria-hidden='true'></i> Operating hours</dt><dd>" + O.esc(d.hours) + "</dd></div>",
      "      <div><dt><i class='bx bx-money' aria-hidden='true'></i> Entrance fee</dt><dd>" + O.esc(d.fee) + "</dd></div>",
      "    </dl>",
      '    <div class="spot-card__actions">',
      '      <a class="btn" href="' + O.detailsURL(d) + '">VIEW DETAILS <span class="arr" aria-hidden="true"></span></a>',
      '      <a class="btn btn-ghost" href="' + O.directionsURL(d) + '" target="_blank" rel="noopener noreferrer">',
      "        <i class='bx bx-navigation' aria-hidden='true'></i> GET DIRECTIONS",
      "      </a>",
      '      <a class="btn btn-ghost spot-card__stay-link" href="' + O.hotelsURL(d) + '"><i class="bx bx-building-house" aria-hidden="true"></i> FIND STAYS NEARBY</a>',
      "    </div>",
      "  </div>",
      "</article>"
    ].join("\n");
  };

  /** Opens the destination card on top of the page (closes on X, outside click or Esc). */
  O.showSpot = function (d) {
    return O.openModal(O.spotCard(d, "h2"), { className: "modal--spot", label: d.title });
  };

  /* ---------- Dialogs ---------- */

  var lastFocus = null;

  /** Opens an accessible modal. Returns { close, root }. */
  O.openModal = function (html, options) {
    options = options || {};
    lastFocus = document.activeElement;

    var overlay = document.createElement("div");
    overlay.className = "modal open" + (options.className ? " " + options.className : "");
    overlay.setAttribute("role", options.alert ? "alertdialog" : "dialog");
    overlay.setAttribute("aria-modal", "true");
    if (options.label) overlay.setAttribute("aria-label", options.label);

    overlay.innerHTML =
      '<div class="modal-box" tabindex="-1">' +
      '<button type="button" class="modal-close" aria-label="Close"><i class="bx bx-x" aria-hidden="true"></i></button>' +
      html +
      "</div>";

    document.body.appendChild(overlay);
    document.documentElement.classList.add("no-scroll");
    document.body.classList.add("no-scroll");

    function close() {
      overlay.remove();
      document.documentElement.classList.remove("no-scroll");
      document.body.classList.remove("no-scroll");
      document.removeEventListener("keydown", onKey);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      if (options.onClose) options.onClose();
    }
    function onKey(e) {
      if (e.key === "Escape") close();
    }

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay || e.target.closest(".modal-close") || e.target.closest("[data-close]")) close();
    });
    document.addEventListener("keydown", onKey);
    O.hydratePhotos(overlay);

    var focusTarget = overlay.querySelector("[data-autofocus]") || overlay.querySelector(".modal-close");
    if (focusTarget) focusTarget.focus();
    return { close: close, root: overlay };
  };

  /** Friendly alert dialog (success / error / info). */
  O.notify = function (opts) {
    var icon = { success: "bx-check-circle", error: "bx-error-circle", info: "bx-info-circle" }[opts.type || "info"];
    return O.openModal(
      '<div class="notify notify--' + (opts.type || "info") + '">' +
      '  <i class="bx ' + icon + '" aria-hidden="true"></i>' +
      "  <h3>" + O.esc(opts.title) + "</h3>" +
      "  <p>" + (opts.html || O.esc(opts.message || "")) + "</p>" +
      '  <button type="button" class="btn" data-close data-autofocus>' + O.esc(opts.button || "OK") + "</button>" +
      "</div>",
      { alert: true, className: "modal--small", label: opts.title }
    );
  };

  O.lightbox = function (src, alt) {
    O.openModal('<img class="lightbox-img" src="' + O.esc(src) + '" alt="' + O.esc(alt || "") + '">', { className: "lightbox", label: "Photo viewer" });
  };

  /* ---------- Location (Permissions API aware) ---------- */

  O.locationStatus = function () {
    if (!navigator.geolocation) return Promise.resolve("unsupported");
    if (!navigator.permissions || !navigator.permissions.query) return Promise.resolve("prompt");
    return navigator.permissions.query({ name: "geolocation" })
      .then(function (r) { return r.state; })
      .catch(function () { return "prompt"; });
  };

  O.requestLocation = function () {
    return O.locationStatus().then(function (state) {
      if (state === "unsupported") {
        return Promise.reject({ code: "unsupported", message: "Location is not supported on this device." });
      }
      if (state === "denied") {
        return Promise.reject({
          code: "denied",
          message: "Location access is blocked. Allow it in your browser's site settings (padlock icon in the address bar), then try again."
        });
      }
      return new Promise(function (resolve, reject) {
        navigator.geolocation.getCurrentPosition(
          function (pos) { resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }); },
          function (err) {
            reject({
              code: err.code === 1 ? "denied" : "unavailable",
              message: err.code === 1 ? "Location permission was denied. You can still browse the map." : "We could not find your location. Please try again."
            });
          },
          { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
        );
      });
    });
  };

  O.distanceKm = function (a, b, c, d) {
    var r = function (x) { return (x * Math.PI) / 180; };
    var h = Math.pow(Math.sin(r(c - a) / 2), 2) + Math.cos(r(a)) * Math.cos(r(c)) * Math.pow(Math.sin(r(d - b) / 2), 2);
    return 12742 * Math.asin(Math.sqrt(h));
  };
})();
