# AetherWeight

Weight intelligence and longitudinal analysis.

Production application: https://aetherweight.vercel.app

## Repository
This repository contains a dependency-light TypeScript statistical engine and CI verification pipeline. The production web application is deployed separately; repository presence does not imply that every research method has been integrated into the live UI.

## Development
Requires Node.js 20+.
- `npm install`
- `npm run typecheck`
- `npm test`

## Methods
- Constant-velocity Kalman filtering and Rauch–Tung–Striebel smoothing
- Penalized change-point segmentation and Bayesian online change probabilities
- Regime summaries, irregular-sample Lomb–Scargle periodograms
- Dynamic Time Warping and recurrence quantification
- Residual bootstrap forecast intervals and expanding-window historical replay

Forecasts are estimates, not medical advice. Validate assumptions and calibration on representative, leakage-free data before operational use.
