import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useGuardianDemo } from './useGuardianDemo'

describe('useGuardianDemo interactive flows (4 Test Cases)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('Case 1 (Sync Delay): blocks AI Insights at 0 tokens, and unlocks after Reconnect Bank', () => {
    const demo = useGuardianDemo()
    expect(demo.activeCaseId.value).toBe('sync-delay')
    expect(demo.isGuardianActive.value).toBe(true)
    expect(demo.syncHealth.value.status).toBe('DEGRADED')
    expect(demo.syncHealth.value.blockInsights).toBe(true)
    expect(demo.engineeringMetrics.value.totalTokens).toBe(0)
    expect(demo.engineeringMetrics.value.costUsd).toBe(0)

    demo.reconnectBank()
    vi.advanceTimersByTime(600)

    expect(demo.state.syncReconnected).toBe(true)
    expect(demo.syncHealth.value.status).toBe('OK')
    expect(demo.syncHealth.value.blockInsights).toBe(false)
    expect(demo.activeCaseLog.value[0]?.signal).toBe('bank_reconnected')
  })

  it('Case 2 (Duplicate): Merge reduces monthly spend by $19.23, Undo restores exact total, Keep Both leaves balance unchanged', () => {
    const demo = useGuardianDemo()
    demo.selectCase('duplicate')
    expect(demo.monthlySpendUsd.value).toBe(91.55)
    expect(demo.confidenceGate.value).toBe('CARD_PROMPT')

    // Merge duplicate
    demo.mergeDuplicate()
    expect(demo.monthlySpendUsd.value).toBe(72.32)
    expect(demo.state.duplicateDecision).toBe('merged')
    expect(demo.state.toast.visible).toBe(true)
    expect(demo.hasPendingUndoInLog.value).toBe(true)

    // Undo restores exact initial total
    demo.undoMerge()
    expect(demo.monthlySpendUsd.value).toBe(91.55)
    expect(demo.state.duplicateDecision).toBe('pending')
    expect(demo.state.toast.visible).toBe(false)

    // Keep Both dismisses card without altering balance
    demo.keepBothDuplicates()
    expect(demo.state.duplicateDecision).toBe('kept')
    expect(demo.monthlySpendUsd.value).toBe(91.55)
    expect(demo.activeCaseLog.value[0]?.signal).toBe('keep_both_confirmed')
  })

  it('Case 3 (Categories): auto-fixes categories and supports 1-click manual override with live budget recalculation', () => {
    const demo = useGuardianDemo()
    demo.selectCase('categories')

    const diningAfter = demo.categoryBudgets.value.find(
      (b) => b.category === 'Dining',
    )!
    expect(diningAfter.spentUsd).toBe(34.45)

    // Override Uber Eats ($9.95) from Dining -> Groceries
    demo.overrideCategory('E00732', 'Groceries')

    const diningAfterOverride = demo.categoryBudgets.value.find(
      (b) => b.category === 'Dining',
    )!
    expect(diningAfterOverride.spentUsd).toBe(24.5)
    expect(demo.activeCaseLog.value[0]?.signal).toBe('category_override')
  })

  it('Case 4 (Edge Case): uses QUIET_BADGE (P = 0.78), keeps balance at $9.00, and logs negative_feedback_logged', () => {
    const demo = useGuardianDemo()
    demo.selectCase('edge-case')

    expect(demo.confidenceGate.value).toBe('QUIET_BADGE')
    expect(demo.monthlySpendUsd.value).toBe(9)
    expect(demo.state.edgePopoverOpen).toBe(false)

    demo.toggleEdgePopover()
    expect(demo.state.edgePopoverOpen).toBe(true)

    demo.confirmEdgeLegitimate()
    expect(demo.state.edgeConfirmedLegitimate).toBe(true)
    expect(demo.monthlySpendUsd.value).toBe(9)
    expect(demo.activeCaseLog.value[0]?.signal).toBe('negative_feedback_logged')
  })

  it('Reset Demo restores all 4 test cases to initial state', () => {
    const demo = useGuardianDemo()
    demo.reconnectBank()
    vi.advanceTimersByTime(600)
    demo.selectCase('duplicate')
    demo.mergeDuplicate()
    demo.selectCase('edge-case')
    demo.confirmEdgeLegitimate()

    demo.resetDemo()

    expect(demo.state.syncReconnected).toBe(false)
    expect(demo.state.duplicateDecision).toBe('pending')
    expect(demo.state.edgeConfirmedLegitimate).toBe(false)
    expect(demo.state.actionLog.length).toBe(0)
    demo.selectCase('duplicate')
    expect(demo.monthlySpendUsd.value).toBe(91.55)
  })
})
