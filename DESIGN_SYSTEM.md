# ODYSSEY --- Design System

> **Standalone design reference**\
> Source: Odyssey Figma project export, `web applications.pdf`\
> Foundation board: November 2026\
> Implementation: Vanilla HTML, CSS, and JavaScript

This document extracts and organizes the visual foundations shown in the
Odyssey Figma export. It is intended to keep the website visually
consistent as pages and components are implemented.

## 1. Design principles

Odyssey uses an editorial, destination-focused visual identity inspired
by Cebu's coastal landscape and cultural heritage.

  -----------------------------------------------------------------------
  Principle                           Direction
  ----------------------------------- -----------------------------------
  Overall mood                        Refined, exploratory, editorial

  Main visual language                Ocean blues, soft mist, warm sand

  Typography                          Literary/editorial headings paired
                                      with a functional interface
                                      typeface

  Content presentation                Image-led destination storytelling

  Interface emphasis                  Clear navigation and warm accent
                                      actions

  Consistency                         Reuse named color and text styles
                                      instead of styling each element
                                      independently
  -----------------------------------------------------------------------

## 2. Color system

### 2.1 Primitive palette

The foundation board describes **seven primitive colors**. The following
palette names and values are visible in the design system.

  -----------------------------------------------------------------------
  Token                   Hex                     Intended role shown or
                                                  indicated by the design
  ----------------------- ----------------------- -----------------------
  Ocean                   `#0C3A5C`               Main ocean-blue brand
                                                  color and primary dark
                                                  surface

  Deep Ocean              `#082940`               Deeper blue; footer and
                                                  strong text/surface
                                                  contrast

  Mist                    `#DDEBF2`               Pale blue; light text
                                                  and soft contrast

  Sand                    `#F2A65A`               Warm highlight and
                                                  action color

  White                   `#FFFFFF`               Light surface and
                                                  high-contrast content

  Neutral                 `#D9D9D9`               Neutral/translucent
                                                  interface treatment

  Plum Tint               `#807383`               Subtle supporting tint
  -----------------------------------------------------------------------

**Source note:** The board explicitly identifies five signature brand
colors and also shows Neutral and Plum Tint as supporting primitives.
The table preserves those named values.

### 2.2 Color roles

Use the palette consistently according to visual hierarchy:

-   **Primary brand surfaces:** Ocean
-   **Deep surfaces and footer:** Deep Ocean
-   **Light text on dark surfaces:** Mist or White, depending on
    contrast
-   **Primary action/highlight:** Sand
-   **Neutral overlays or supporting UI:** Neutral
-   **Subtle supporting accent:** Plum Tint

These are usage guidelines based on the roles indicated by the Figma
board. Check contrast in the actual component before applying a color to
small text.

### 2.3 Opacity treatments

The design export shows opacity treatments including:

-   `20%`
-   `40%`
-   `50%`
-   `80%`

Use opacity as a modifier of an existing palette color for overlays,
translucent panels, and layered surfaces. Do not create unrelated new
colors when a translucent palette color will work.

### 2.4 Semantic color layer

The Figma foundation describes this structure:

**7 primitive colors → 10 semantic aliases → reusable paint styles**

The export establishes the number of semantic aliases, but does not
provide a sufficiently clear, complete list of all ten alias names and
mappings in the extracted text. Therefore, this document does not invent
those names. When rebuilding the Figma variables, preserve the original
semantic alias names and map each alias to its source primitive.

Recommended implementation convention (CSS names below are practical
aliases, not a claim that these are the original Figma variable names):

``` css
:root {
  /* Primitive palette */
  --color-ocean: #0C3A5C;
  --color-deep-ocean: #082940;
  --color-mist: #DDEBF2;
  --color-sand: #F2A65A;
  --color-white: #FFFFFF;
  --color-neutral: #D9D9D9;
  --color-plum-tint: #807383;

  /* Semantic usage aliases */
  --color-page-background: var(--color-ocean);
  --color-footer-background: var(--color-deep-ocean);
  --color-text-primary: var(--color-deep-ocean);
  --color-text-on-dark: var(--color-mist);
  --color-text-on-light: var(--color-deep-ocean);
  --color-action: var(--color-sand);
  --color-surface-light: var(--color-white);
  --color-overlay: var(--color-neutral);
  --color-accent-subtle: var(--color-plum-tint);
}
```

The semantic aliases in this CSS example are suggested implementation
names derived from the visible palette roles. They are not confirmed
original Figma variable names.

## 3. Typography system

### 3.1 Font pairing

  -----------------------------------------------------------------------
  Typeface                Role                    Usage
  ----------------------- ----------------------- -----------------------
  **Bona Nova**           Editorial voice         Expressive headings,
                                                  display text,
                                                  destination
                                                  storytelling, brand
                                                  expression

  **Arsenal SC**          Functional interface    Navigation, destination
                          voice                   labels, cards, body
                                                  text, and everyday
                                                  interface content
  -----------------------------------------------------------------------

The foundation board advises using Bona Nova for expressive headings and
Arsenal SC for functional text. It also advises against introducing a
third typeface into the product UI.

### 3.2 Bona Nova text styles

  Style name            Size
  ------------------ -------
  Display / XL         128px
  Display / L           64px
  Display / M           54px
  Heading / XL          44px
  Heading / L           42px
  Heading / M           35px
  Heading / S           32px
  Heading / XS          24px
  Brand / Wordmark      34px
  Editorial Body        18px
  Legal                 12px
  Label                 12px

### 3.3 Arsenal SC text styles

  Style name               Size
  ---------------------- ------
  Section / L              34px
  Lead / L                 32px
  Lead / M                 24px
  Navigation / Default     24px
  Card / Title             22px
  Lead / S                 22px
  Body / Default           18px
  Label / L                18px
  Caption / Default        16px
  Label / S                16px
  Detail / Default         12px

### 3.4 Typography rules

-   Use **Bona Nova** for expressive, editorial moments.
-   Use **Arsenal SC** for navigation and functional interface text.
-   Prefer the named text styles rather than manually entering arbitrary
    font sizes.
-   Preserve the typeface's letterforms, existing font weights, and
    automatic line heights when extending the system.
-   Use `18px` Body / Default for extended reading.
-   Retain the existing `12px` styles for legal copy and short details.
-   Keep smaller text purposeful and readable.

### 3.5 CSS typography tokens

The following CSS tokens translate the documented type styles into a
practical vanilla CSS setup. They preserve the source sizes; font files
must be supplied by the project or loaded from a chosen font provider.

``` css
:root {
  --font-editorial: "Bona Nova", Georgia, serif;
  --font-interface: "Arsenal SC", Arial, sans-serif;

  /* Bona Nova */
  --text-display-xl: 128px;
  --text-display-lg: 64px;
  --text-display-md: 54px;
  --text-heading-xl: 44px;
  --text-heading-lg: 42px;
  --text-heading-md: 35px;
  --text-heading-sm: 32px;
  --text-heading-xs: 24px;
  --text-wordmark: 34px;
  --text-editorial-body: 18px;
  --text-legal: 12px;
  --text-label-editorial: 12px;

  /* Arsenal SC */
  --text-section-lg: 34px;
  --text-lead-lg: 32px;
  --text-lead-md: 24px;
  --text-navigation: 24px;
  --text-card-title: 22px;
  --text-lead-sm: 22px;
  --text-body: 18px;
  --text-label-lg: 18px;
  --text-caption: 16px;
  --text-label-sm: 16px;
  --text-detail: 12px;
}
```

Example usage:

``` css
/* Editorial heading */
.page-title {
  font-family: var(--font-editorial);
  font-size: var(--text-display-lg);
}

/* Navigation */
.primary-navigation {
  font-family: var(--font-interface);
  font-size: var(--text-navigation);
}

/* Long-form content */
.article-copy {
  font-family: var(--font-interface);
  font-size: var(--text-body);
}

/* Legal details */
.legal-copy {
  font-family: var(--font-interface);
  font-size: var(--text-detail);
}
```

## 4. Core design tokens

This section consolidates the palette and typography into a single
stylesheet-friendly foundation. It is a suggested implementation layer
for the vanilla CSS project.

``` css
:root {
  /* Color primitives */
  --color-ocean: #0C3A5C;
  --color-deep-ocean: #082940;
  --color-mist: #DDEBF2;
  --color-sand: #F2A65A;
  --color-white: #FFFFFF;
  --color-neutral: #D9D9D9;
  --color-plum-tint: #807383;

  /* Semantic color aliases */
  --color-page-background: var(--color-ocean);
  --color-footer-background: var(--color-deep-ocean);
  --color-primary-text: var(--color-deep-ocean);
  --color-inverse-text: var(--color-mist);
  --color-primary-action: var(--color-sand);
  --color-light-surface: var(--color-white);
  --color-muted-surface: var(--color-neutral);
  --color-subtle-accent: var(--color-plum-tint);

  /* Typography */
  --font-editorial: "Bona Nova", Georgia, serif;
  --font-interface: "Arsenal SC", Arial, sans-serif;

  /* Common type sizes */
  --text-display-xl: 128px;
  --text-display-lg: 64px;
  --text-display-md: 54px;
  --text-heading-xl: 44px;
  --text-heading-lg: 42px;
  --text-heading-md: 35px;
  --text-heading-sm: 32px;
  --text-heading-xs: 24px;
  --text-section-lg: 34px;
  --text-lead-lg: 32px;
  --text-lead-md: 24px;
  --text-navigation: 24px;
  --text-card-title: 22px;
  --text-lead-sm: 22px;
  --text-body: 18px;
  --text-caption: 16px;
  --text-small: 12px;
}
```

## 5. Applying the system to the interface

  UI element                     Recommended foundation
  ------------------------------ --------------------------------------------------------
  Main page background           Ocean
  Footer background              Deep Ocean
  Large editorial hero heading   Bona Nova / Display style
  Section heading                Bona Nova / Heading style
  Navigation links               Arsenal SC / Navigation / Default
  Destination card title         Arsenal SC / Card / Title
  Long-form description          Arsenal SC / Body / Default
  Small caption                  Arsenal SC / Caption / Default
  Legal text                     12px legal/detail style
  Main CTA                       Sand accent against a sufficiently contrasting surface
  Light text over dark imagery   Mist or White

This table is an application guide, not a record of every individual
Figma component's exact styling.

## 6. Responsive implementation notes

The foundation board lists desktop text sizes but does not provide a
complete responsive type scale. Avoid treating the desktop values as
mandatory mobile sizes.

For smaller screens:

-   Reduce oversized display headings so they fit without clipping.
-   Keep body text comfortable to read.
-   Preserve the same font pairing and color roles.
-   Maintain clear contrast between text, imagery, and surfaces.
-   Use CSS media queries to adapt layout and typography without
    changing the underlying design identity.

Example responsive adjustment:

``` css
.hero-title {
  font-family: var(--font-editorial);
  font-size: var(--text-display-xl);
}

@media (max-width: 768px) {
  .hero-title {
    font-size: clamp(2.75rem, 10vw, 4rem);
  }
}
```

The mobile values in this example are implementation suggestions, not
sizes specified in the Figma foundation.

## 7. Vanilla project organization

A simple way to keep the design system reusable across Odyssey pages:

``` text
odyssey/
├── assets/
│   ├── fonts/
│   │   ├── bona-nova/
│   │   └── arsenal-sc/
│   ├── images/
│   └── icons/
│
├── css/
│   ├── design-tokens.css
│   ├── global.css
│   ├── components.css
│   └── responsive.css
│
├── js/
│   └── main.js
│
├── index.html
├── destinations.html
├── about.html
├── contact.html
└── explore-map.html
```

Suggested responsibilities:

-   `design-tokens.css`: palette, semantic aliases, font families, and
    type-size variables.
-   `global.css`: reset, base elements, and global page styles.
-   `components.css`: shared navigation, buttons, cards, and reusable
    interface patterns.
-   `responsive.css`: media queries and responsive adjustments.

Load the stylesheets in a consistent order on every page so the same
tokens and shared components behave consistently.

## 8. Design-system maintenance checklist

-   [ ] Use only the Odyssey palette unless a new token is deliberately
    added to the system.
-   [ ] Reuse color variables instead of repeating raw hex values
    throughout page styles.
-   [ ] Use Bona Nova for editorial expression and Arsenal SC for
    functional interface text.
-   [ ] Reuse the documented text styles.
-   [ ] Keep legal and detail text small but readable.
-   [ ] Preserve opacity treatments as variations of existing colors.
-   [ ] Keep shared components visually consistent across pages.
-   [ ] Record any newly approved token in this document and in
    `design-tokens.css`.

## 9. Source fidelity and limitations

This document is based on the uploaded Figma PDF export, specifically
its `ODYSSEY / FOUNDATIONS` design-system board.

The export supports the palette names and hex values, the two-font
pairing, the listed text-style names and sizes, the opacity values, and
the primitive-to-semantic color architecture.

The extracted source does **not** clearly expose every semantic alias
name, all primitive-to-alias mappings, or a complete set of spacing,
grid, radius, shadow, border, and breakpoint tokens. Those values have
not been fabricated here. Add them only after confirming them from the
original Figma variables or component specifications.
