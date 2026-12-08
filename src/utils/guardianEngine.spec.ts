import { describe, expect, it } from 'vitest'
import { TEST_CASES } from '../data/testCases'
import {
  addCurrency,
  calculateBudgetSharePercent,
  calculateCategoryBudgets,
  calculateImportLagHours,
  calculateLiteCostUsd,
  calculateMonthlySpend,
  calculateProCostUsd,
  evaluateBudgetCap,
  evaluateConfidenceGate,
  evaluateMerchantCategory,
  evaluateSyncHealth,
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

describe('Comparison Mode Unit Economics (Guardian vs Daily AI Coach Lite / Pro)', () => {
  it('computes Daily AI Coach Pro cost ($0.045/call = $1.35/user/mo) and flags 10% budget cap violation', () => {
    const proCallCost = calculateProCostUsd(12_000, 600)
    expect(proCallCost).toBe(0.045)
    expect(roundCurrency(proCallCost * 30)).toBe(1.35)

    // Guardian total $0.08 / $8.4915 = 0.94% -> PASS
    expect(calculateBudgetSharePercent(0.08)).toBe(0.94)
    expect(evaluateBudgetCap(0.08)).toBe('PASS')

    // Daily Coach Lite total $0.213 / $8.4915 = 2.51% -> PASS
    expect(calculateBudgetSharePercent(0.213)).toBe(2.51)
    expect(evaluateBudgetCap(0.213)).toBe('PASS')

    // Daily Coach Pro total $1.410 / $8.4915 ≈ 16.60% (16.61% vs $8.49) -> EXCEEDS_CAP
    expect(calculateBudgetSharePercent(1.41)).toBe(16.6)
    expect(evaluateBudgetCap(1.41)).toBe('EXCEEDS_CAP')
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
