export interface Observation { t:number; value:number; weight?:number }
export interface Estimate { t:number; value:number; variance:number; velocity?:number; velocityVariance?:number }
export interface ForecastPoint { t:number; median:number; lower:number; upper:number }
export interface ChangePoint { index:number; score:number; confidence:number }
export interface Regime { start:number; end:number; slope:number; mean:number; volatility:number; confidence:number }
export interface ReplayScore { origin:number; horizon:number; targetTime?:number; actual:number; predicted:number; error:number; lower:number; upper:number }
