export type TestCaseId =
  | 'sync-delay'
  | 'duplicate'
  | 'categories'
  | 'edge-case'
  | 'comp-guardian'
  | 'comp-coach-lite'
  | 'comp-coach-pro'

export type FeatureVariantId = 'guardian' | 'coach-lite' | 'coach-pro'

export type ComparisonMode = 'before' | 'guardian'

export type TransactionCategory =
  | 'Dining'
  | 'Transport'
  | 'Shopping'
  | 'Bills'
  | 'Groceries'
  | 'Coffee'
  | 'Fitness'
  | 'Uncategorized'
  | 'Other'

export type SyncHealthStatus = 'OK' | 'DEGRADED'

export type ConfidenceGateDecision = 'CARD_PROMPT' | 'QUIET_BADGE' | 'IGNORE'

export interface TransactionItem {
  id: string
  userId: string
  merchant: string
  amountUsd: number
  eventDate: string
  eventTime?: string
  importedDate: string
  rawCategory: TransactionCategory
  aiCategory?: TransactionCategory
  categoryOverride?: TransactionCategory
  aiUpdated?: boolean
  aiReason?: string
  isDuplicateCandidate?: boolean
  duplicateGroupId?: string
  merged?: boolean
}

export interface SyncHealthInput {
  syncFailed: boolean
  eventDate: string
  importedDate: string
  syncFailedDays?: number
}

export interface SyncHealthResult {
  status: SyncHealthStatus
  blockInsights: boolean
  importLagHours: number
  inputTokens: number
  outputTokens: number
  totalTokens: number
  costUsd: number
  reason: string
}

export interface CategoryCorrectionResult {
  transactionId: string
  merchant: string
  originalCategory: TransactionCategory
  suggestedCategory: TransactionCategory
  wasCorrected: boolean
  confidence: number
  reason: string
}

export interface CategoryBudgetConfig {
  category: TransactionCategory
  limitUsd: number
}

export interface CategoryBudgetSummary {
  category: TransactionCategory
  spentUsd: number
  limitUsd: number
  percentUsed: number
  deltaFromBeforeUsd: number
}

export interface PipelineTraceStep {
  stage: 'raw_input' | 'rules_gate' | 'model_trigger' | 'ui_action'
  label: string
  status: 'ok' | 'warning' | 'error' | 'ai'
  summary: string
  detail: string
}

export interface ScenarioUnitEconomicsInput {
  pricingTier: 'lite' | 'pro'
  inputTokensPerCall: number
  outputTokensPerCall: number
  callsPerMonth: number
  paidUsers?: number
  netRevenuePerUserUsd?: number
  otherVariableCostsUsd?: number
  currentInsightsCostMo?: number
  additionalLifetimeMonths?: number
}

export interface ScenarioUnitEconomics {
  pricingTier: 'lite' | 'pro'
  inputTokensPerCall: number
  outputTokensPerCall: number
  callsPerMonth: number
  costPerCallUsd: number
  featureCostPerUserMo: number
  currentInsightsCostMo: number
  totalAiCostPerUserMo: number
  budgetSharePercent: number
  budgetStatus: 'PASS' | 'EXCEEDS_CAP'
  paidUsers: number
  fleetFeatureCostMo: number
  fleetTotalAiCostMo: number
  monthlyContributionPerUserUsd: number
  contributionPerRetainedUserUsd: number
  breakEvenRenewalLiftPp: number
  breakEvenRetainedUsers: number
}

export interface FeatureVariantSpec {
  id: FeatureVariantId
  name: string
  shortName: string
  subtitle: string
  recommended?: boolean
  defaultCaseId: TestCaseId
  trigger: string
  callsPerMonth: string
  unitEconomics: ScenarioUnitEconomics
  costPerCallUsd: number
  featureCostPerUserMo: number
  currentInsightsCostMo: number
  totalAiCostPerUserMo: number
  budgetSharePercent: number
  budgetStatus: 'PASS' | 'EXCEEDS_CAP'
  budgetStatusLabel: string
  fleetFeatureCostMo: number
  fleetTotalAiCostMo: number
  contributionPerRetainedUserUsd: number
  breakEvenRenewalLiftPp: number
  breakEvenRetainedUsers: number
  completeDataErrorRate: string
  incompleteDataErrorRate: string
  errorSeverity: 'ok' | 'warning' | 'danger'
  accuracySummary: string
  retentionImpact: string
}

export interface EngineeringMetrics {
  modelLabel: string
  inputTokens: number
  outputTokens: number
  totalTokens: number
  costUsd: number
  monthlyCostPerUserUsd: number
  budgetSharePercent: number
  budgetStatus: 'PASS' | 'EXCEEDS_CAP'
  confidenceScore: number | null
  confidenceLabel: string
  gateDecision: string
  guardrails: {
    undoRateLabel: string
    undoRateOk: boolean
    precisionLabel: string
    precisionOk: boolean
    humanInTheLoop: boolean
  }
}

export interface ActionLogEntry {
  id: string
  timestamp: string
  caseId: TestCaseId
  signal: string
  description: string
  canUndo?: boolean
  undoTargetId?: string
  undone?: boolean
}

export interface GuardianTestCaseDefinition {
  id: TestCaseId
  variantId: FeatureVariantId
  isNewComparisonCase?: boolean
  shortTitle: string
  tabLabel: string
  badge: string
  userIds: string[]
  eventIds: string[]
  subtitle: string
  scenarioSummary: string
  bankName?: string
  lastSyncLabel?: string
  rawEventPayload: Record<string, unknown>
  syncInput: SyncHealthInput
  duplicateConfidence: number | null
  duplicatePairIds?: [string, string]
  pricingTier?: 'lite' | 'pro'
  llmInputTokens: number
  llmOutputTokens: number
  categoryConfidence?: number
  transactions: TransactionItem[]
  budgets?: CategoryBudgetConfig[]
}
