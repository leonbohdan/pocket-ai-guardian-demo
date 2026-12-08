import type {
  CategoryBudgetConfig,
  CategoryBudgetSummary,
  CategoryCorrectionResult,
  ConfidenceGateDecision,
  ScenarioUnitEconomics,
  ScenarioUnitEconomicsInput,
  SyncHealthInput,
  SyncHealthResult,
  TransactionCategory,
  TransactionItem,
} from '../types/guardian'

export const SUBSCRIPTION_PRICE_USD = 9.99
export const STORE_COMMISSION_RATE = 0.15
export const NET_REVENUE_PER_PAID_USER_USD =
  Math.round(SUBSCRIPTION_PRICE_USD * (1 - STORE_COMMISSION_RATE) * 10000) /
  10000
export const OTHER_VARIABLE_COSTS_USD = 0.9
export const CURRENT_INSIGHTS_MONTHLY_COST_USD = 0.06
export const AI_BUDGET_CAP_PERCENT = 10
export const AI_BUDGET_CAP_USD =
  Math.round(
    NET_REVENUE_PER_PAID_USER_USD * (AI_BUDGET_CAP_PERCENT / 100) * 100000,
  ) / 100000
export const REMAINING_AI_BUDGET_USD =
  Math.round((AI_BUDGET_CAP_USD - CURRENT_INSIGHTS_MONTHLY_COST_USD) * 100000) /
  100000
export const PAID_USER_BASE = 5223
export const ADDITIONAL_LIFETIME_MONTHS = 4

export const LITE_INPUT_RATE_PER_MILLION = 0.35
export const LITE_OUTPUT_RATE_PER_MILLION = 1.5
export const PRO_INPUT_RATE_PER_MILLION = 3.0
export const PRO_OUTPUT_RATE_PER_MILLION = 15.0
export const MAX_SYNC_LAG_HOURS = 48
export const HIGH_CONFIDENCE_THRESHOLD = 0.9
export const MEDIUM_CONFIDENCE_THRESHOLD = 0.7

export const AVAILABLE_CATEGORIES: TransactionCategory[] = [
  'Dining',
  'Transport',
  'Shopping',
  'Bills',
  'Groceries',
  'Coffee',
  'Fitness',
  'Uncategorized',
  'Other',
]

const MERCHANT_CATEGORY_RULES: Record<
  string,
  { category: TransactionCategory; confidence: number; reason: string }
> = {
  'uber eats': {
    category: 'Dining',
    confidence: 0.97,
    reason: 'Food delivery merchant (MCC 5812) misclassified by bank feed',
  },
  bolt: {
    category: 'Transport',
    confidence: 0.95,
    reason: 'Ride-hailing mobility service misclassified as Dining',
  },
  ikea: {
    category: 'Shopping',
    confidence: 0.96,
    reason: 'Home furnishings retail merchant misclassified as Bills',
  },
  'amzn mktp us*2k9': {
    category: 'Shopping',
    confidence: 0.94,
    reason: 'Amazon Marketplace merchant normalized from Uncategorized',
  },
}

/**
 * Round monetary values to 2 decimal places to avoid JS floating-point drift.
 */
export function roundCurrency(amount: number): number {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100
  return Object.is(rounded, -0) ? 0 : rounded
}

export function addCurrency(a: number, b: number): number {
  return roundCurrency(a + b)
}

export function subtractCurrency(a: number, b: number): number {
  return roundCurrency(a - b)
}

export function roundToDecimals(value: number, decimals: number): number {
  const factor = 10 ** decimals
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor
  return Object.is(rounded, -0) ? 0 : rounded
}

export function formatUsd(amount: number): string {
  const normalized = roundCurrency(amount)
  const sign = normalized < 0 ? '-' : ''
  return `${sign}$${Math.abs(normalized).toFixed(2)}`
}

export function formatUsdWithCommas(amount: number): string {
  const normalized = roundCurrency(amount)
  const sign = normalized < 0 ? '-' : ''
  const formatted = Math.abs(normalized).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${sign}$${formatted}`
}

export function formatBreakEvenLiftPp(liftPp: number): string {
  const decimals = liftPp < 0.1 ? 3 : 2
  return `+${liftPp.toFixed(decimals)} p.p.`
}

export function calculateLiteCostUsd(
  inputTokens: number,
  outputTokens: number,
): number {
  const safeIn = Math.max(0, inputTokens)
  const safeOut = Math.max(0, outputTokens)
  const cost =
    (safeIn / 1_000_000) * LITE_INPUT_RATE_PER_MILLION +
    (safeOut / 1_000_000) * LITE_OUTPUT_RATE_PER_MILLION
  return Math.round(cost * 1_000_000) / 1_000_000
}

export function calculateProCostUsd(
  inputTokens: number,
  outputTokens: number,
): number {
  const safeIn = Math.max(0, inputTokens)
  const safeOut = Math.max(0, outputTokens)
  const cost =
    (safeIn / 1_000_000) * PRO_INPUT_RATE_PER_MILLION +
    (safeOut / 1_000_000) * PRO_OUTPUT_RATE_PER_MILLION
  return Math.round(cost * 1_000_000) / 1_000_000
}

export function calculateBudgetSharePercent(
  totalMonthlyAiCostUsd: number,
  netRevenuePerUserUsd = NET_REVENUE_PER_PAID_USER_USD,
): number {
  if (netRevenuePerUserUsd <= 0) {
    return 0
  }
  return Math.round((totalMonthlyAiCostUsd / netRevenuePerUserUsd) * 10000) / 100
}

export function evaluateBudgetCap(
  totalMonthlyAiCostUsd: number,
  netRevenuePerUserUsd = NET_REVENUE_PER_PAID_USER_USD,
): 'PASS' | 'EXCEEDS_CAP' {
  const capUsd = netRevenuePerUserUsd * (AI_BUDGET_CAP_PERCENT / 100)
  return totalMonthlyAiCostUsd <= capUsd + 1e-9 ? 'PASS' : 'EXCEEDS_CAP'
}

/**
 * Computes full Pocket Case Study (Task 2) unit economics dynamically from base constants.
 */
export function calculateScenarioUnitEconomics(
  input: ScenarioUnitEconomicsInput,
): ScenarioUnitEconomics {
  const paidUsers = input.paidUsers ?? PAID_USER_BASE
  const netRevenuePerUserUsd =
    input.netRevenuePerUserUsd ?? NET_REVENUE_PER_PAID_USER_USD
  const otherVariableCostsUsd =
    input.otherVariableCostsUsd ?? OTHER_VARIABLE_COSTS_USD
  const currentInsightsCostMo =
    input.currentInsightsCostMo ?? CURRENT_INSIGHTS_MONTHLY_COST_USD
  const additionalLifetimeMonths =
    input.additionalLifetimeMonths ?? ADDITIONAL_LIFETIME_MONTHS

  const costPerCallUsd =
    input.pricingTier === 'pro'
      ? calculateProCostUsd(input.inputTokensPerCall, input.outputTokensPerCall)
      : calculateLiteCostUsd(
          input.inputTokensPerCall,
          input.outputTokensPerCall,
        )

  const featureCostPerUserMo = roundToDecimals(
    costPerCallUsd * input.callsPerMonth,
    4,
  )
  const totalAiCostPerUserMo = roundToDecimals(
    featureCostPerUserMo + currentInsightsCostMo,
    4,
  )
  const budgetSharePercent = calculateBudgetSharePercent(
    totalAiCostPerUserMo,
    netRevenuePerUserUsd,
  )
  const budgetStatus = evaluateBudgetCap(
    totalAiCostPerUserMo,
    netRevenuePerUserUsd,
  )

  const fleetFeatureCostMo = roundCurrency(featureCostPerUserMo * paidUsers)
  const fleetTotalAiCostMo = roundCurrency(totalAiCostPerUserMo * paidUsers)

  const rawMonthlyContribution =
    netRevenuePerUserUsd - otherVariableCostsUsd - totalAiCostPerUserMo
  const monthlyContributionPerUserUsd = roundToDecimals(
    rawMonthlyContribution,
    4,
  )
  const rawContribution4Mo = rawMonthlyContribution * additionalLifetimeMonths
  const contributionPerRetainedUserUsd = roundCurrency(rawContribution4Mo)

  const breakEvenRenewalLiftPp =
    rawContribution4Mo > 0
      ? roundToDecimals((featureCostPerUserMo / rawContribution4Mo) * 100, 3)
      : 0
  const breakEvenRetainedUsers =
    rawContribution4Mo > 0
      ? roundToDecimals(
          (featureCostPerUserMo * paidUsers) / rawContribution4Mo,
          2,
        )
      : 0

  return {
    pricingTier: input.pricingTier,
    inputTokensPerCall: input.inputTokensPerCall,
    outputTokensPerCall: input.outputTokensPerCall,
    callsPerMonth: input.callsPerMonth,
    costPerCallUsd,
    featureCostPerUserMo,
    currentInsightsCostMo,
    totalAiCostPerUserMo,
    budgetSharePercent,
    budgetStatus,
    paidUsers,
    fleetFeatureCostMo,
    fleetTotalAiCostMo,
    monthlyContributionPerUserUsd,
    contributionPerRetainedUserUsd,
    breakEvenRenewalLiftPp,
    breakEvenRetainedUsers,
  }
}

export function formatCostUsd(costUsd: number): string {
  return `$${costUsd.toFixed(4)}`
}

/**
 * Computes elapsed hours between transaction event_date and imported_date.
 */
export function calculateImportLagHours(
  eventDate: string,
  importedDate: string,
): number {
  const eventMs = Date.parse(eventDate)
  const importMs = Date.parse(importedDate)
  if (Number.isNaN(eventMs) || Number.isNaN(importMs)) {
    return 0
  }
  const diffHours = (importMs - eventMs) / (1000 * 60 * 60)
  return Math.max(0, Math.round(diffHours * 10) / 10)
}

/**
 * Stage 1: Sync Health Guard (Deterministic, 0 LLM tokens).
 * Returns DEGRADED and blocks AI Insights if sync_failed === true or import lag > 48h.
 */
export function evaluateSyncHealth(input: SyncHealthInput): SyncHealthResult {
  const importLagHours = calculateImportLagHours(
    input.eventDate,
    input.importedDate,
  )
  const isLagExceeded = importLagHours > MAX_SYNC_LAG_HOURS
  const isDegraded = input.syncFailed || isLagExceeded

  let reason = 'Bank sync healthy and within 48h SLA'
  if (input.syncFailed && isLagExceeded) {
    reason = `sync_failed=true and import lag ${importLagHours}h (> ${MAX_SYNC_LAG_HOURS}h)`
  } else if (input.syncFailed) {
    reason = 'Bank connection returned sync_failed=true'
  } else if (isLagExceeded) {
    reason = `Import lag ${importLagHours}h exceeds ${MAX_SYNC_LAG_HOURS}h threshold`
  }

  return {
    status: isDegraded ? 'DEGRADED' : 'OK',
    blockInsights: isDegraded,
    importLagHours,
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    costUsd: 0,
    reason,
  }
}

/**
 * Stage 2: Confidence Gate for Smart Deduplicator.
 * P >= 0.90 -> CARD_PROMPT
 * 0.70 <= P < 0.90 -> QUIET_BADGE
 * P < 0.70 -> IGNORE
 */
export function evaluateConfidenceGate(
  confidence: number,
): ConfidenceGateDecision {
  if (confidence >= HIGH_CONFIDENCE_THRESHOLD) {
    return 'CARD_PROMPT'
  }
  if (confidence >= MEDIUM_CONFIDENCE_THRESHOLD) {
    return 'QUIET_BADGE'
  }
  return 'IGNORE'
}

/**
 * Stage 3: Context-Aware Auto-Categorizer.
 * Detects merchant/category mismatch and returns corrected category metadata.
 */
export function evaluateMerchantCategory(
  transaction: TransactionItem,
): CategoryCorrectionResult {
  const key = transaction.merchant.trim().toLowerCase()
  const rule = MERCHANT_CATEGORY_RULES[key]

  if (rule && rule.category !== transaction.rawCategory) {
    return {
      transactionId: transaction.id,
      merchant: transaction.merchant,
      originalCategory: transaction.rawCategory,
      suggestedCategory: rule.category,
      wasCorrected: true,
      confidence: rule.confidence,
      reason: rule.reason,
    }
  }

  return {
    transactionId: transaction.id,
    merchant: transaction.merchant,
    originalCategory: transaction.rawCategory,
    suggestedCategory: transaction.rawCategory,
    wasCorrected: false,
    confidence: 1,
    reason: 'Category matches merchant profile',
  }
}

export function getEffectiveCategory(
  transaction: TransactionItem,
  guardianEnabled: boolean,
): TransactionCategory {
  if (!guardianEnabled) {
    return transaction.rawCategory
  }
  if (transaction.categoryOverride) {
    return transaction.categoryOverride
  }
  return transaction.aiCategory ?? transaction.rawCategory
}

/**
 * Calculates total active spend across non-merged transactions with exact 2-decimal precision.
 */
export function calculateMonthlySpend(transactions: TransactionItem[]): number {
  return transactions.reduce((sum, tx) => {
    if (tx.merged) {
      return sum
    }
    return addCurrency(sum, tx.amountUsd)
  }, 0)
}

/**
 * Merges a duplicate transaction by marking it merged (non-destructive for 1-click Undo).
 */
export function mergeDuplicateTransaction(
  transactions: TransactionItem[],
  duplicateId: string,
): {
  transactions: TransactionItem[]
  mergedAmountUsd: number
  newMonthlySpendUsd: number
} {
  let mergedAmountUsd = 0
  const updated = transactions.map((tx) => {
    if (tx.id === duplicateId && !tx.merged) {
      mergedAmountUsd = tx.amountUsd
      return { ...tx, merged: true }
    }
    return tx
  })

  return {
    transactions: updated,
    mergedAmountUsd: roundCurrency(mergedAmountUsd),
    newMonthlySpendUsd: calculateMonthlySpend(updated),
  }
}

/**
 * Undoes a previously merged duplicate transaction and restores the exact original balance.
 */
export function undoDuplicateMerge(
  transactions: TransactionItem[],
  duplicateId: string,
): {
  transactions: TransactionItem[]
  restoredAmountUsd: number
  newMonthlySpendUsd: number
} {
  let restoredAmountUsd = 0
  const updated = transactions.map((tx) => {
    if (tx.id === duplicateId && tx.merged) {
      restoredAmountUsd = tx.amountUsd
      return { ...tx, merged: false }
    }
    return tx
  })

  return {
    transactions: updated,
    restoredAmountUsd: roundCurrency(restoredAmountUsd),
    newMonthlySpendUsd: calculateMonthlySpend(updated),
  }
}

/**
 * Calculates category budget bars comparing raw bank categories (Before) vs active view.
 */
export function calculateCategoryBudgets(
  transactions: TransactionItem[],
  budgets: CategoryBudgetConfig[],
  guardianEnabled: boolean,
): CategoryBudgetSummary[] {
  return budgets.map((budget) => {
    const beforeSpent = transactions.reduce((sum, tx) => {
      if (tx.merged || tx.rawCategory !== budget.category) {
        return sum
      }
      return addCurrency(sum, tx.amountUsd)
    }, 0)

    const currentSpent = transactions.reduce((sum, tx) => {
      if (tx.merged) {
        return sum
      }
      const category = getEffectiveCategory(tx, guardianEnabled)
      if (category !== budget.category) {
        return sum
      }
      return addCurrency(sum, tx.amountUsd)
    }, 0)

    const percentUsed =
      budget.limitUsd > 0
        ? Math.min(100, Math.round((currentSpent / budget.limitUsd) * 100))
        : 0

    return {
      category: budget.category,
      spentUsd: roundCurrency(currentSpent),
      limitUsd: roundCurrency(budget.limitUsd),
      percentUsed,
      deltaFromBeforeUsd: subtractCurrency(currentSpent, beforeSpent),
    }
  })
}
