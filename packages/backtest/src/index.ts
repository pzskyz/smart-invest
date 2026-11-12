export { loadCsv, loadCsvDir, findResearchDataDir } from "./csv-loader.js";
export {
  runBacktest,
  runBenchmark,
  runWalkForward,
  type WalkForwardResult,
} from "./engine.js";
export {
  runGoalPlan,
  runMonteCarlo,
  griVolFactor,
  griDriftAnnual,
  GOAL_DISCLAIMER,
  type MonteCarloPath,
} from "./goal-plan.js";
export {
  runGriBacktest,
  CANDIDATE_WEIGHTS,
  GRI_THRESHOLDS,
  factorForPillar,
  cpiFactorForDates,
  scoreDaily,
  MARKET_TICKERS,
  MACRO_TICKERS,
  type GriWeights,
  type GriBacktestRow,
  type GriBacktestResult,
} from "./gri-backtest.js";
export {
  scoreHeadline,
  POSITIVE_WORDS,
  NEGATIVE_WORDS,
  NEGATION_WORDS,
  INTENSIFIER_WORDS,
} from "./sentiment-lexicon.js";
export {
  computeTaxReport,
  type TaxTx,
  type YearTaxRow,
  type TaxReportResult,
} from "./tax-report.js";
export {
  computeRiskXray,
  type ClassAllocation,
  type FactorExposure,
  type OverlapWarning,
  type RiskXrayResult,
} from "./risk-xray.js";
