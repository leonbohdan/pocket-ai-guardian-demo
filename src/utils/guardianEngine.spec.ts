import { describe, expect, it } from 'vitest'
import { FEATURE_VARIANTS, TEST_CASES } from '../data/testCases'
import {
  ADDITIONAL_LIFETIME_MONTHS,
  AI_BUDGET_CAP_PERCENT,
  AI_BUDGET_CAP_USD,
  CURRENT_INSIGHTS_MONTHLY_COST_USD,
  LITE_INPUT_RATE_PER_MILLION,
  LITE_OUTPUT_RATE_PER_MILLION,
  NET_REVENUE_PER_PAID_USER_USD,
  OTHER_VARIABLE_COSTS_USD,
  PAID_USER_BASE,
  PRO_INPUT_RATE_PER_MILLION,
  PRO_OUTPUT_RATE_PER_MILLION,
  REMAINING_AI_BUDGET_USD,
  STORE_COMMISSION_RATE,
  SUBSCRIPTION_PRICE_USD,
  addCurrency,
  calculateBudgetSharePercent,
  calculateCategoryBudgets,
  calculateImportLagHours,
  calculateLiteCostUsd,
  calculateMonthlySpend,
  calculateProCostUsd,
  calculateScenarioUnitEconomics,
  evaluateBudgetCap,
  evaluateConfidenceGate,
  evaluateMerchantCategory,
  evaluateSyncHealth,
  formatBreakEvenLiftPp,
  formatUsdWithCommas,
  mergeDuplicateTransaction,
  roundCurrency,
  subtractCurrency,
  undoDuplicateMerge,
} from './guardianEngine'

describe('Sync Health Guard (Deterministic, 0 tokens)', () => {
  it('returns DEGRADED and blocks AI Insights with 0 tokens when sync_failed is true', () => {
    const result = evaluateSyncHealth({
      syncFailed: true,
      eventDate: '2026-09-04',
      importedDate: '2026-09-04',
    })

    expect(result.status).toBe('DEGRADED')
    expect(result.blockInsights).toBe(true)
    expect(result.totalTokens).toBe(0)
    expect(result.costUsd).toBe(0)
  })

  it('returns DEGRADED and blocks AI Insights with 0 tokens when import lag > 48 hours (U0006/U0018 10-day lag)', () => {
    const lag = calculateImportLagHours('2026-08-25', '2026-09-04')
    expect(lag).toBe(240)

    const result = evaluateSyncHealth({
      syncFailed: false,
      eventDate: '2026-08-25',
      importedDate: '2026-09-04',
    })

    expect(result.status).toBe('DEGRADED')
    expect(result.blockInsights).toBe(true)
    expect(result.importLagHours).toBe(240)
    expect(result.totalTokens).toBe(0)
    expect(result.costUsd).toBe(0)
  })

  it('returns OK and allows insights when sync_failed is false and lag <= 48 hours', () => {
    const result = evaluateSyncHealth({
      syncFailed: false,
      eventDate: '2026-09-02',
      importedDate: '2026-09-04',
    })

    expect(result.importLagHours).toBe(48)
    expect(result.status).toBe('OK')
    expect(result.blockInsights).toBe(false)
    expect(result.totalTokens).toBe(0)
    expect(result.costUsd).toBe(0)
  })
})

describe('Confidence Gate (Smart Deduplicator thresholds)', () => {
  it('returns CARD_PROMPT when P >= 0.90 (including boundary 0.90 and Case 2 P = 0.96)', () => {
    expect(evaluateConfidenceGate(0.9)).toBe('CARD_PROMPT')
    expect(evaluateConfidenceGate(0.96)).toBe('CARD_PROMPT')
    expect(evaluateConfidenceGate(1.0)).toBe('CARD_PROMPT')
  })

  it('returns QUIET_BADGE when 0.70 <= P < 0.90 (including boundary 0.70 and Case 4 P = 0.78)', () => {
    expect(evaluateConfidenceGate(0.7)).toBe('QUIET_BADGE')
    expect(evaluateConfidenceGate(0.78)).toBe('QUIET_BADGE')
    expect(evaluateConfidenceGate(0.89)).toBe('QUIET_BADGE')
  })

  it('returns IGNORE when P < 0.70', () => {
    expect(evaluateConfidenceGate(0.69)).toBe('IGNORE')
    expect(evaluateConfidenceGate(0.35)).toBe('IGNORE')
    expect(evaluateConfidenceGate(0)).toBe('IGNORE')
  })
})

describe('Balance & Undo Precision (Financial Math)', () => {
  it('avoids floating-point precision drift (0.1 + 0.2 === 0.3)', () => {
    expect(addCurrency(0.1, 0.2)).toBe(0.3)
    expect(subtractCurrency(0.3, 0.1)).toBe(0.2)
    expect(roundCurrency(19.230000000000004)).toBe(19.23)
  })

  it('reduces monthly spend by exact duplicate amount_usd ($19.23) and restores exact initial value on Undo', () => {
    const initialTransactions = TEST_CASES.duplicate.transactions.map((t) => ({
      ...t,
    }))
    const initialTotal = calculateMonthlySpend(initialTransactions)
    expect(initialTotal).toBe(91.55)

    const merged = mergeDuplicateTransaction(initialTransactions, 'E00080')
    expect(merged.mergedAmountUsd).toBe(19.23)
    expect(merged.newMonthlySpendUsd).toBe(72.32)
    expect(subtractCurrency(initialTotal, merged.newMonthlySpendUsd)).toBe(
      19.23,
    )

    const restored = undoDuplicateMerge(merged.transactions, 'E00080')
    expect(restored.restoredAmountUsd).toBe(19.23)
    expect(restored.newMonthlySpendUsd).toBe(initialTotal)
  })

  it('keeps both Starbucks charges ($9.00 total) intact in Case 4', () => {
    const coffeeTotal = calculateMonthlySpend(
      TEST_CASES['edge-case'].transactions,
    )
    expect(coffeeTotal).toBe(9)
  })
})

describe('Context-Aware Auto-Categorizer & Budget Recalculation (Case 3 U0056)', () => {
  it('detects and corrects Uber Eats -> Dining, Bolt -> Transport, IKEA -> Shopping', () => {
    const txs = TEST_CASES.categories.transactions
    const uber = evaluateMerchantCategory(txs.find((t) => t.id === 'E00732')!)
    const bolt = evaluateMerchantCategory(txs.find((t) => t.id === 'E00733')!)
    const ikea = evaluateMerchantCategory(txs.find((t) => t.id === 'E00734')!)

    expect(uber.wasCorrected).toBe(true)
    expect(uber.suggestedCategory).toBe('Dining')

    expect(bolt.wasCorrected).toBe(true)
    expect(bolt.suggestedCategory).toBe('Transport')

    expect(ikea.wasCorrected).toBe(true)
    expect(ikea.suggestedCategory).toBe('Shopping')
  })

  it('recalculates category budget totals accurately between Before and With AI Guardian', () => {
    const txs = TEST_CASES.categories.transactions
    const budgets = TEST_CASES.categories.budgets!

    const beforeBudgets = calculateCategoryBudgets(txs, budgets, false)
    const afterBudgets = calculateCategoryBudgets(txs, budgets, true)

    const beforeDining = beforeBudgets.find((b) => b.category === 'Dining')!
    const afterDining = afterBudgets.find((b) => b.category === 'Dining')!
    const beforeTransport = beforeBudgets.find(
      (b) => b.category === 'Transport',
    )!
    const afterTransport = afterBudgets.find(
      (b) => b.category === 'Transport',
    )!
    const beforeShopping = beforeBudgets.find((b) => b.category === 'Shopping')!
    const afterShopping = afterBudgets.find((b) => b.category === 'Shopping')!
    const beforeBills = beforeBudgets.find((b) => b.category === 'Bills')!
    const afterBills = afterBudgets.find((b) => b.category === 'Bills')!

    // Before: Dining had Bolt ($26.69) + Green Bowl ($24.50) = $51.19
    // After: Dining has Uber Eats ($9.95) + Green Bowl ($24.50) = $34.45
    expect(beforeDining.spentUsd).toBe(51.19)
    expect(afterDining.spentUsd).toBe(34.45)

    // Before: Transport had Uber Eats ($9.95)
    // After: Transport has Bolt ($26.69)
    expect(beforeTransport.spentUsd).toBe(9.95)
    expect(afterTransport.spentUsd).toBe(26.69)

    // Before: Shopping had Uniqlo ($29.00)
    // After: Shopping has Uniqlo ($29.00) + IKEA ($31.20) = $60.20
    expect(beforeShopping.spentUsd).toBe(29)
    expect(afterShopping.spentUsd).toBe(60.2)

    // Before: Bills had City Power ($54.00) + IKEA ($31.20) = $85.20
    // After: Bills has City Power ($54.00)
    expect(beforeBills.spentUsd).toBe(85.2)
    expect(afterBills.spentUsd).toBe(54)
  })
})

describe('LLM Lite Cost Formula ($0.35 / 1M input, $1.50 / 1M output)', () => {
  it('computes exact cost for 0 tokens as $0.0000', () => {
    expect(calculateLiteCostUsd(0, 0)).toBe(0)
  })

  it('computes exact cost using Lite pricing formula', () => {
    // 1_000_000 input + 1_000_000 output = $1.85
    expect(calculateLiteCostUsd(1_000_000, 1_000_000)).toBe(1.85)
    // Case 2: 640 input ($0.000224) + 180 output ($0.000270) = $0.000494
    expect(calculateLiteCostUsd(640, 180)).toBe(0.000494)
    // Daily AI Coach Lite: 12,000 in + 600 out = $0.0051/call ($0.153/mo for 30 calls)
    expect(calculateLiteCostUsd(12_000, 600)).toBe(0.0051)
  })
})

describe('Official Pocket Case Study (Task 2) Reference Financial Parameters & Unit Economics', () => {
  it('enforces exact base financial constants', () => {
    expect(SUBSCRIPTION_PRICE_USD).toBe(9.99)
    expect(STORE_COMMISSION_RATE).toBe(0.15)
    expect(NET_REVENUE_PER_PAID_USER_USD).toBe(8.4915)
    expect(OTHER_VARIABLE_COSTS_USD).toBe(0.9)
    expect(CURRENT_INSIGHTS_MONTHLY_COST_USD).toBe(0.06)
    expect(AI_BUDGET_CAP_PERCENT).toBe(10)
    expect(AI_BUDGET_CAP_USD).toBe(0.84915)
    expect(REMAINING_AI_BUDGET_USD).toBe(0.78915)
    expect(PAID_USER_BASE).toBe(5223)
    expect(ADDITIONAL_LIFETIME_MONTHS).toBe(4)
    expect(LITE_INPUT_RATE_PER_MILLION).toBe(0.35)
    expect(LITE_OUTPUT_RATE_PER_MILLION).toBe(1.5)
    expect(PRO_INPUT_RATE_PER_MILLION).toBe(3.0)
    expect(PRO_OUTPUT_RATE_PER_MILLION).toBe(15.0)
  })

  it('enforces exact boundary precision on the 10% AI Budget Cap ($0.84915)', () => {
    expect(evaluateBudgetCap(0.84915)).toBe('PASS')
    expect(evaluateBudgetCap(0.8492)).toBe('EXCEEDS_CAP')
  })

  it('Scenario 1 — Daily AI Coach (Lite): verifies exact per-call, monthly, fleet (5,223), budget %, and break-even lift', () => {
    const econ = calculateScenarioUnitEconomics({
      pricingTier: 'lite',
      inputTokensPerCall: 12_000,
      outputTokensPerCall: 600,
      callsPerMonth: 30,
    })

    expect(econ.costPerCallUsd).toBe(0.0051)
    expect(econ.featureCostPerUserMo).toBe(0.153)
    expect(econ.totalAiCostPerUserMo).toBe(0.213)
    expect(econ.budgetSharePercent).toBe(2.51)
    expect(econ.budgetStatus).toBe('PASS')
    expect(econ.fleetFeatureCostMo).toBe(799.12)
    expect(econ.fleetTotalAiCostMo).toBe(1112.5)
    expect(formatUsdWithCommas(econ.fleetFeatureCostMo)).toBe('$799.12')
    expect(formatUsdWithCommas(econ.fleetTotalAiCostMo)).toBe('$1,112.50')
    expect(econ.contributionPerRetainedUserUsd).toBe(29.51)
    expect(formatBreakEvenLiftPp(econ.breakEvenRenewalLiftPp)).toBe('+0.52 p.p.')

    // Verify FEATURE_VARIANTS matches computed model exactly
    const variant = FEATURE_VARIANTS['coach-lite']
    expect(variant.costPerCallUsd).toBe(0.0051)
    expect(variant.featureCostPerUserMo).toBe(0.153)
    expect(variant.totalAiCostPerUserMo).toBe(0.213)
    expect(variant.budgetSharePercent).toBe(2.51)
    expect(variant.budgetStatus).toBe('PASS')
    expect(variant.fleetFeatureCostMo).toBe(799.12)
    expect(variant.fleetTotalAiCostMo).toBe(1112.5)
    expect(variant.contributionPerRetainedUserUsd).toBe(29.51)
    expect(variant.incompleteDataErrorRate).toContain('27%')
  })

  it('Scenario 2 — Daily AI Coach (Pro): verifies exact per-call, monthly, fleet (5,223), 16.60% cap breach, and break-even lift', () => {
    const proCallCost = calculateProCostUsd(12_000, 600)
    expect(proCallCost).toBe(0.045)
    expect(roundCurrency(proCallCost * 30)).toBe(1.35)

    const econ = calculateScenarioUnitEconomics({
      pricingTier: 'pro',
      inputTokensPerCall: 12_000,
      outputTokensPerCall: 600,
      callsPerMonth: 30,
    })

    expect(econ.costPerCallUsd).toBe(0.045)
    expect(econ.featureCostPerUserMo).toBe(1.35)
    expect(econ.totalAiCostPerUserMo).toBe(1.41)
    expect(econ.budgetSharePercent).toBe(16.6)
    expect(econ.budgetSharePercent.toFixed(2)).toBe('16.60')
    expect(calculateBudgetSharePercent(1.41)).toBe(16.6)
    expect(econ.budgetStatus).toBe('EXCEEDS_CAP')
    expect(evaluateBudgetCap(1.41)).toBe('EXCEEDS_CAP')
    expect(econ.fleetFeatureCostMo).toBe(7051.05)
    expect(econ.fleetTotalAiCostMo).toBe(7364.43)
    expect(formatUsdWithCommas(econ.fleetFeatureCostMo)).toBe('$7,051.05')
    expect(formatUsdWithCommas(econ.fleetTotalAiCostMo)).toBe('$7,364.43')
    expect(econ.contributionPerRetainedUserUsd).toBe(24.73)
    expect(formatBreakEvenLiftPp(econ.breakEvenRenewalLiftPp)).toBe('+5.46 p.p.')

    // Verify FEATURE_VARIANTS matches computed model exactly
    const variant = FEATURE_VARIANTS['coach-pro']
    expect(variant.costPerCallUsd).toBe(0.045)
    expect(variant.featureCostPerUserMo).toBe(1.35)
    expect(variant.totalAiCostPerUserMo).toBe(1.41)
    expect(variant.budgetSharePercent).toBe(16.6)
    expect(variant.budgetStatus).toBe('EXCEEDS_CAP')
    expect(variant.fleetFeatureCostMo).toBe(7051.05)
    expect(variant.fleetTotalAiCostMo).toBe(7364.43)
    expect(variant.contributionPerRetainedUserUsd).toBe(24.73)
    expect(variant.incompleteDataErrorRate).toContain('25%')
  })

  it('Scenario 3 — AI Data Guardian (Event-Driven Lite): verifies 5 triggers/mo × (1,500 in + 250 out), $0.0009/trigger, 0.76% share, $23.50 fleet, and +0.015 p.p. break-even', () => {
    expect(calculateLiteCostUsd(1500, 250)).toBe(0.0009)

    const econ = calculateScenarioUnitEconomics({
      pricingTier: 'lite',
      inputTokensPerCall: 1500,
      outputTokensPerCall: 250,
      callsPerMonth: 5,
    })

    expect(econ.costPerCallUsd).toBe(0.0009)
    expect(econ.featureCostPerUserMo).toBe(0.0045)
    expect(econ.totalAiCostPerUserMo).toBe(0.0645)
    expect(econ.budgetSharePercent).toBe(0.76)
    expect(calculateBudgetSharePercent(0.0645)).toBe(0.76)
    expect(econ.budgetStatus).toBe('PASS')
    expect(evaluateBudgetCap(0.0645)).toBe('PASS')
    expect(econ.fleetFeatureCostMo).toBe(23.5)
    expect(formatUsdWithCommas(econ.fleetFeatureCostMo)).toBe('$23.50')
    expect(econ.fleetTotalAiCostMo).toBe(336.88)
    expect(econ.contributionPerRetainedUserUsd).toBe(30.11)
    expect(econ.breakEvenRenewalLiftPp).toBe(0.015)
    expect(formatBreakEvenLiftPp(econ.breakEvenRenewalLiftPp)).toBe('+0.015 p.p.')
    expect(econ.breakEvenRetainedUsers).toBeLessThan(1)

    // Verify 4-trigger lower bound stays within ~$0.004–$0.005/user/mo range
    const econ4 = calculateScenarioUnitEconomics({
      pricingTier: 'lite',
      inputTokensPerCall: 1500,
      outputTokensPerCall: 250,
      callsPerMonth: 4,
    })
    expect(econ4.featureCostPerUserMo).toBe(0.0036)

    // Verify FEATURE_VARIANTS matches computed model exactly
    const variant = FEATURE_VARIANTS.guardian
    expect(variant.costPerCallUsd).toBe(0.0009)
    expect(variant.featureCostPerUserMo).toBe(0.0045)
    expect(variant.totalAiCostPerUserMo).toBe(0.0645)
    expect(variant.budgetSharePercent).toBe(0.76)
    expect(variant.budgetStatus).toBe('PASS')
    expect(variant.fleetFeatureCostMo).toBe(23.5)
    expect(variant.fleetTotalAiCostMo).toBe(336.88)
    expect(variant.contributionPerRetainedUserUsd).toBe(30.11)
    expect(variant.breakEvenRenewalLiftPp).toBe(0.015)
    expect(variant.breakEvenRetainedUsers).toBeLessThan(1)
  })

  it('classifies AMZN Mktp US*2K9 from Uncategorized -> Shopping (P = 0.94) for Test Case A', () => {
    const amzn = TEST_CASES['comp-guardian'].transactions.find(
      (t) => t.id === 'E01003',
    )!
    const result = evaluateMerchantCategory(amzn)
    expect(result.wasCorrected).toBe(true)
    expect(result.suggestedCategory).toBe('Shopping')
    expect(result.confidence).toBe(0.94)
  })
})
