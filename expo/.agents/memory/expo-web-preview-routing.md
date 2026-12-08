---
name: Expo web preview routing
description: Nested Expo Router exports served through the Grassroots FC web artifact.
---

Use Expo Router's static web output for the nested `/grassroots-fc-web/game/` preview. In this setup, a successful single-bundle export still rendered blank and threw “No routes found”; static output emitted route files and rendered correctly through Vite.

**Why:** the web artifact serves the Expo app beneath a nested Vite path, and the single-output bundle omitted the route context required by Expo Router.

**How to apply:** when changing the web export path or output mode, confirm the built page in a browser after the export log succeeds; the build alone did not catch this routing failure.
