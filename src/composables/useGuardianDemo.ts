import { computed, getCurrentInstance, onUnmounted, reactive, ref } from 'vue'
import { TEST_CASES } from '../data/testCases'
import type {
  ActionLogEntry,
  CategoryBudgetSummary,
  ComparisonMode,
  ConfidenceGateDecision,
  EngineeringMetrics,
  PipelineTraceStep,
  SyncHealthResult,
  TestCaseId,
  TransactionCategory,
  TransactionItem,
} from '../types/guardian'
import {
  calculateCategoryBudgets,
  calculateLiteCostUsd,
  calculateMonthlySpend,
  evaluateConfidenceGate,
  evaluateSyncHealth,
  formatCostUsd,
  formatUsd,
  mergeDuplicateTransaction,
  undoDuplicateMerge,
} from '../utils/guardianEngine'

function cloneTransactions(items: TransactionItem[]): TransactionItem[] {
  return items.map((item) => ({ ...item }))
}

function nowTimeLabel(): string {
  const now = new Date()
  return now.toTimeString().slice(0, 8)
}

export function useGuardianDemo() {
  const activeCaseId = ref<TestCaseId>('sync-delay')
  const mode = ref<ComparisonMode>('guardian')
  const liveAnnouncement = ref('')

  const state = reactive({
    transactionsByCase: {
      'sync-delay': cloneTransactions(TEST_CASES['sync-delay'].transactions),
      duplicate: cloneTransactions(TEST_CASES.duplicate.transactions),
      categories: cloneTransactions(TEST_CASES.categories.transactions),
      'edge-case': cloneTransactions(TEST_CASES['edge-case'].transactions),
    } as Record<TestCaseId, TransactionItem[]>,
    syncReconnected: false,
    syncReconnecting: false,
    duplicateDecision: 'pending' as 'pending' | 'merged' | 'kept',
    edgePopoverOpen: false,
    edgeConfirmedLegitimate: false,
    actionLog: [] as ActionLogEntry[],
    toast: {
      visible: false,
      message: '',
      targetId: null as string | null,
      secondsLeft: 5,
      paused: false,
    },
  })

  let toastInterval: ReturnType<typeof setInterval> | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let logSeq = 0

  function announce(message: string) {
    liveAnnouncement.value = ''
    setTimeout(() => {
      liveAnnouncement.value = message
    }, 20)
  }

  function pushLog(
    caseId: TestCaseId,
    signal: string,
    description: string,
    options?: { canUndo?: boolean; undoTargetId?: string },
  ) {
    logSeq += 1
    state.actionLog.unshift({
      id: `log-${logSeq}`,
      timestamp: nowTimeLabel(),
      caseId,
      signal,
      description,
      canUndo: options?.canUndo ?? false,
      undoTargetId: options?.undoTargetId,
      undone: false,
    })
  }

  function clearToastTimer() {
    if (toastInterval !== null) {
      clearInterval(toastInterval)
      toastInterval = null
    }
  }

  function dismissToast() {
    clearToastTimer()
    state.toast.visible = false
    state.toast.paused = false
    state.toast.targetId = null
  }

  function startToast(message: string, targetId: string) {
    clearToastTimer()
    state.toast.visible = true
    state.toast.message = message
    state.toast.targetId = targetId
    state.toast.secondsLeft = 5
    state.toast.paused = false

    toastInterval = setInterval(() => {
      if (state.toast.paused) {
        return
      }
      if (state.toast.secondsLeft <= 1) {
        dismissToast()
      } else {
        state.toast.secondsLeft -= 1
      }
    }, 1000)
  }

  function pauseToastTimer() {
    state.toast.paused = true
  }

  function resumeToastTimer() {
    state.toast.paused = false
  }

  if (getCurrentInstance()) {
    onUnmounted(() => {
      clearToastTimer()
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer)
      }
    })
  }

  const activeCase = computed(() => TEST_CASES[activeCaseId.value])

  const isGuardianActive = computed(() => mode.value === 'guardian')

  const activeTransactions = computed(
    () => state.transactionsByCase[activeCaseId.value],
  )

  const syncHealth = computed<SyncHealthResult>(() => {
    const def = activeCase.value
    if (def.id === 'sync-delay' && state.syncReconnected) {
      return evaluateSyncHealth({
        syncFailed: false,
        eventDate: '2026-09-04',
        importedDate: '2026-09-04',
      })
    }
    return evaluateSyncHealth(def.syncInput)
  })

  const confidenceGate = computed<ConfidenceGateDecision | null>(() => {
    const confidence = activeCase.value.duplicateConfidence
    if (confidence === null) {
      return null
    }
    return evaluateConfidenceGate(confidence)
  })

  const monthlySpendUsd = computed(() =>
    calculateMonthlySpend(activeTransactions.value),
  )

  const categoryBudgets = computed<CategoryBudgetSummary[]>(() => {
    const budgets = activeCase.value.budgets
    if (!budgets) {
      return []
    }
    return calculateCategoryBudgets(
      activeTransactions.value,
      budgets,
      isGuardianActive.value,
    )
  })

  const activeCaseLog = computed(() =>
    state.actionLog.filter((entry) => entry.caseId === activeCaseId.value),
  )

  const hasPendingUndoInLog = computed(() =>
    state.actionLog.some(
      (entry) =>
        entry.caseId === 'duplicate' && entry.canUndo && !entry.undone,
    ),
  )

  const rawEventPreview = computed(() => {
    const base = { ...activeCase.value.rawEventPayload }
    if (activeCaseId.value === 'sync-delay' && state.syncReconnected) {
      return {
        ...base,
        sync_failed: false,
        import_lag_hours: 0,
        status: 'RECONNECTED_SYNC_COMPLETE',
      }
    }
    if (activeCaseId.value === 'edge-case' && state.edgeConfirmedLegitimate) {
      return {
        ...base,
        user_feedback_signal: 'negative_feedback_logged',
      }
    }
    return base
  })

  const engineeringMetrics = computed<EngineeringMetrics>(() => {
    const def = activeCase.value
    const guardian = isGuardianActive.value

    if (!guardian) {
      return {
        modelLabel: 'Disabled (Current Pocket)',
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        costUsd: 0,
        confidenceScore: null,
        confidenceLabel: 'N/A (No Guard)',
        gateDecision: 'BYPASSED',
        guardrails: {
          undoRateLabel: 'Unmonitored',
          undoRateOk: false,
          precisionLabel: 'Unverified',
          precisionOk: false,
          humanInTheLoop: false,
        },
      }
    }

    if (def.id === 'sync-delay') {
      const sh = syncHealth.value
      return {
        modelLabel: 'Deterministic Rule (0 tokens)',
        inputTokens: sh.inputTokens,
        outputTokens: sh.outputTokens,
        totalTokens: sh.totalTokens,
        costUsd: sh.costUsd,
        confidenceScore: 1,
        confidenceLabel: '1.00 (Deterministic)',
        gateDecision: sh.status,
        guardrails: {
          undoRateLabel: 'Undo Rate < 3% (0.0%)',
          undoRateOk: true,
          precisionLabel: 'Precision >= 90% (100%)',
          precisionOk: true,
          humanInTheLoop: true,
        },
      }
    }

    const inputTokens = def.llmInputTokens
    const outputTokens = def.llmOutputTokens
    const totalTokens = inputTokens + outputTokens
    const costUsd = calculateLiteCostUsd(inputTokens, outputTokens)

    const confidence =
      def.duplicateConfidence ?? def.categoryConfidence ?? null

    let gateDecision = 'AUTO_CATEGORIZE'
    if (def.id === 'duplicate') {
      gateDecision = `${confidenceGate.value} (P >= 0.90)`
    } else if (def.id === 'edge-case') {
      gateDecision = `${confidenceGate.value} (0.70 <= P < 0.90)`
    } else if (def.id === 'categories') {
      gateDecision = 'MERCHANT_MISMATCH_FIX'
    }

    return {
      modelLabel: 'LLM Lite ($0.35/1M in · $1.50/1M out)',
      inputTokens,
      outputTokens,
      totalTokens,
      costUsd,
      confidenceScore: confidence,
      confidenceLabel:
        confidence !== null ? `${confidence.toFixed(2)} (${Math.round(confidence * 100)}%)` : 'N/A',
      gateDecision,
      guardrails: {
        undoRateLabel: 'Undo Rate < 3% (1.8%)',
        undoRateOk: true,
        precisionLabel: 'Precision >= 90% (94.6%)',
        precisionOk: true,
        humanInTheLoop: true,
      },
    }
  })

  const pipelineTrace = computed<PipelineTraceStep[]>(() => {
    const def = activeCase.value
    const guardian = isGuardianActive.value

    if (!guardian) {
      const beforeUiAction: Record<TestCaseId, string> = {
        'sync-delay':
          'Silently displays incomplete balance & misleading "$0.00 spent" AI Insight -> user distrust / support ticket.',
        duplicate:
          'Silently double-counts Zalando $19.23 (E00078 & E00080), inflating monthly spend to $91.55.',
        categories:
          'Imports wrong bank categories (Uber Eats->Transport, Bolt->Dining, IKEA->Bills), skewing budget bars.',
        'edge-case':
          'No confidence calibration — naive duplicate rule risks false-positive alert fatigue or auto-deletion.',
      }
      return [
        {
          stage: 'raw_input',
          label: '1. Raw Event Input (JSON)',
          status: 'ok',
          summary: `Ingested event(s): ${def.eventIds.join(', ')}`,
          detail: `User ${def.userIds.join(' / ')} bank webhook payload received.`,
        },
        {
          stage: 'rules_gate',
          label: '2. Rules / Confidence Gate',
          status: 'error',
          summary: 'Bypassed (Current Pocket)',
          detail: 'No pre-validation or sync health check executed.',
        },
        {
          stage: 'model_trigger',
          label: '3. AI Model Trigger',
          status: 'warning',
          summary: 'Unprotected Downstream Insights',
          detail: 'Downstream AI Insights runs directly on dirty bank feed.',
        },
        {
          stage: 'ui_action',
          label: '4. UI Action',
          status: 'error',
          summary: 'Degraded User Trust',
          detail: beforeUiAction[def.id],
        },
      ]
    }

    if (def.id === 'sync-delay') {
      const sh = syncHealth.value
      return [
        {
          stage: 'raw_input',
          label: '1. Raw Event Input (JSON)',
          status: 'ok',
          summary: `User U0006 / U0018 · Event E00078`,
          detail: state.syncReconnected
            ? 'Bank OAuth token refreshed; delayed transaction imported cleanly.'
            : `sync_failed=true, event_date=2026-08-25 -> imported_date=2026-09-04 (${sh.importLagHours}h lag).`,
        },
        {
          stage: 'rules_gate',
          label: '2. Rules / Confidence Gate',
          status: sh.status === 'DEGRADED' ? 'error' : 'ok',
          summary: `Sync Health Guard -> ${sh.status}`,
          detail: sh.reason,
        },
        {
          stage: 'model_trigger',
          label: '3. AI Model Trigger',
          status: 'ok',
          summary: '0 LLM Tokens ($0.0000)',
          detail: 'Short-circuited deterministically before invoking any LLM.',
        },
        {
          stage: 'ui_action',
          label: '4. UI Action',
          status: sh.status === 'DEGRADED' ? 'warning' : 'ok',
          summary:
            sh.status === 'DEGRADED'
              ? 'AI Insights Paused + Warning Banner'
              : 'Bank Reconnected · Insights Unlocked',
          detail:
            sh.status === 'DEGRADED'
              ? 'Blocks misleading $0.00 advice and presents "Reconnect Bank / Refresh" CTA.'
              : 'All 3 transactions synced; accurate AI spend summary enabled.',
        },
      ]
    }

    if (def.id === 'duplicate') {
      let uiSummary = 'Inline Verification Card (No Auto-Delete)'
      let uiDetail =
        'Shows "Possible duplicate detected (96% match)" with Merge Duplicate & Keep Both actions.'
      if (state.duplicateDecision === 'merged') {
        uiSummary = 'Duplicate Merged (-$19.23) + 1-Click Undo'
        uiDetail = `E00080 merged non-destructively. Monthly spend updated to ${formatUsd(monthlySpendUsd.value)}.`
      } else if (state.duplicateDecision === 'kept') {
        uiSummary = 'Keep Both Confirmed (No Balance Change)'
        uiDetail = `Card dismissed. Both charges preserved (${formatUsd(monthlySpendUsd.value)}).`
      }
      return [
        {
          stage: 'raw_input',
          label: '1. Raw Event Input (JSON)',
          status: 'ok',
          summary: 'User U0006 · E00078 & E00080',
          detail: 'Two identical Zalando $19.23 Shopping charges on 2026-08-25.',
        },
        {
          stage: 'rules_gate',
          label: '2. Rules / Confidence Gate',
          status: 'ai',
          summary: `Confidence Gate -> ${confidenceGate.value} (P = 0.96)`,
          detail: 'Sync OK -> rule pre-filter matched -> P = 0.96 >= 0.90 threshold.',
        },
        {
          stage: 'model_trigger',
          label: '3. AI Model Trigger',
          status: 'ai',
          summary: `LLM Lite (${def.llmInputTokens + def.llmOutputTokens} tokens · ${formatCostUsd(calculateLiteCostUsd(def.llmInputTokens, def.llmOutputTokens))})`,
          detail: `Smart Deduplicator invoked with ${def.llmInputTokens} input / ${def.llmOutputTokens} output tokens.`,
        },
        {
          stage: 'ui_action',
          label: '4. UI Action',
          status: state.duplicateDecision === 'pending' ? 'warning' : 'ok',
          summary: uiSummary,
          detail: uiDetail,
        },
      ]
    }

    if (def.id === 'categories') {
      const overrideCount = activeTransactions.value.filter(
        (tx) => Boolean(tx.categoryOverride),
      ).length
      return [
        {
          stage: 'raw_input',
          label: '1. Raw Event Input (JSON)',
          status: 'ok',
          summary: 'User U0056 · E00732, E00733, E00734',
          detail:
            'Bank MCC mismatch on Uber Eats (Transport), Bolt (Dining), IKEA (Bills).',
        },
        {
          stage: 'rules_gate',
          label: '2. Rules / Confidence Gate',
          status: 'ai',
          summary: 'Sync OK -> Merchant/Category Mismatch Detected',
          detail: '3 merchant profiles contradict raw bank category labels.',
        },
        {
          stage: 'model_trigger',
          label: '3. AI Model Trigger',
          status: 'ai',
          summary: `LLM Lite (${def.llmInputTokens + def.llmOutputTokens} tokens · ${formatCostUsd(calculateLiteCostUsd(def.llmInputTokens, def.llmOutputTokens))})`,
          detail:
            'Context Categorizer resolves Uber Eats->Dining, Bolt->Transport, IKEA->Shopping.',
        },
        {
          stage: 'ui_action',
          label: '4. UI Action',
          status: 'ok',
          summary:
            overrideCount > 0
              ? `Auto-Fixed + ${overrideCount} Manual Override(s)`
              : 'Categories Auto-Updated + Budgets Recalculated',
          detail:
            'Subtle "AI updated" badge shown with 1-click override dropdown per transaction.',
        },
      ]
    }

    // edge-case
    return [
      {
        stage: 'raw_input',
        label: '1. Raw Event Input (JSON)',
        status: 'ok',
        summary: '2x Starbucks $4.50 (09:15 & 14:20)',
        detail: 'Same merchant & amount, 5h 05m apart on 2026-09-02.',
      },
      {
        stage: 'rules_gate',
        label: '2. Rules / Confidence Gate',
        status: 'warning',
        summary: `Confidence Gate -> ${confidenceGate.value} (P = 0.78)`,
        detail: '0.70 <= P < 0.90 suppresses intrusive popup to avoid alert fatigue.',
      },
      {
        stage: 'model_trigger',
        label: '3. AI Model Trigger',
        status: 'ai',
        summary: `LLM Lite (${def.llmInputTokens + def.llmOutputTokens} tokens · ${formatCostUsd(calculateLiteCostUsd(def.llmInputTokens, def.llmOutputTokens))})`,
        detail: 'Time-window context lowered duplicate probability to 0.78.',
      },
      {
        stage: 'ui_action',
        label: '4. UI Action',
        status: 'ok',
        summary: state.edgeConfirmedLegitimate
          ? 'negative_feedback_logged · Balance $9.00'
          : 'Quiet Badge "2 similar charges" (No Popup)',
        detail: state.edgeConfirmedLegitimate
          ? 'User confirmed both coffees legitimate; model feedback signal recorded.'
          : 'Non-blocking pill badge lets user verify on demand while keeping balance at $9.00.',
      },
    ]
  })

  // --- Interactive Actions ---

  function selectCase(caseId: TestCaseId) {
    activeCaseId.value = caseId
    if (caseId !== 'duplicate') {
      dismissToast()
    }
  }

  function setMode(nextMode: ComparisonMode) {
    mode.value = nextMode
    announce(
      nextMode === 'guardian'
        ? 'Switched to With AI Data Guardian view'
        : 'Switched to Current Pocket before AI Guardian view',
    )
  }

  function toggleMode() {
    setMode(mode.value === 'guardian' ? 'before' : 'guardian')
  }

  function reconnectBank() {
    if (state.syncReconnected || state.syncReconnecting) {
      return
    }
    state.syncReconnecting = true
    reconnectTimer = setTimeout(() => {
      state.syncReconnecting = false
      state.syncReconnected = true
      pushLog(
        'sync-delay',
        'bank_reconnected',
        'Reconnected bank feed for U0006; imported delayed Zalando ($19.23) and unlocked AI Insights.',
      )
      announce('Bank reconnected. AI Insights are now active.')
    }, 550)
  }

  function mergeDuplicate() {
    if (state.duplicateDecision === 'merged') {
      return
    }
    const result = mergeDuplicateTransaction(
      state.transactionsByCase.duplicate,
      'E00080',
    )
    state.transactionsByCase.duplicate = result.transactions
    state.duplicateDecision = 'merged'

    pushLog(
      'duplicate',
      'duplicate_merged',
      `Merged E00080 (Zalando -${formatUsd(result.mergedAmountUsd)}). Monthly total: ${formatUsd(result.newMonthlySpendUsd)}.`,
      { canUndo: true, undoTargetId: 'E00080' },
    )
    startToast(
      `Duplicate merged (-${formatUsd(result.mergedAmountUsd)})`,
      'E00080',
    )
    announce(
      `Duplicate merged, monthly total reduced by ${formatUsd(result.mergedAmountUsd)} to ${formatUsd(result.newMonthlySpendUsd)}. Undo available.`,
    )
  }

  function undoMerge() {
    const result = undoDuplicateMerge(
      state.transactionsByCase.duplicate,
      'E00080',
    )
    if (result.restoredAmountUsd <= 0) {
      return
    }
    state.transactionsByCase.duplicate = result.transactions
    state.duplicateDecision = 'pending'
    dismissToast()

    for (const entry of state.actionLog) {
      if (entry.caseId === 'duplicate' && entry.canUndo && !entry.undone) {
        entry.undone = true
      }
    }

    pushLog(
      'duplicate',
      'undo_executed',
      `Restored E00080 (Zalando +${formatUsd(result.restoredAmountUsd)}). Monthly total restored to ${formatUsd(result.newMonthlySpendUsd)}.`,
    )
    announce(
      `Merge undone. Monthly total restored to ${formatUsd(result.newMonthlySpendUsd)}.`,
    )
  }

  function keepBothDuplicates() {
    state.duplicateDecision = 'kept'
    dismissToast()
    pushLog(
      'duplicate',
      'keep_both_confirmed',
      `User kept both Zalando charges (E00078 & E00080). Balance unchanged at ${formatUsd(monthlySpendUsd.value)}.`,
    )
    announce('Kept both transactions without changing balance.')
  }

  function overrideCategory(txId: string, nextCategory: TransactionCategory) {
    const list = state.transactionsByCase.categories
    const target = list.find((tx) => tx.id === txId)
    if (!target) {
      return
    }
    const previous = target.categoryOverride ?? target.aiCategory ?? target.rawCategory
    if (previous === nextCategory) {
      return
    }
    target.categoryOverride = nextCategory
    pushLog(
      'categories',
      'category_override',
      `User overrode ${target.merchant} (${target.id}) from ${previous} to ${nextCategory}. Budgets recalculated.`,
    )
    announce(
      `Updated ${target.merchant} category to ${nextCategory}. Budgets recalculated.`,
    )
  }

  function toggleEdgePopover() {
    state.edgePopoverOpen = !state.edgePopoverOpen
  }

  function confirmEdgeLegitimate() {
    state.edgeConfirmedLegitimate = true
    state.edgePopoverOpen = false
    pushLog(
      'edge-case',
      'negative_feedback_logged',
      `Confirmed 2 Starbucks charges ($4.50 each) as legitimate. Balance kept at ${formatUsd(monthlySpendUsd.value)}.`,
    )
    announce(
      'Confirmed both Starbucks charges as legitimate. Negative feedback logged.',
    )
  }

  function resetDemo() {
    clearToastTimer()
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    state.transactionsByCase = {
      'sync-delay': cloneTransactions(TEST_CASES['sync-delay'].transactions),
      duplicate: cloneTransactions(TEST_CASES.duplicate.transactions),
      categories: cloneTransactions(TEST_CASES.categories.transactions),
      'edge-case': cloneTransactions(TEST_CASES['edge-case'].transactions),
    }
    state.syncReconnected = false
    state.syncReconnecting = false
    state.duplicateDecision = 'pending'
    state.edgePopoverOpen = false
    state.edgeConfirmedLegitimate = false
    state.actionLog = []
    dismissToast()
    announce('Demo reset to initial state across all 4 test cases.')
  }

  return {
    activeCaseId,
    activeCase,
    mode,
    isGuardianActive,
    state,
    activeTransactions,
    syncHealth,
    confidenceGate,
    monthlySpendUsd,
    categoryBudgets,
    activeCaseLog,
    hasPendingUndoInLog,
    rawEventPreview,
    engineeringMetrics,
    pipelineTrace,
    liveAnnouncement,
    selectCase,
    setMode,
    toggleMode,
    reconnectBank,
    mergeDuplicate,
    undoMerge,
    keepBothDuplicates,
    overrideCategory,
    toggleEdgePopover,
    confirmEdgeLegitimate,
    dismissToast,
    pauseToastTimer,
    resumeToastTimer,
    resetDemo,
  }
}
