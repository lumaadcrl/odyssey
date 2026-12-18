/* Injects the shared header + footer (one source of markup for every page). */
(function () {
  const root = document.body.dataset.root || "";
  const page = document.body.dataset.page || "";
  const logo = `<img class="brand-icon" src="${root}assets/images/brand-icon-white.png" width="50" height="50" alt="" aria-hidden="true" decoding="async">`;
  const link = (href, label, currentPage) =>
    `<a href="${root}${href}"${page === currentPage ? ' aria-current="page"' : ""}>${label}</a>`;

  const header = `<header class="site-header">
  <div class="container nav">
    <a class="brand" href="${root}pages/index.html" aria-label="Odyssey home">
      ${logo}
      <span>ODYSSEY.</span>
    </a>
    <button class="nav-toggle" type="button" aria-label="Open menu" aria-controls="nav-links" aria-expanded="false">
      <i class="bx bx-menu" aria-hidden="true"></i>
    </button>
    <nav class="nav-links" id="nav-links" aria-label="Primary">
      ${link("pages/index.html", "Home", "home")}
      ${link("pages/destinations.html", "Destinations", "destinations")}
      ${link("pages/hotels.html", "Stays", "hotels")}
      ${link("pages/about.html", "About", "about")}
      ${link("pages/contact.html", "Contact us", "contact")}
      <a class="btn" href="${root}pages/explore-map.html">EXPLORE&nbsp; MAP <span class="arr" aria-hidden="true"></span></a>
    </nav>
  </div>
</header>`;

  const footer = `<footer class="site-footer">
  <div class="container">
    <div class="foot">
      <div>
        <a class="brand" href="${root}pages/index.html">
          ${logo}
          <span>ODYSSEY.</span>
        </a>
        <p class="tag">Discover More. Explore Beyond.</p>
        <p class="about">Your guide to discovering Cebu's remarkable destinations, hidden gems, and unforgettable experiences.</p>
        <div class="socials">
          <a href="https://facebook.com" aria-label="Facebook" target="_blank" rel="noopener"><i class="bx bxl-facebook" aria-hidden="true"></i></a>
          <a href="https://instagram.com" aria-label="Instagram" target="_blank" rel="noopener"><i class="bx bxl-instagram" aria-hidden="true"></i></a>
        </div>
      </div>
      <div>
        <h4>Explore</h4>
        <ul>
          <li>${link("pages/destinations.html", "Destinations", "x")}</li>
          <li>${link("pages/hotels.html", "Stays", "x")}</li>
          <li>${link("pages/reservations.html", "My Reservations", "x")}</li>
          <li>${link("pages/destinations.html#categories", "Categories", "x")}</li>
          <li>${link("pages/about.html", "Travel Guides", "x")}</li>
          <li>${link("pages/explore-map.html", "Interactive Map", "x")}</li>
        </ul>
      </div>
      <div>
        <h4>Information</h4>
        <ul class="tight">
          <li>${link("pages/about.html", "About Odyssey", "x")}</li>
          <li>${link("pages/contact.html", "Contact Us", "x")}</li>
          <li>${link("pages/documents/privacy-policy.html", "Privacy Policy", "x")}</li>
          <li>${link("pages/documents/terms-of-service.html", "Terms of Service", "x")}</li>
        </ul>
      </div>
    </div>
    <div class="copy">
      <span>© 2026 ODYSSEY. ALL RIGHTS RESERVED.</span>
      <span>MADE FOR THE CURIOUS. INSPIRED BY THE JOURNEY.</span>
    </div>
  </div>
</footer>`;

  document.body.insertAdjacentHTML("afterbegin", header);
  document.body.insertAdjacentHTML("beforeend", footer);

  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("nav-links");
  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.firstElementChild.className = open ? "bx bx-x" : "bx bx-menu";
    document.body.classList.toggle("menu-open", open);
  };

  toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("open")) setMenu(false);
  });

  const toc = document.querySelectorAll(".toc a");
  if (toc.length) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          toc.forEach((item) => item.classList.toggle("on", item.getAttribute("href") === "#" + entry.target.id));
        }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });

    toc.forEach((item) => {
      const section = document.querySelector(item.getAttribute("href"));
      if (section) observer.observe(section);
    });
    toc[0].classList.add("on");
  }
})();
