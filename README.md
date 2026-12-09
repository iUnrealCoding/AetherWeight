# AetherWeight

A local-first weight intelligence application for exploring longitudinal measurements, signal structure, changes in trend, and uncertainty-aware forecasts.

**Production:** https://aetherweight.vercel.app  
**Source:** https://github.com/iUnrealCoding/AetherWeight (intentionally public)

## What it includes

- Responsive React dashboard with Overview, Analysis, Discoveries, Forecast Lab, Reports, and Import workspaces
- Constant-velocity Kalman filter and Rauch–Tung–Striebel smoother, including smoothed velocity and uncertainty
- PELT change-point segmentation, Bayesian online change probabilities, and regime summaries with an explicitly heuristic length-support score
- Irregular-sample Lomb–Scargle periodograms and Haar wavelet decomposition/denoising
- Normalized, band-constrained Dynamic Time Warping for recent-vs-historical shape similarity
- Phase-space recurrence quantification (embedding, delay vectors, Theiler exclusion) with bounded memory and deterministic sampling
- Residual block-bootstrap Monte Carlo forecasts, held-out error interval widening, and ensemble model scoring
- Expanding-window replay and historical forecast tournament metrics
- Client-side PDF intelligence reports covering forecasts, change points, regimes, Bayesian probabilities, cycles, wavelets, recurrence, DTW, and historical replay
- CSV exports with spreadsheet-formula injection protection
- CSV, TSV, JSON, ZIP, and Apple Health body-mass XML imports
- Worker-based analysis, so the main interface remains responsive during statistical computation
- Browser security headers (CSP, frame protection, MIME sniffing protection, referrer policy, HSTS, and restrictive permissions policy)

## Privacy and data handling

Measurements are processed in the browser. The current application does not require an account and has no AetherWeight data-ingestion backend. Imported measurements are passed to a same-origin Web Worker for local analysis; the application does not send measurement records to GitHub, analytics, telemetry, or a remote API. Data is held in the active browser session; refreshing or closing the tab may discard it. CSV and PDF exports are generated locally by the browser.

The GitHub repository is intentionally public. Real health exports, GPX routes, weight-history files, credentials, API keys, and other private information must never be committed. The repository includes ignore rules for common health-export paths and a CI privacy check that flags likely personal export files. Automated tests must use synthetic fixtures only. The privacy check is an additional guardrail, not a substitute for keeping private files outside the repository.

## Import and processing limits

To keep browser memory and analysis work bounded while supporting large Apple Health exports, a single import file is limited to 250 MB, expanded ZIP contents to 500 MB total, each expanded ZIP entry to 250 MB, and ZIP imports to 200 supported files. The analysis pipeline accepts up to 50,000 measurements at a time. Apple Health XML is scanned directly rather than expanded into a full DOM tree to reduce peak memory use. Very large imports can still require substantial browser memory; close other heavy tabs if the browser struggles.

## Forecast and statistical limitations

Forecasts, change-point scores, recurrence metrics, and regime confidence are model-derived estimates, not guarantees or medical advice. Conformal interval widening uses historical expanding-window errors available for the supplied series; short histories may provide too few calibration windows for stable coverage estimates. The included automated tests are regression and integration checks, not an independent clinical or scientific certification of every estimator. Validate results against domain-appropriate reference datasets before relying on them for consequential decisions.

## Development

Requires Node.js 22.x, matching the CI and deployment runtime.

```bash
npm install
npm run dev
npm run check:privacy
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The CI workflow first checks tracked files for likely personal health exports, then runs the dependency audit, TypeScript check, unit tests, and Chromium browser acceptance suite. The production build itself also runs the TypeScript and unit suites before bundling. Browser acceptance covers navigation, worker output, imports, PDF export, advanced analysis views, accessibility, mobile overflow, and startup performance.

## Analysis modules

- `src/kalman.ts`: Kalman filter and RTS smoother
- `src/changepoints.ts`: PELT, Bayesian change probability, and regime segmentation
- `src/cycles.ts` and `src/wavelet.ts`: Lomb–Scargle and wavelet analysis
- `src/dtw.ts` and `src/recurrence.ts`: sequence similarity and recurrence quantification
- `src/forecast.ts` and `src/ensemble.ts`: bootstrap and ensemble forecasts
- `src/replay.ts`: expanding-window replay and tournament scoring
- `src/worker.ts`: isolated analysis worker
- `src/import.ts`: bounded local import pipeline
- `src/pdf.ts` and `src/report.ts`: PDF and print-ready report generation
