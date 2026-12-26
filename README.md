# AUREON — Above the Ordinary

Reintegrates the original AUREON skyscraper experience with the upgraded penthouse source and supplied 3D assets.

## Experience
- A 54-floor tapered cinematic tower, 40 independently raycastable windows per level (2,160 window destinations, 540 residence identities).
- Drag to orbit, wheel or pinch to zoom, hover for window info, click/tap a pane for a cinematic camera flight.
- Floor slider and a precise floor/unit/window picker support accessible navigation.
- Enter furnished rooms with real GLB furniture and PBR materials, walk with WASD or the joystick, interact with lights, curtains, TV, seating, selected hinged cabinet/wardrobe/shower doors and appliances.
- Eight design palettes vary between units, but share a reusable base residence floor plan, furniture library and room arrangement. Individual unit settings are saved on the device.
- Back outside returns you to the chosen floor and animates the camera away from the original façade.
- When WebGL is not available, a clearly labelled architectural illustration and room stills provide non-3D navigation; the exact interactive tower and furniture require WebGL2.

Run npm install then npm run dev; npm run build produces dist. Asset credits are in CREDITS.md and public/assets/AUREON/Licences. The illustrative tower is original AI-generated architectural concept art; the actual WebGL architecture is built from mesh geometry. 

### Residence and amenity architecture
The window picker now resolves six architectural residence typologies (studio, one-bedroom, two-bedroom, corner, executive and penthouse); units vary by mirrored footprint, size, material and furniture placement. Levels 1–2 open a dedicated double-height entrance, and levels 52–54 open the rooftop sky club. Rooftop and entrance can also be chosen directly. Unit floor plans reflect the actual built zones. Real-time visualization requires WebGL; the honest non-WebGL fallback is a unit-specific interactive plan, not a reused apartment image. Run `node scripts/qa-layouts.mjs`, `node scripts/qa-scenes.mjs`, and `node scripts/qa-tower.mjs` for geometry, control state and picking regression tests.

## Public demo

[Open AUREON on GitHub Pages](https://wardasanam.github.io/aureon/)

The `release/` folder holds the compiled frontend from AUREON V3. The full source and licensed assets are in `src/` and `public/` respectively. The Pages workflow assembles the released build with the public assets. To develop or rebuild, use `npm ci` and `npm run build`.
