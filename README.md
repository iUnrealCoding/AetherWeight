# AetherWeight

Weight intelligence and longitudinal analysis.

Production application: https://aetherweight.vercel.app

## Repository scope

This repository contains the responsive React application, TypeScript analysis engine, browser worker, import pipeline and CI verification workflow. The production application remains on its existing deployment until the current preview has passed browser acceptance checks.

## Development

Requires Node.js 20.19+.
- `npm install`
- `npm run typecheck`
- `npm test`

## Analysis modules

- Constant-velocity Kalman filter and full two-state Rauch–Tung–Striebel smoother, including smoothed velocity and uncertainty
- Penalized change-point segmentation and Bayesian online change probabilities
- Regime summaries and confidence heuristics
- Irregular-sample Lomb–Scargle periodograms and Haar wavelet decomposition/denoising
- Dynamic Time Warping and recurrence quantification
- Residual bootstrap Monte Carlo forecasts, held-out conformal interval widening, and expanding-window replay
- Cross-validated drift, linear, Kalman and median-drift ensemble with historical tournament scoring
- Web Worker analysis entry point and typed worker client
- Print-ready HTML reports and client-side PDF generation
- Spreadsheet formula-injection-safe CSV cell serialization

Forecast intervals and regime confidence are empirical model outputs, not guarantees. They require representative out-of-sample validation before being used operationally. Forecasts are not medical advice.
