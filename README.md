# AUVREN — Electric Mobility Concept Showroom

An interactive cinematic electric mobility showroom featuring five original AUVREN concept vehicles (`LUMA`, `VELO`, `TERA`, `NOVA`, and `AERO`) across six full-bleed scenes: **Hero**, **Range**, **Battery**, **Body**, **Interior**, and **Launch**.

> **Fictional concept · Illustrative specifications**  
> All AUVREN vehicles, names, range figures, motor outputs, charging durations, schematic routes, and interior architecture notes are original creative concepts created for demonstration purposes only. No real commercial claims, bookings, or external data submissions are made.

## Run & Build

```bash
npm install
npm run dev      # Starts Vite dev server on port 3000
npm run lint     # TypeScript typecheck (tsc --noEmit)
npm run build    # Production bundle in dist/
```

## Architecture

- **Framework**: React 19, TypeScript, Vite, CSS custom properties, native SVG, Web Animations API (WAAPI), and `requestAnimationFrame`.
- **Scenes**:
  - `Hero`: Full-bleed cool studio gradient with dynamic curved SVG surface, oversized light model typography, photorealistic transparent vehicle render, pointer parallax, and FLIP shared-car transfer into Range.
  - `Range`: Cropped shared vehicle, range metric, original schematic geography network, animated route stroke drawing, and three selectable illustrative routes (`Coastal Loop`, `City Circuit`, `Highland Escape`).
  - `Battery`: White bowl studio curve, 10–80% illustrative charge simulation (`useCharge`), motor output headline, left-facing front nose render, and circular hotspot that expands into the dark Body reveal.
  - `Body`: Pitch-black frontal reveal with pixel-aligned `front-dark` and `front-lit` assets and staged optical illumination.
  - `Interior`: Elevated headlight echo, rising roofless top-down cabin cutaway matching each vehicle's seating configuration, and accessible full-screen detail view.
  - `Launch`: Minimalist dark-to-cool studio finale with inline concept specifications, lineup switcher, and local-only browser interest bookmarking.
- **Assets**: Verified static WebP vehicle renders mapped in `src/assets/manifest.ts` and original geometric SVG emblem in `src/assets/brand/auvren-mark.svg`.

## Limitations

- All range, charging, and route stop calculations are illustrative concept demonstrations, not real-world engineering measurements or live navigation.
- Local interest bookmarking uses browser `localStorage` only and transmits no personal information.
