==============================================================
ODYSSEY - DISCOVER CEBU
Code explanation: what each file does and why it is there
==============================================================

WHAT THIS PROJECT IS
--------------------
A static website (HTML, CSS, a little JavaScript) built from the
Odyssey Figma design: a Cebu tourism guide with six pages (Home,
Destinations, About, Contact, Privacy Policy, Terms of Service).
Only index.html (Home) is written so far. The CSS already has the
styles for the other pages.

Why plain HTML/CSS/JS?
- No tools to install. Open index.html and it works.
- GitHub Pages can host it for free.
- It is easy to learn from and easy to change.


FOLDER STRUCTURE
----------------
odyssey/
|-- index.html
|-- css/
|   |-- main.css
|   |-- tokens.css
|   |-- base.css
|   |-- typography.css
|   |-- components.css
|   |-- pages.css
|   `-- responsive.css
|-- js/
|   `-- nav.js
|-- images/
|-- README.md
|-- ReadMe.txt  (this file)
`-- .gitignore

Why split the CSS into several files?
One big stylesheet gets hard to search. Splitting by job means you
know where to look: a color change goes in tokens.css, a button
change goes in components.css. Each file stays short, and teammates
on GitHub are less likely to edit the same lines and cause merge
conflicts.


--------------------------------------------------------------
CSS FILES
--------------------------------------------------------------

css/main.css  (entry point)
  What: loads the Google Fonts, then imports the other CSS files.
  Why: HTML pages link only this one file. The import order matters:
  tokens first (variables), then base, typography, components,
  pages, and responsive last so the mobile rules can override the
  desktop rules.

css/tokens.css  (design tokens)
  What: CSS variables copied from the Figma Color palette sheet:
    Primitives: ocean #0C3A5C, deep ocean #082940, mist #DDEBF2,
                sand #F2A65A, white #FFFFFF, neutral #D9D9D9,
                plum tint #807383.
    Semantic:   background/canvas, background/footer, text/primary,
                text/on-accent, text/highlight, action/primary,
                surface/subtle, surface/chip, border/default,
                overlay/tint.
    Also: font names, border radii, page padding, max width.
  Why: the Figma file says "choose a role instead of a hex value".
  The code does the same. A button uses var(--action-primary), not
  #F2A65A. If the brand changes, you edit one line here and the
  whole site updates. It also keeps the code matching the design.

css/base.css  (foundation)
  What: box-sizing reset, body defaults (dark ocean background,
  mist text, Arsenal SC font), image and link resets, a visible
  keyboard focus outline, reduced-motion support, and two helpers:
  .container and .section.
  Why: browsers have different default styles, so a reset gives the
  same starting point everywhere. Focus outlines and reduced motion
  make the site usable for keyboard users and for people who get
  uncomfortable with animation. .container and .section keep
  widths and spacing the same on every page.

css/typography.css  (text styles)
  What: one named class per text style in the Figma Typography
  sheet, for example .display-xl, .heading-m, .editorial-body,
  .section-l, .nav-default, .card-title, .body-default, .detail.
  Bona Nova is used for editorial headings, Arsenal SC for
  navigation and interface text.
  Why: the Figma usage rules say to pick a named style instead of
  typing sizes by hand, and to use only the two typefaces. These
  classes follow that. Large sizes use clamp() so they shrink
  smoothly on phones instead of overflowing the screen.

css/components.css  (reusable pieces)
  What: styles for parts used on several pages:
    - header and navigation, with the active page in sand color
    - .btn (sand pill button with dark ocean text) and .btn--ghost
    - .chip filters and the .search bar
    - .tile image tiles with caption overlays
    - .dest-card destination cards, .feature and .mosaic layouts
    - .panel translucent panels and the call-to-action panel
    - .map container
    - contact form fields and contact list
    - FAQ accordions (using <details>)
    - the footer
  Why: these elements repeat across the Figma pages. Writing each
  once keeps the pages consistent and means a fix in one place
  fixes every page. The FAQ uses the HTML <details> element so it
  opens and closes with no JavaScript and works with a keyboard.

css/pages.css  (page layouts)
  What: the hero layouts (Home and Destinations) and the
  Privacy/Terms layout: a sticky table of contents on the left and
  the article text on the right.
  Why: these layouts belong to specific pages and are not reusable
  components, so they are kept separate. Legal text lines are
  limited to about 78 characters so they stay readable.

css/responsive.css  (breakpoints)
  What: layout changes at 960px (tablet: grids go to 1 or 2
  columns, side navigation becomes a normal block) and 640px
  (phone: single column, the menu turns into a toggle).
  Why: the Figma designs are desktop frames, but visitors will
  often be on phones, especially travelers. Keeping this in one
  file at the end makes it easy to find and lets it override the
  earlier rules.


--------------------------------------------------------------
OTHER FILES
--------------------------------------------------------------

index.html  (Home page)
  What: header with navigation, the "Explore the Cebu" hero, the
  image row (weather, 4.6k stat, whale shark), "Popular Sites
  You'll Love" with Fort San Pedro, the Moalboal mosaic, and the
  footer.
  Why: it follows the Home frame in Figma. It uses semantic tags
  (<header>, <nav>, <main>, <section>, <footer>, <figure>) and alt
  text on images so screen readers and search engines understand
  the page. The current page link uses aria-current="page", which
  also drives the sand-colored highlight in the CSS.

js/nav.js  (mobile menu)
  What: a few lines that open and close the navigation on phones
  and update aria-expanded.
  Why: on a narrow screen the five nav items do not fit, so they
  are hidden behind a Menu button. It is the only JavaScript
  needed so far. It is a separate file, not inline, so it can be
  cached and reused by every page.

images/
  What: the folder for your Figma exports. File names in
  index.html expect: flight.jpg, beach.jpg, whale-shark.jpg,
  fort-san-pedro.jpg, moalboal.jpg, sinulog.jpg, fort.jpg,
  kabadian.jpg.
  Why: keeping images in one folder keeps the root clean. The
  .gitkeep file lets GitHub keep the empty folder.

README.md
  What: a short overview that GitHub shows on the repo page.

.gitignore
  What: tells Git to skip junk files such as .DS_Store.


--------------------------------------------------------------
NAMING AND DESIGN DECISIONS
--------------------------------------------------------------
- Class names describe what a thing is (.dest-card, .panel, .chip),
  not how it looks (.blue-box), so they still make sense if the
  design changes.
- Double-dash names like .btn--ghost are variants of a base class.
- Text is uppercase through CSS (text-transform), not typed in
  capitals in the HTML, because the Figma design shows Arsenal SC
  with small-cap styling. The HTML keeps normal sentence text,
  which is better for screen readers and easier to edit.
- Contrast: the palette sheet lists mist on ocean at 9.71:1 and
  ocean on sand at 5.85:1 (both AA). That is why buttons use dark
  ocean text on sand, and body text is pale on dark. Please keep
  small text off the translucent panels, as the Figma notes say.
- Translucent panels use the neutral color at 20 percent opacity,
  matching the "existing opacity treatments" in the palette sheet.


--------------------------------------------------------------
HOW TO RUN IT
--------------------------------------------------------------
1. Put your images in the images/ folder.
2. Open index.html in a browser, or run in a terminal:
      python3 -m http.server
   and visit http://localhost:8000
3. The fonts load from Google Fonts, so you need internet the
   first time.

HOW TO PUT IT ON GITHUB
-----------------------
1. Create a new repository on github.com.
2. Upload the contents of this folder (or use git push).
3. Settings > Pages > Deploy from branch > main.
4. GitHub gives you a live link after a minute or two.


WHAT IS LEFT TO DO
------------------
- destinations.html, about.html, contact.html, privacy.html and
  terms.html (their CSS is ready).
- Add your images.
- The map on the Destinations page needs a map service
  (for example Google Maps or Leaflet) placed inside the .map box.
- The contact form has no backend yet. It needs a form service or
  server to actually send messages.
- Footer: the Figma file has two columns both titled "Explore" and
  "Contact Us" listed twice. The code names the second column
  "Company" and lists Contact once. Change it back if you want the
  design exactly as drawn.