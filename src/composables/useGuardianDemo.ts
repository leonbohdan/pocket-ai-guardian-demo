import { computed, getCurrentInstance, onUnmounted, reactive, ref } from 'vue'
import { FEATURE_VARIANTS, TEST_CASES } from '../data/testCases'
import type {
  ActionLogEntry,
  CategoryBudgetSummary,
  ComparisonMode,
  ConfidenceGateDecision,
  EngineeringMetrics,
  FeatureVariantId,
  PipelineTraceStep,
  SyncHealthResult,
  TestCaseId,
  TransactionCategory,
  TransactionItem,
} from '../types/guardian'
import {
  AI_BUDGET_CAP_PERCENT,
  CURRENT_INSIGHTS_MONTHLY_COST_USD,
  LITE_INPUT_RATE_PER_MILLION,
  LITE_OUTPUT_RATE_PER_MILLION,
  NET_REVENUE_PER_PAID_USER_USD,
  PRO_INPUT_RATE_PER_MILLION,
  PRO_OUTPUT_RATE_PER_MILLION,
  calculateBudgetSharePercent,
  calculateCategoryBudgets,
  calculateLiteCostUsd,
  calculateMonthlySpend,
  calculateProCostUsd,
  evaluateBudgetCap,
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

function createInitialTransactionsByCase(): Record<TestCaseId, TransactionItem[]> {
  return {
    'sync-delay': cloneTransactions(TEST_CASES['sync-delay'].transactions),
    duplicate: cloneTransactions(TEST_CASES.duplicate.transactions),
    categories: cloneTransactions(TEST_CASES.categories.transactions),
    'edge-case': cloneTransactions(TEST_CASES['edge-case'].transactions),
    'comp-guardian': cloneTransactions(TEST_CASES['comp-guardian'].transactions),
    'comp-coach-lite': cloneTransactions(TEST_CASES['comp-coach-lite'].transactions),
    'comp-coach-pro': cloneTransactions(TEST_CASES['comp-coach-pro'].transactions),
  }
}

export function useGuardianDemo() {
  const activeVariantId = ref<FeatureVariantId>('guardian')
  const activeCaseId = ref<TestCaseId>('sync-delay')
  const mode = ref<ComparisonMode>('guardian')
  const liveAnnouncement = ref('')

  const state = reactive({
    transactionsByCase: createInitialTransactionsByCase(),
    syncReconnected: false,
    syncReconnecting: false,
    duplicateDecision: 'pending' as 'pending' | 'merged' | 'kept',
    compGuardianDupDecision: 'pending' as 'pending' | 'merged' | 'kept',
    compGuardianCatUndone: false,
    edgePopoverOpen: false,
    edgeConfirmedLegitimate: false,
    coachLiteThumbsDown: false,
    coachProThumbsDown: false,
    actionLog: [] as ActionLogEntry[],
    toast: {
      visible: false,
      message: '',
      targetCaseId: null as TestCaseId | null,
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
    state.toast.targetCaseId = null
  }

  function startToast(message: string, caseId: TestCaseId, targetId: string) {
    clearToastTimer()
    state.toast.visible = true
    state.toast.message = message
    state.toast.targetCaseId = caseId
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

  const activeVariant = computed(() => FEATURE_VARIANTS[activeVariantId.value])
  const activeCase = computed(() => TEST_CASES[activeCaseId.value])

  const isGuardianActive = computed(
    () => activeVariantId.value === 'guardian' && mode.value === 'guardian',
  )

  const activeTransactions = computed(() => {
    const txs = state.transactionsByCase[activeCaseId.value]
    // In "Current Pocket (Before)" mode, Guardian merges/overrides are not applied
    if (activeVariantId.value === 'guardian' && mode.value === 'before') {
      return txs.map((tx) => ({ ...tx, merged: false }))
    }
    return txs
  })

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
        (entry.caseId === 'duplicate' || entry.caseId === 'comp-guardian') &&
        entry.canUndo &&
        !entry.undone,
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
    if (activeCaseId.value === 'comp-coach-lite' && state.coachLiteThumbsDown) {
      return {
        ...base,
        user_feedback_signal: 'thumbs_down',
        retention_risk: 'HIGH_DISTRUST_CHURN',
      }
    }
    if (activeCaseId.value === 'comp-coach-pro' && state.coachProThumbsDown) {
      return {
        ...base,
        user_feedback_signal: 'thumbs_down',
        retention_risk: 'HIGH_DUPLICATE_HALLUCINATION',
      }
    }
    return base
  })

  const engineeringMetrics = computed<EngineeringMetrics>(() => {
    const def = activeCase.value
    const variant = activeVariant.value

    // Control Scenario 1: Daily AI Coach — Lite
    if (def.variantId === 'coach-lite') {
      const callCost = calculateLiteCostUsd(
        def.llmInputTokens,
        def.llmOutputTokens,
      )
      return {
        modelLabel: `Daily AI Coach — Lite ($${LITE_INPUT_RATE_PER_MILLION.toFixed(2)}/1M in · $${LITE_OUTPUT_RATE_PER_MILLION.toFixed(2)}/1M out)`,
        inputTokens: def.llmInputTokens,
        outputTokens: def.llmOutputTokens,
        totalTokens: def.llmInputTokens + def.llmOutputTokens,
        costUsd: callCost,
        monthlyCostPerUserUsd: variant.totalAiCostPerUserMo,
        budgetSharePercent: variant.budgetSharePercent,
        budgetStatus: variant.budgetStatus,
        confidenceScore: null,
        confidenceLabel: 'No Pre-Validation (27% err)',
        gateDecision: 'BYPASSED (NO SYNC GUARD)',
        guardrails: {
          undoRateLabel: 'No Guardrails / No Undo',
          undoRateOk: false,
          precisionLabel: '27% Error on Incomplete Data',
          precisionOk: false,
          humanInTheLoop: false,
        },
      }
    }

    // Control Scenario 2: Daily AI Coach — Pro
    if (def.variantId === 'coach-pro') {
      const callCost = calculateProCostUsd(
        def.llmInputTokens,
        def.llmOutputTokens,
      )
      return {
        modelLabel: `Daily AI Coach — Pro ($${PRO_INPUT_RATE_PER_MILLION.toFixed(2)}/1M in · $${PRO_OUTPUT_RATE_PER_MILLION.toFixed(2)}/1M out)`,
        inputTokens: def.llmInputTokens,
        outputTokens: def.llmOutputTokens,
        totalTokens: def.llmInputTokens + def.llmOutputTokens,
        costUsd: callCost,
        monthlyCostPerUserUsd: variant.totalAiCostPerUserMo,
        budgetSharePercent: variant.budgetSharePercent,
        budgetStatus: variant.budgetStatus,
        confidenceScore: null,
        confidenceLabel: 'No Dedup Layer (25% err)',
        gateDecision: `BUDGET CAP EXCEEDED (${variant.budgetSharePercent.toFixed(2)}%)`,
        guardrails: {
          undoRateLabel: `Exceeds ${AI_BUDGET_CAP_PERCENT}% AI Budget Cap`,
          undoRateOk: false,
          precisionLabel: '25% Error on Dirty Data',
          precisionOk: false,
          humanInTheLoop: false,
        },
      }
    }

    // Variant: AI Data Guardian (Before vs With toggle)
    if (!isGuardianActive.value) {
      return {
        modelLabel: 'Disabled (Current Pocket)',
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        costUsd: 0,
        monthlyCostPerUserUsd: CURRENT_INSIGHTS_MONTHLY_COST_USD,
        budgetSharePercent: calculateBudgetSharePercent(
          CURRENT_INSIGHTS_MONTHLY_COST_USD,
        ),
        budgetStatus: evaluateBudgetCap(CURRENT_INSIGHTS_MONTHLY_COST_USD),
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
        monthlyCostPerUserUsd: variant.totalAiCostPerUserMo,
        budgetSharePercent: variant.budgetSharePercent,
        budgetStatus: variant.budgetStatus,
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
    } else if (def.id === 'comp-guardian') {
      gateDecision = 'SYNC_BLOCK + SAFE_DUP (P=0.78) + CAT (P=0.94)'
    }

    return {
      modelLabel: `LLM Lite ($${LITE_INPUT_RATE_PER_MILLION.toFixed(2)}/1M in · $${LITE_OUTPUT_RATE_PER_MILLION.toFixed(2)}/1M out)`,
      inputTokens,
      outputTokens,
      totalTokens,
      costUsd,
      monthlyCostPerUserUsd: variant.totalAiCostPerUserMo,
      budgetSharePercent: variant.budgetSharePercent,
      budgetStatus: variant.budgetStatus,
      confidenceScore: confidence,
      confidenceLabel:
        def.id === 'comp-guardian'
          ? 'Dup 0.78 · Cat 0.94'
          : confidence !== null
            ? `${confidence.toFixed(2)} (${Math.round(confidence * 100)}%)`
            : 'N/A',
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

    // New Comparison Case B: Daily AI Coach — Lite
    if (def.id === 'comp-coach-lite') {
      const liteSpec = FEATURE_VARIANTS['coach-lite']
      const callCost = calculateLiteCostUsd(
        def.llmInputTokens,
        def.llmOutputTokens,
      )
      return [
        {
          stage: 'raw_input',
          label: '1. Input — Bank of America (4d sync_failed)',
          status: 'warning',
          summary: `${def.llmInputTokens.toLocaleString('en-US')} input tokens (30-day history)`,
          detail:
            'Bank of America sync_failed for 4 days; 0 grocery/utility transactions imported ($118 spent un-synced).',
        },
        {
          stage: 'rules_gate',
          label: '2. Pre-Validation Check',
          status: 'error',
          summary: 'SKIPPED — No Sync Health Guard',
          detail:
            'Scheduled daily cron does not check sync_failed or missing days before calling the LLM.',
        },
        {
          stage: 'model_trigger',
          label: '3. Daily AI Coach (Lite) Inference',
          status: 'warning',
          summary: `${(def.llmInputTokens + def.llmOutputTokens).toLocaleString('en-US')} tokens · ${formatCostUsd(callCost)}/call (${formatCostUsd(liteSpec.featureCostPerUserMo)}/user/mo)`,
          detail:
            'Model reads $0.00 in Groceries this week and hallucinates praise (27% factual error rate on incomplete data).',
        },
        {
          stage: 'ui_action',
          label: '4. Output — Misleading Praise Card',
          status: 'error',
          summary: state.coachLiteThumbsDown
            ? 'User clicked 👎 (thumbs_down) -> Distrust & Churn'
            : 'Generates "$0.00 Groceries — 100% under budget!"',
          detail:
            'User knows they spent $118 -> loses trust in Pocket accuracy and cancels renewal.',
        },
      ]
    }

    // New Comparison Case C: Daily AI Coach — Pro
    if (def.id === 'comp-coach-pro') {
      const proSpec = FEATURE_VARIANTS['coach-pro']
      const liteSpec = FEATURE_VARIANTS['coach-lite']
      const callCost = calculateProCostUsd(
        def.llmInputTokens,
        def.llmOutputTokens,
      )
      const costMultiple = (
        proSpec.featureCostPerUserMo / liteSpec.featureCostPerUserMo
      ).toFixed(1)
      return [
        {
          stage: 'raw_input',
          label: '1. Input — Duplicate Equinox Gym ($145 x 2)',
          status: 'warning',
          summary: `${def.llmInputTokens.toLocaleString('en-US')} input tokens (30-day history)`,
          detail:
            'Bank sync glitch imported Equinox Gym $145.00 twice on 2026-09-01 (same related_id eqx-2026-09-01).',
        },
        {
          stage: 'rules_gate',
          label: '2. Pre-Validation / Deduplication Layer',
          status: 'error',
          summary: 'SKIPPED — No Deduplicator',
          detail:
            'Pro model receives raw duplicated $290.00 Fitness total with zero duplicate filtering.',
        },
        {
          stage: 'model_trigger',
          label: '3. Daily AI Coach (Pro) Inference',
          status: 'error',
          summary: `${formatCostUsd(callCost)}/call = ${formatCostUsd(proSpec.featureCostPerUserMo)}/user/mo (${proSpec.budgetSharePercent.toFixed(2)}% Budget Cap!)`,
          detail: `Eloquent Pro response costs ~${costMultiple}x Lite, violates ${AI_BUDGET_CAP_PERCENT}% AI budget cap (${formatCostUsd(proSpec.totalAiCostPerUserMo)} total / $${NET_REVENUE_PER_PAID_USER_USD.toFixed(4)} net rev), and still has 25% dirty-data error.`,
        },
        {
          stage: 'ui_action',
          label: '4. Output — Garbage In, Garbage Out Advice',
          status: 'error',
          summary: state.coachProThumbsDown
            ? 'User clicked 👎 — Rejected bogus "$1,740/yr" advice'
            : 'Advises downgrading a non-existent 2nd gym membership',
          detail:
            'Confident wrong math ("+100% to $290.00") breaks trust while blowing unit economics.',
        },
      ]
    }

    // Before vs With AI Data Guardian toggle for Guardian cases
    if (!isGuardianActive.value) {
      const beforeUiAction: Record<string, string> = {
        'sync-delay':
          'Silently displays incomplete balance & misleading "$0.00 spent" AI Insight -> user distrust / support ticket.',
        duplicate:
          'Silently double-counts Zalando $19.23 (E00078 & E00080), inflating monthly spend to $91.55.',
        categories:
          'Imports wrong bank categories (Uber Eats->Transport, Bolt->Dining, IKEA->Bills), skewing budget bars.',
        'edge-case':
          'No confidence calibration — naive duplicate rule risks false-positive alert fatigue or auto-deletion.',
        'comp-guardian':
          'Shows stale Chase sync with broken $0 weekly insight, unflagged Starbucks pair, and Uncategorized AMZN Mktp.',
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
          detail: beforeUiAction[def.id] ?? 'Unvalidated bank feed rendered.',
        },
      ]
    }

    // New Comparison Case A: AI Data Guardian Combined
    if (def.id === 'comp-guardian') {
      const callCost = calculateLiteCostUsd(
        def.llmInputTokens,
        def.llmOutputTokens,
      )
      let dupOutcome = 'Human-in-the-loop Card (No Auto-Delete)'
      if (state.compGuardianDupDecision === 'merged') {
        dupOutcome = `Merged duplicate (-$5.40) · Balance ${formatUsd(monthlySpendUsd.value)}`
      } else if (state.compGuardianDupDecision === 'kept') {
        dupOutcome = `Kept both Starbucks charges · Balance ${formatUsd(monthlySpendUsd.value)}`
      }

      return [
        {
          stage: 'raw_input',
          label: '1. Sync Health Guard (38h Chase Delay)',
          status: 'warning',
          summary: 'sync_failed > 24h -> Weekly $0 Insight Blocked',
          detail:
            'Deterministically detects 38h sync lag on Chase and pauses automated $0/low-spend AI Insight generation.',
        },
        {
          stage: 'rules_gate',
          label: '2. Safe Duplicate Check (Starbucks $5.40 x 2)',
          status: 'ai',
          summary: 'P = 0.78 (< 0.90 auto-merge threshold)',
          detail:
            '7 min apart (10:12 AM & 10:19 AM) -> Does NOT auto-delete; surfaces Merge / Keep Both card with 1-click Undo.',
        },
        {
          stage: 'model_trigger',
          label: '3. Merchant Classifier (LLM Lite)',
          status: 'ai',
          summary: `AMZN Mktp US*2K9 -> Shopping (P = 0.94 · ~${formatCostUsd(callCost)})`,
          detail: `Single lightweight validation pass (${def.llmInputTokens} in / ${def.llmOutputTokens} out tokens = ${formatCostUsd(callCost)}).`,
        },
        {
          stage: 'ui_action',
          label: '4. Output — Safe Banner + HITL Card + Quick Chip',
          status: 'ok',
          summary: dupOutcome,
          detail: state.compGuardianCatUndone
            ? 'AMZN Mktp category reverted to Uncategorized via 1-click Undo chip.'
            : 'Yellow delay banner + Starbucks HITL verification card + AMZN Mktp Shopping [Undo] chip.',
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

  function selectVariant(variantId: FeatureVariantId) {
    activeVariantId.value = variantId
    const spec = FEATURE_VARIANTS[variantId]
    if (variantId === 'guardian') {
      mode.value = 'guardian'
      if (TEST_CASES[activeCaseId.value].variantId !== 'guardian') {
        activeCaseId.value = spec.defaultCaseId
      }
    } else {
      activeCaseId.value = spec.defaultCaseId
      dismissToast()
    }
    announce(`Switched comparison variant to ${spec.name}`)
  }

  function selectCase(caseId: TestCaseId) {
    activeCaseId.value = caseId
    activeVariantId.value = TEST_CASES[caseId].variantId
    if (caseId !== 'duplicate' && caseId !== 'comp-guardian') {
      dismissToast()
    }
  }

  function setMode(nextMode: ComparisonMode) {
    mode.value = nextMode
    if (nextMode === 'before') {
      dismissToast()
    }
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
    if (activeCaseId.value === 'comp-guardian') {
      mergeCompGuardianDuplicate()
      return
    }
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
      'duplicate',
      'E00080',
    )
    announce(
      `Duplicate merged, monthly total reduced by ${formatUsd(result.mergedAmountUsd)} to ${formatUsd(result.newMonthlySpendUsd)}. Undo available.`,
    )
  }

  function mergeCompGuardianDuplicate() {
    if (state.compGuardianDupDecision === 'merged') {
      return
    }
    const result = mergeDuplicateTransaction(
      state.transactionsByCase['comp-guardian'],
      'E01002',
    )
    state.transactionsByCase['comp-guardian'] = result.transactions
    state.compGuardianDupDecision = 'merged'

    pushLog(
      'comp-guardian',
      'duplicate_merged',
      `Merged E01002 (Starbucks -${formatUsd(result.mergedAmountUsd)}). Total spend: ${formatUsd(result.newMonthlySpendUsd)}.`,
      { canUndo: true, undoTargetId: 'E01002' },
    )
    startToast(
      `Duplicate merged (-${formatUsd(result.mergedAmountUsd)})`,
      'comp-guardian',
      'E01002',
    )
    announce(
      `Merged Starbucks duplicate (-$5.40). Total spend updated to ${formatUsd(result.newMonthlySpendUsd)}.`,
    )
  }

  function undoMerge(explicitCaseId?: TestCaseId) {
    const targetCase =
      explicitCaseId ??
      state.toast.targetCaseId ??
      (activeCaseId.value === 'comp-guardian' ? 'comp-guardian' : 'duplicate')

    if (targetCase === 'comp-guardian') {
      const result = undoDuplicateMerge(
        state.transactionsByCase['comp-guardian'],
        'E01002',
      )
      if (result.restoredAmountUsd <= 0) {
        return
      }
      state.transactionsByCase['comp-guardian'] = result.transactions
      state.compGuardianDupDecision = 'pending'
      dismissToast()

      for (const entry of state.actionLog) {
        if (entry.caseId === 'comp-guardian' && entry.canUndo && !entry.undone) {
          entry.undone = true
        }
      }
      pushLog(
        'comp-guardian',
        'undo_executed',
        `Restored E01002 (Starbucks +${formatUsd(result.restoredAmountUsd)}). Total restored to ${formatUsd(result.newMonthlySpendUsd)}.`,
      )
      announce(
        `Merge undone. Total restored to ${formatUsd(result.newMonthlySpendUsd)}.`,
      )
      return
    }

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
    if (activeCaseId.value === 'comp-guardian') {
      state.compGuardianDupDecision = 'kept'
      dismissToast()
      pushLog(
        'comp-guardian',
        'keep_both_confirmed',
        `User kept both Starbucks $5.40 charges (10:12 & 10:19 AM). Balance unchanged at ${formatUsd(monthlySpendUsd.value)}.`,
      )
      announce('Kept both Starbucks charges without changing balance.')
      return
    }

    state.duplicateDecision = 'kept'
    dismissToast()
    pushLog(
      'duplicate',
      'keep_both_confirmed',
      `User kept both Zalando charges (E00078 & E00080). Balance unchanged at ${formatUsd(monthlySpendUsd.value)}.`,
    )
    announce('Kept both transactions without changing balance.')
  }

  function toggleCompGuardianAmazonUndo() {
    const tx = state.transactionsByCase['comp-guardian'].find(
      (t) => t.id === 'E01003',
    )
    if (!tx) {
      return
    }
    if (!state.compGuardianCatUndone) {
      state.compGuardianCatUndone = true
      tx.categoryOverride = 'Uncategorized'
      pushLog(
        'comp-guardian',
        'category_undo_clicked',
        'Reverted AMZN Mktp US*2K9 (E01003) from Shopping back to Uncategorized.',
      )
      announce('Reverted AMZN Mktp category to Uncategorized.')
    } else {
      state.compGuardianCatUndone = false
      tx.categoryOverride = undefined
      pushLog(
        'comp-guardian',
        'category_reapplied',
        'Re-applied AI category Shopping to AMZN Mktp US*2K9 (E01003).',
      )
      announce('Re-applied Shopping category to AMZN Mktp.')
    }
  }

  function overrideCategory(txId: string, nextCategory: TransactionCategory) {
    const list = state.transactionsByCase.categories
    const target = list.find((tx) => tx.id === txId)
    if (!target) {
      return
    }
    const previous =
      target.categoryOverride ?? target.aiCategory ?? target.rawCategory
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

  function sendCoachThumbsDown(variant: 'coach-lite' | 'coach-pro') {
    if (variant === 'coach-lite') {
      state.coachLiteThumbsDown = true
      pushLog(
        'comp-coach-lite',
        'thumbs_down',
        'User clicked 👎 on hallucinated "$0.00 Groceries" praise (actual spend $118 un-synced) -> Distrust & Churn.',
      )
      announce('Logged thumbs down feedback on Daily AI Coach Lite insight.')
    } else {
      state.coachProThumbsDown = true
      pushLog(
        'comp-coach-pro',
        'thumbs_down',
        'User clicked 👎 on duplicate-driven "$290 Equinox" advice -> Garbage In, Garbage Out distrust.',
      )
      announce('Logged thumbs down feedback on Daily AI Coach Pro insight.')
    }
  }

  function resetDemo() {
    clearToastTimer()
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    state.transactionsByCase = createInitialTransactionsByCase()
    state.syncReconnected = false
    state.syncReconnecting = false
    state.duplicateDecision = 'pending'
    state.compGuardianDupDecision = 'pending'
    state.compGuardianCatUndone = false
    state.edgePopoverOpen = false
    state.edgeConfirmedLegitimate = false
    state.coachLiteThumbsDown = false
    state.coachProThumbsDown = false
    state.actionLog = []
    dismissToast()
    announce('Demo reset to initial state across all test cases.')
  }

  return {
    activeVariantId,
    activeVariant,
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
    selectVariant,
    selectCase,
    setMode,
    toggleMode,
    reconnectBank,
    mergeDuplicate,
    undoMerge,
    keepBothDuplicates,
    toggleCompGuardianAmazonUndo,
    overrideCategory,
    toggleEdgePopover,
    confirmEdgeLegitimate,
    sendCoachThumbsDown,
    dismissToast,
    pauseToastTimer,
    resumeToastTimer,
    resetDemo,
  }
}
