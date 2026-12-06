# VayuShield roadmap

- [x] Build the dark VayuShield dashboard with live Open-Meteo readings, household controls, habit simulator, and ventilation outlook.
- [x] Add validated data calls, 15-minute caching, AQI calculations, and focused tests.
- [x] Connect Gemini 2.5 advisory output with a deterministic fallback; keep provider credentials server-side.
- [x] Update route metadata and project documentation; verify tests, preview, and repository state.
- [x] Fix published SSR startup failure caused by the dashboard's floating-position select dependency.
- [x] Audit every route and server flow for the published startup crash, replace incompatible controls, and verify the dashboard.
- [x] Remove the unused query provider from the server import graph; verify the build, route test, and dashboard locally.
- [x] Pin Vite 8.0.16 with Rolldown 1.0.3; verify local startup, advice generation, desktop/mobile layout, and all 20 tests.
- [x] Publish the compatible startup fix and confirm the public URL opens successfully.
- [x] Fetch keyless Open-Meteo data from the browser after the live server-side feed requests failed; verify real readings load.
