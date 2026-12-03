export { loadCsv, loadCsvDir, findResearchDataDir } from "./csv-loader.js";
export {
  SHARPE_MIN_VOLATILITY,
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
  GRI_MODEL,
  buildGriFactors,
  officialGriWeights,
  type GriModelConfig,
  type GriFactorSet,
  GRI_THRESHOLDS,
  factorForPillar,
  cpiFactorForDates,
  scoreDaily,
  MARKET_TICKERS,
  MACRO_TICKERS,
  CPI_TICKERS,
  YAHOO_REFRESH_TARGETS,
  YAHOO_ENGINE_TICKERS,
  refreshProgressWarning,
  type YahooRefreshTarget,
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
export {
  computeStressTest,
  marketSensitivityFromSeries,
  STRESS_DISCLAIMER,
  type ClassAllocation as StressClassAllocation,
  type PillarScores,
  type StressScenario,
  type StressTestResult,
} from "./stress-test.js";
export {
  parseBrokerCsv,
  parseCsvLine as parseImportCsvLine,
  SUPPORTED_SOURCES,
  TEMPLATE_CSV,
  type BrokerSource,
  type ParsedTx,
  type ParseError,
  type ImportResult,
  type ImportMeta,
} from "./import-parser.js";
export {
  GRI_TILT_RULES,
  applyGriTilt,
  runGriTilt,
  type GriTiltRule,
  type GriTiltInput,
  type GriTiltResult,
} from "./gri-tilt.js";
export {
  ALLOCATION_TEMPLATES,
  TIEN_GUI_LAI_CO_DINH,
  J2_BACKTEST_PERIOD,
  J2_PAST_LABEL,
  J2_DISCLAIMER,
  J2_GIA_DINH,
  J2_GIOI_HAN,
  classesExcludedByConstraints,
  runTemplateBacktests,
  type J2AssetClass,
  type AllocationRange,
  type J2Template,
  type TemplateBacktestResult,
  type J2PerClass,
} from "./allocation-templates.js";
export {
  INVESTOR_QUESTIONS,
  INVESTOR_PROFILE_BANDS,
  INVESTOR_PROFILE_DISCLAIMER,
  scoreProfile,
  type InvestorQuestion,
  type InvestorQuestionOption,
  type InvestorBand,
  type InvestorBandId,
  type InvestorProfileResult,
} from "./investor-profile.js";
export {
  SAVINGS_RATES,
  SAVINGS_RATES_DISCLAIMER,
  SAVINGS_RATES_SOURCE,
  SAVINGS_RATES_UPDATED_AT,
  bestSavingsRate,
  savingsRateTable,
  type SavingsBankRates,
  type SavingsBest,
} from "./savings-rates.js";
export {
  WEEKLY_DIGEST_DISCLAIMER,
  buildWeeklyDigest,
  mondayOf,
  type DigestInput,
  type DigestSection,
  type WeeklyDigest,
} from "./weekly-digest.js";
export {
  LIFE_STAGES,
  LIFE_STAGE_SOURCE,
  LIFE_STAGE_DISCLAIMER,
  FINANCIAL_TARGET_TYPES,
  suggestLifeStageGoals,
  type LifeStage,
  type LifeStageGoal,
  type LifeStageSuggestions,
} from "./life-stage.js";
