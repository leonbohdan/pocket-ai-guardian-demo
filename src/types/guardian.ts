export type TestCaseId = 'sync-delay' | 'duplicate' | 'categories' | 'edge-case'

export type ComparisonMode = 'before' | 'guardian'

export type TransactionCategory =
  | 'Dining'
  | 'Transport'
  | 'Shopping'
  | 'Bills'
  | 'Groceries'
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

export interface EngineeringMetrics {
  modelLabel: string
  inputTokens: number
  outputTokens: number
  totalTokens: number
  costUsd: number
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
  shortTitle: string
  tabLabel: string
  badge: string
  userIds: string[]
  eventIds: string[]
  subtitle: string
  scenarioSummary: string
  rawEventPayload: Record<string, unknown>
  syncInput: SyncHealthInput
  duplicateConfidence: number | null
  duplicatePairIds?: [string, string]
  llmInputTokens: number
  llmOutputTokens: number
  categoryConfidence?: number
  transactions: TransactionItem[]
  budgets?: CategoryBudgetConfig[]
}
