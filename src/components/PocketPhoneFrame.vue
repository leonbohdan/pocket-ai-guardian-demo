<script setup lang="ts">
import {
  AlertOctagon,
  AlertTriangle,
  BarChart3,
  Bot,
  CheckCircle2,
  Coffee,
  CreditCard,
  Home,
  Info,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Tag,
  ThumbsDown,
  Undo2,
  Wallet,
  X,
} from 'lucide-vue-next'
import { FEATURE_VARIANTS } from '../data/testCases'
import type {
  CategoryBudgetSummary,
  FeatureVariantId,
  GuardianTestCaseDefinition,
  SyncHealthResult,
  TransactionCategory,
  TransactionItem,
} from '../types/guardian'
import {
  AI_BUDGET_CAP_PERCENT,
  AVAILABLE_CATEGORIES,
  formatCostUsd,
  formatUsd,
  getEffectiveCategory,
} from '../utils/guardianEngine'

const coachProSpec = FEATURE_VARIANTS['coach-pro']

const props = defineProps<{
  activeVariantId: FeatureVariantId
  activeCase: GuardianTestCaseDefinition
  isGuardianActive: boolean
  transactions: TransactionItem[]
  syncHealth: SyncHealthResult
  monthlySpendUsd: number
  categoryBudgets: CategoryBudgetSummary[]
  syncReconnected: boolean
  syncReconnecting: boolean
  duplicateDecision: 'pending' | 'merged' | 'kept'
  compGuardianDupDecision: 'pending' | 'merged' | 'kept'
  compGuardianCatUndone: boolean
  edgePopoverOpen: boolean
  edgeConfirmedLegitimate: boolean
  coachLiteThumbsDown: boolean
  coachProThumbsDown: boolean
  toast: {
    visible: boolean
    message: string
    targetId: string | null
    secondsLeft: number
    paused: boolean
  }
}>()

const emit = defineEmits<{
  (e: 'reconnect-bank'): void
  (e: 'merge-duplicate'): void
  (e: 'keep-both-duplicates'): void
  (e: 'undo-merge'): void
  (e: 'toggle-amazon-undo'): void
  (e: 'override-category', txId: string, nextCategory: TransactionCategory): void
  (e: 'toggle-edge-popover'): void
  (e: 'confirm-edge-legitimate'): void
  (e: 'coach-thumbs-down', variant: 'coach-lite' | 'coach-pro'): void
  (e: 'dismiss-toast'): void
  (e: 'pause-toast'): void
  (e: 'resume-toast'): void
}>()

function categoryColorClass(category: TransactionCategory): string {
  switch (category) {
    case 'Dining':
    case 'Coffee':
      return 'bg-amber-50 text-amber-800 border-amber-200'
    case 'Transport':
      return 'bg-sky-50 text-sky-800 border-sky-200'
    case 'Shopping':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200'
    case 'Bills':
      return 'bg-slate-100 text-slate-700 border-slate-200'
    case 'Groceries':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200'
    case 'Fitness':
      return 'bg-rose-50 text-rose-800 border-rose-200'
    case 'Uncategorized':
      return 'bg-amber-100/80 text-amber-900 border-amber-300'
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200'
  }
}

function budgetBarColor(category: TransactionCategory): string {
  switch (category) {
    case 'Dining':
      return 'bg-amber-500'
    case 'Transport':
      return 'bg-sky-500'
    case 'Shopping':
      return 'bg-indigo-600'
    case 'Bills':
      return 'bg-slate-600'
    default:
      return 'bg-emerald-500'
  }
}

function onCategorySelect(txId: string, event: Event) {
  const select = event.target as HTMLSelectElement
  emit('override-category', txId, select.value as TransactionCategory)
}

function displayedHeaderAmount(): string {
  if (props.activeCase.id === 'sync-delay' && !props.syncReconnected) {
    if (!props.isGuardianActive) {
      return '$0.00'
    }
    return formatUsd(props.monthlySpendUsd)
  }
  if (props.activeCase.id === 'comp-coach-lite') {
    return '$0.00'
  }
  return formatUsd(props.monthlySpendUsd)
}

function displayedHeaderLabel(): string {
  if (props.activeCase.id === 'sync-delay') {
    if (!props.isGuardianActive && !props.syncReconnected) {
      return 'This Week Spend (Stale Sync)'
    }
    return props.syncReconnected
      ? 'Synced Monthly Spend'
      : 'Last Known Spend (Sync Paused)'
  }
  if (props.activeCase.id === 'edge-case') {
    return "Today's Spend · Sep 2"
  }
  if (props.activeCase.id === 'comp-guardian') {
    return 'Recent Chase Activity'
  }
  if (props.activeCase.id === 'comp-coach-lite') {
    return 'This Week Groceries (4d Sync Gap)'
  }
  if (props.activeCase.id === 'comp-coach-pro') {
    return 'September Fitness Spend (Duplicated)'
  }
  return 'August Monthly Spend'
}

function headerShieldBadge() {
  if (props.activeVariantId === 'coach-lite') {
    return {
      text: 'Daily Coach · Lite',
      classes: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    }
  }
  if (props.activeVariantId === 'coach-pro') {
    return {
      text: 'Daily Coach · Pro',
      classes: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
    }
  }
  if (!props.isGuardianActive) {
    return {
      text: 'Guardian Off',
      classes: 'bg-slate-100 text-slate-600',
    }
  }
  if (props.syncHealth.status === 'DEGRADED') {
    return {
      text: 'Sync Guard Alert',
      classes: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    }
  }
  return {
    text: 'Guardian Active',
    classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  }
}
</script>

<template>
  <section aria-label="Pocket mobile app preview" class="flex flex-col items-center">
    <!-- Step 3: Output Flow Pill -->
    <div class="mb-2.5 flex w-full max-w-[390px] items-center justify-between px-1">
      <span
        class="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800 ring-1 ring-indigo-200"
      >
        <span>Step 3: Output</span>
      </span>
      <span class="text-[11px] font-medium text-slate-500">
        Pocket Mobile UI Preview
      </span>
    </div>

    <!-- Mobile Frame (390x844px proportion) -->
    <div
      class="relative flex w-full max-w-[390px] flex-col overflow-hidden rounded-[2.5rem] border-[6px] border-slate-900 bg-slate-50 shadow-2xl lg:h-[790px]"
    >
      <!-- iOS Status Bar & Notch -->
      <div
        class="flex items-center justify-between bg-white px-6 pt-3 pb-2 text-[11px] font-semibold text-slate-900"
      >
        <span>9:41</span>
        <div
          aria-hidden="true"
          class="h-4 w-24 rounded-full bg-slate-900"
        />
        <div class="flex items-center gap-1.5 text-[10px] text-slate-600">
          <span>5G</span>
          <span class="inline-block h-2.5 w-4 rounded-xs border border-slate-800 p-0.5">
            <span class="block h-full w-full bg-slate-800" />
          </span>
        </div>
      </div>

      <!-- Pocket App Header -->
      <div class="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3">
        <div class="flex items-center gap-2.5">
          <div
            class="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white"
          >
            <Wallet class="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p class="text-sm font-bold leading-tight text-slate-900">Pocket</p>
            <p class="text-[11px] text-slate-500">
              User {{ props.activeCase.userIds[0] }}
            </p>
          </div>
        </div>

        <span
          class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
          :class="headerShieldBadge().classes"
        >
          <Bot
            v-if="props.activeVariantId !== 'guardian'"
            class="h-3.5 w-3.5"
            aria-hidden="true"
          />
          <ShieldCheck
            v-else-if="props.isGuardianActive && props.syncHealth.status === 'OK'"
            class="h-3.5 w-3.5"
            aria-hidden="true"
          />
          <ShieldAlert
            v-else-if="props.isGuardianActive && props.syncHealth.status === 'DEGRADED'"
            class="h-3.5 w-3.5"
            aria-hidden="true"
          />
          <span>{{ headerShieldBadge().text }}</span>
        </span>
      </div>

      <!-- Scrollable App Content -->
      <div class="phone-scroll flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
        <!-- Balance / Monthly Spend Card -->
        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="text-xs font-medium text-slate-500">
                {{ displayedHeaderLabel() }}
              </p>
              <p
                class="mt-1 text-3xl font-bold tracking-tight tabular-nums text-slate-900"
              >
                {{ displayedHeaderAmount() }}
              </p>
            </div>

            <span
              v-if="
                props.activeCase.id === 'duplicate' &&
                props.isGuardianActive &&
                props.duplicateDecision === 'merged'
              "
              class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200"
            >
              -$19.23 fixed
            </span>

            <span
              v-else-if="
                props.activeCase.id === 'comp-guardian' &&
                props.isGuardianActive &&
                props.compGuardianDupDecision === 'merged'
              "
              class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200"
            >
              -$5.40 fixed
            </span>

            <span
              v-else-if="
                props.activeCase.id === 'edge-case' &&
                props.isGuardianActive &&
                props.edgeConfirmedLegitimate
              "
              class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200"
            >
              <CheckCircle2 class="h-3 w-3" aria-hidden="true" />
              Verified
            </span>

            <span
              v-else-if="props.activeCase.id === 'comp-coach-pro'"
              class="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200"
            >
              +100% (Duplicated)
            </span>
          </div>

          <div class="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
            <span>{{ props.activeCase.bankName ?? 'Revolut EU · Checking' }}</span>
            <span
              v-if="
                (props.activeCase.id === 'sync-delay' && !props.syncReconnected) ||
                props.activeCase.id === 'comp-coach-lite'
              "
              class="font-medium text-rose-600"
            >
              {{ props.activeCase.lastSyncLabel ?? 'Last sync: 4 days ago' }}
            </span>
            <span
              v-else-if="props.activeCase.id === 'comp-guardian'"
              class="font-medium text-amber-700"
            >
              {{ props.activeCase.lastSyncLabel }}
            </span>
            <span v-else class="font-medium text-emerald-600">
              {{ props.activeCase.lastSyncLabel ?? 'Synced just now' }}
            </span>
          </div>
        </div>

        <!-- ========================================================= -->
        <!-- NEW COMPARISON CASE A: AI Data Guardian Combined          -->
        <!-- ========================================================= -->
        <template v-if="props.activeCase.id === 'comp-guardian'">
          <div
            v-if="!props.isGuardianActive"
            class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5"
          >
            <div class="flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
              <Sparkles class="h-3.5 w-3.5" aria-hidden="true" />
              <span>Weekly AI Insight</span>
            </div>
            <p class="mt-1.5 text-xs leading-relaxed text-slate-800">
              You spent <strong class="font-bold text-slate-950">$0.00</strong> since yesterday — right on track!
            </p>
          </div>

          <div v-else class="space-y-2.5">
            <!-- Yellow Banner -->
            <div
              role="alert"
              class="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950"
            >
              <div class="flex items-start gap-2">
                <AlertTriangle
                  class="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <p class="text-xs font-semibold leading-snug">
                  Bank sync delayed (38h). Weekly AI Insights are paused until data is up to date.
                </p>
              </div>
            </div>

            <!-- Action Card (Human-in-the-loop) -->
            <div
              v-if="props.compGuardianDupDecision === 'pending'"
              class="rounded-2xl border border-indigo-200 bg-indigo-50/80 p-3.5 shadow-2xs"
            >
              <div class="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                <ShieldCheck class="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                <span>Possible duplicate: Starbucks $5.40 (10:12 &amp; 10:19)</span>
              </div>
              <p class="mt-1 text-[11px] text-indigo-900/80">
                Two $5.40 charges 7 min apart. Merge or keep both?
              </p>

              <div class="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  class="flex-1 min-h-8 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-indigo-700 cursor-pointer"
                  @click="emit('merge-duplicate')"
                >
                  Merge Duplicate
                </button>
                <button
                  type="button"
                  class="flex-1 min-h-8 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
                  @click="emit('keep-both-duplicates')"
                >
                  Keep Both
                </button>
              </div>
            </div>

            <div
              v-else-if="props.compGuardianDupDecision === 'merged'"
              class="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5"
            >
              <div class="flex items-center gap-2 text-xs text-emerald-900">
                <CheckCircle2 class="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>Merged Starbucks duplicate (-$5.40)</span>
              </div>
              <button
                type="button"
                class="inline-flex min-h-7 items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                @click="emit('undo-merge')"
              >
                <Undo2 class="h-3 w-3" aria-hidden="true" />
                <span>Undo</span>
              </button>
            </div>

            <div
              v-else
              class="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700"
            >
              <CheckCircle2 class="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>Kept both Starbucks charges ($52.80)</span>
            </div>

            <!-- Quick Chip: Categorized AMZN Mktp as Shopping [Undo] -->
            <div
              class="flex items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-white px-3 py-2 text-[11px] shadow-2xs"
            >
              <div class="flex items-center gap-1.5 text-slate-800">
                <Tag class="h-3.5 w-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
                <span v-if="!props.compGuardianCatUndone">
                  Categorized <strong>AMZN Mktp</strong> as <strong>Shopping</strong>
                </span>
                <span v-else class="text-slate-600">
                  Reverted <strong>AMZN Mktp</strong> to <strong>Uncategorized</strong>
                </span>
              </div>
              <button
                type="button"
                class="inline-flex min-h-6 shrink-0 items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                @click="emit('toggle-amazon-undo')"
              >
                <span>{{ props.compGuardianCatUndone ? 'Re-apply' : 'Undo' }}</span>
              </button>
            </div>
          </div>
        </template>

        <!-- ========================================================= -->
        <!-- NEW COMPARISON CASE B: Daily AI Coach — Lite (27% Err)    -->
        <!-- ========================================================= -->
        <template v-if="props.activeCase.id === 'comp-coach-lite'">
          <!-- Coach Card (Lite) -->
          <div class="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
            <div class="flex items-center gap-1.5 text-xs font-bold text-amber-900">
              <Bot class="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>Daily AI Coach</span>
            </div>
            <p class="mt-2 text-xs leading-relaxed text-slate-800">
              “Amazing discipline! You spent <strong class="font-bold text-slate-950">$0.00</strong> on Groceries this week — 100% under your $150 budget. Keep it up!”
            </p>
            <div class="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
              <span class="text-[11px] text-slate-500">Was this helpful?</span>
              <button
                type="button"
                class="inline-flex min-h-7 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                :class="
                  props.coachLiteThumbsDown
                    ? 'border-rose-300 bg-rose-100 text-rose-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800'
                "
                @click="emit('coach-thumbs-down', 'coach-lite')"
              >
                <ThumbsDown class="h-3.5 w-3.5" aria-hidden="true" />
                <span>{{ props.coachLiteThumbsDown ? 'thumbs_down sent' : '👎 Wrong amount' }}</span>
              </button>
            </div>
          </div>

          <!-- User Impact Callout (Red Annotation) -->
          <div
            role="alert"
            class="rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-[11px] text-rose-900"
          >
            <div class="flex items-start gap-2">
              <AlertOctagon
                class="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <p class="leading-relaxed">
                <strong>Factual Error (27% error rate on incomplete data):</strong> User actually spent <strong>$118</strong> un-synced → 👎 (<code>thumbs_down</code>) → Distrust &amp; Churn.
              </p>
            </div>
          </div>
        </template>

        <!-- ========================================================= -->
        <!-- NEW COMPARISON CASE C: Daily AI Coach — Pro (Cap Breach)  -->
        <!-- ========================================================= -->
        <template v-if="props.activeCase.id === 'comp-coach-pro'">
          <!-- Coach Card (Pro) -->
          <div class="rounded-2xl border border-rose-200 bg-white p-4 shadow-xs">
            <div class="flex items-center gap-1.5 text-xs font-bold text-rose-900">
              <Bot class="h-4 w-4 text-rose-600" aria-hidden="true" />
              <span>Daily AI Coach</span>
            </div>
            <p class="mt-2 text-xs leading-relaxed text-slate-800">
              “Your Fitness spending spiked <strong class="font-bold text-slate-950">+100% to $290.00</strong> this month due to two $145 Equinox charges. Consider downgrading one membership to save $1,740/year.”
            </p>
            <div class="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
              <span class="text-[11px] text-slate-500">Was this helpful?</span>
              <button
                type="button"
                class="inline-flex min-h-7 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                :class="
                  props.coachProThumbsDown
                    ? 'border-rose-300 bg-rose-100 text-rose-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800'
                "
                @click="emit('coach-thumbs-down', 'coach-pro')"
              >
                <ThumbsDown class="h-3.5 w-3.5" aria-hidden="true" />
                <span>{{ props.coachProThumbsDown ? 'thumbs_down sent' : '👎 Duplicate bug' }}</span>
              </button>
            </div>
          </div>

          <!-- System Alert Badges (Red Annotations) -->
          <div class="space-y-2" role="alert">
            <div class="rounded-xl border border-rose-300 bg-rose-50 p-3 text-[11px] text-rose-900">
              <div class="flex items-start gap-2">
                <AlertOctagon class="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <p class="leading-relaxed">
                  <strong>Garbage In, Garbage Out:</strong> Pro model (25% error on dirty data) still gives wrong financial advice.
                </p>
              </div>
            </div>
            <div class="rounded-xl border border-rose-400 bg-rose-100/90 p-3 text-[11px] text-rose-950">
              <div class="flex items-start gap-2">
                <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <p class="leading-relaxed">
                  <strong>Unit Economics Failure:</strong> {{ formatCostUsd(coachProSpec.featureCostPerUserMo) }}/user/mo + ${{ coachProSpec.currentInsightsCostMo.toFixed(2) }} current = {{ formatCostUsd(coachProSpec.totalAiCostPerUserMo) }} (<strong>{{ coachProSpec.budgetSharePercent.toFixed(2) }}% of net revenue — Exceeds {{ AI_BUDGET_CAP_PERCENT }}% AI Budget Cap</strong>).
                </p>
              </div>
            </div>
          </div>
        </template>

        <!-- ========================================================= -->
        <!-- CASE 1: Sync Delay & Incomplete Data (U0006 / U0018)      -->
        <!-- ========================================================= -->
        <template v-if="props.activeCase.id === 'sync-delay'">
          <!-- BEFORE: Misleading $0.00 AI Insight -->
          <div
            v-if="!props.isGuardianActive"
            class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5"
          >
            <div class="flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
              <Sparkles class="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI Spending Insight</span>
            </div>
            <p class="mt-1.5 text-xs leading-relaxed text-slate-800">
              Great news! You spent <strong class="font-bold text-slate-950">$0.00</strong>
              this week — 100% under your Shopping budget. Keep it up!
            </p>
          </div>

          <!-- WITH GUARDIAN: Sync Health Guard Banner + Blocked Insights -->
          <div v-else class="space-y-2.5">
            <div
              v-if="props.syncHealth.status === 'DEGRADED'"
              role="alert"
              class="rounded-2xl border border-rose-200 bg-rose-50 p-3.5"
            >
              <div class="flex items-start gap-2.5">
                <AlertTriangle
                  class="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-bold text-rose-900">
                    Bank sync delayed — insights paused to prevent inaccurate advice
                  </p>
                  <p class="mt-1 text-[11px] leading-relaxed text-rose-800">
                    Recent transactions from Aug 25 – Sep 4 haven't finished syncing yet.
                  </p>
                  <button
                    type="button"
                    :disabled="props.syncReconnecting"
                    class="mt-2.5 inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                    @click="emit('reconnect-bank')"
                  >
                    <RefreshCw
                      class="h-3.5 w-3.5"
                      :class="props.syncReconnecting ? 'animate-spin' : ''"
                      aria-hidden="true"
                    />
                    <span>
                      {{
                        props.syncReconnecting
                          ? 'Reconnecting Bank...'
                          : 'Reconnect Bank / Refresh'
                      }}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div
              v-if="props.syncHealth.blockInsights"
              class="flex items-center gap-2.5 rounded-2xl border border-dashed border-slate-300 bg-slate-100/80 p-3.5 text-slate-600"
            >
              <Lock class="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
              <div>
                <p class="text-xs font-semibold text-slate-700">
                  AI Insights Safely Paused
                </p>
                <p class="text-[11px] text-slate-500">
                  Will resume automatically once your bank feed is up to date.
                </p>
              </div>
            </div>

            <div
              v-else
              class="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5"
            >
              <div class="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                <CheckCircle2 class="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Bank Reconnected · AI Insights Active</span>
              </div>
              <p class="mt-1 text-[11px] leading-relaxed text-emerald-800">
                Delayed transaction <strong>Zalando ($19.23)</strong> synced cleanly. Monthly spend: <strong>{{ formatUsd(props.monthlySpendUsd) }}</strong>.
              </p>
            </div>
          </div>
        </template>

        <!-- ========================================================= -->
        <!-- CASE 2: Duplicate Transaction Detection (E00078 & E00080) -->
        <!-- ========================================================= -->
        <template v-if="props.activeCase.id === 'duplicate' && props.isGuardianActive">
          <!-- Inline Human-in-the-loop Verification Card -->
          <div
            v-if="props.duplicateDecision === 'pending'"
            class="rounded-2xl border border-indigo-200 bg-indigo-50/75 p-3.5 shadow-2xs"
          >
            <div class="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
              <ShieldCheck class="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>Possible duplicate detected (96% match)</span>
            </div>
            <p class="mt-1 text-[11px] leading-relaxed text-indigo-900/80">
              Two identical <strong>Zalando · $19.23</strong> charges on 2026-08-25 (<code>E00078</code> &amp; <code>E00080</code>).
            </p>

            <div class="mt-3 flex items-center gap-2">
              <button
                type="button"
                class="flex-1 min-h-8 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-indigo-700 cursor-pointer"
                @click="emit('merge-duplicate')"
              >
                Merge Duplicate
              </button>
              <button
                type="button"
                class="flex-1 min-h-8 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
                @click="emit('keep-both-duplicates')"
              >
                Keep Both
              </button>
            </div>
          </div>

          <!-- Post-merge persistent Undo strip -->
          <div
            v-else-if="props.duplicateDecision === 'merged'"
            class="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5"
          >
            <div class="flex items-center gap-2 text-xs text-emerald-900">
              <CheckCircle2 class="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                Merged <strong>E00080</strong> (-$19.23)
              </span>
            </div>
            <button
              type="button"
              class="inline-flex min-h-7 items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              @click="emit('undo-merge')"
            >
              <Undo2 class="h-3 w-3" aria-hidden="true" />
              <span>Undo</span>
            </button>
          </div>

          <!-- Keep both confirmation -->
          <div
            v-else-if="props.duplicateDecision === 'kept'"
            class="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700"
          >
            <CheckCircle2 class="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>Kept both Zalando charges ($91.55)</span>
          </div>
        </template>

        <!-- ========================================================= -->
        <!-- CASE 3: Context-Aware Auto-Categorization (U0056)         -->
        <!-- ========================================================= -->
        <template v-if="props.activeCase.id === 'categories'">
          <div class="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
            <div class="flex items-center justify-between">
              <h2 class="text-xs font-bold text-slate-900">
                Category Budgets
              </h2>
              <span
                class="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                :class="
                  props.isGuardianActive
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                "
              >
                {{ props.isGuardianActive ? 'Recalculated by AI' : 'Raw Bank Feed' }}
              </span>
            </div>

            <div class="mt-3 space-y-2.5">
              <div
                v-for="budget in props.categoryBudgets"
                :key="budget.category"
                class="space-y-1"
              >
                <div class="flex items-center justify-between text-[11px]">
                  <span class="font-semibold text-slate-700">
                    {{ budget.category }}
                  </span>
                  <div class="flex items-center gap-1.5 tabular-nums">
                    <span
                      v-if="props.isGuardianActive && budget.deltaFromBeforeUsd !== 0"
                      class="rounded px-1 py-0.2 text-[10px] font-semibold"
                      :class="
                        budget.deltaFromBeforeUsd < 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-indigo-50 text-indigo-700'
                      "
                    >
                      {{ budget.deltaFromBeforeUsd > 0 ? '+' : '' }}{{ formatUsd(budget.deltaFromBeforeUsd) }}
                    </span>
                    <span class="font-semibold text-slate-900">
                      {{ formatUsd(budget.spentUsd) }}
                    </span>
                    <span class="text-slate-400">
                      / {{ formatUsd(budget.limitUsd) }}
                    </span>
                  </div>
                </div>
                <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    class="h-full rounded-full transition-all duration-300"
                    :class="budgetBarColor(budget.category)"
                    :style="{ width: `${budget.percentUsed}%` }"
                  />
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- ========================================================= -->
        <!-- CASE 4: Edge Case / False Positive Protection             -->
        <!-- ========================================================= -->
        <template v-if="props.activeCase.id === 'edge-case' && props.isGuardianActive">
          <div class="space-y-2">
            <!-- Quiet non-intrusive badge (NO POPUP) -->
            <div class="flex items-center justify-end">
              <button
                v-if="!props.edgeConfirmedLegitimate"
                type="button"
                :aria-expanded="props.edgePopoverOpen"
                class="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-100 cursor-pointer"
                @click="emit('toggle-edge-popover')"
              >
                <Info class="h-3.5 w-3.5" aria-hidden="true" />
                <span>2 similar charges</span>
              </button>

              <span
                v-else
                class="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800"
              >
                <CheckCircle2 class="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kept Both ($9.00)</span>
              </span>
            </div>

            <!-- Inline non-blocking inspection drawer when user clicks quiet badge -->
            <div
              v-if="props.edgePopoverOpen && !props.edgeConfirmedLegitimate"
              class="rounded-2xl border border-amber-200 bg-white p-3.5 shadow-sm"
            >
              <div class="flex items-start gap-2">
                <Coffee class="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <div class="flex-1">
                  <p class="text-xs font-bold text-slate-900">
                    2 similar Starbucks charges ($4.50 each)
                  </p>
                  <p class="mt-1 text-[11px] leading-relaxed text-slate-600">
                    Charged at <strong>09:15</strong> and <strong>14:20</strong> (5h 05m apart). Likely two separate purchases.
                  </p>
                  <button
                    type="button"
                    class="mt-2.5 inline-flex min-h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 cursor-pointer"
                    @click="emit('confirm-edge-legitimate')"
                  >
                    <CheckCircle2 class="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Keep Both (Legitimate)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- ========================================================= -->
        <!-- Transactions Feed                                         -->
        <!-- ========================================================= -->
        <div>
          <div class="mb-2 flex items-center justify-between px-1">
            <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500">
              Transactions
            </h2>
            <span class="text-[11px] text-slate-400">
              {{ props.transactions.filter((t) => !t.merged).length }} active
            </span>
          </div>

          <ul class="space-y-2">
            <li
              v-for="tx in props.transactions"
              :key="tx.id"
              class="rounded-xl border bg-white p-3 transition-all"
              :class="[
                tx.merged
                  ? 'border-dashed border-slate-200 bg-slate-50/70 opacity-60'
                  : 'border-slate-200/80 shadow-2xs',
                (props.activeCase.id === 'duplicate' &&
                  props.isGuardianActive &&
                  props.duplicateDecision === 'pending' &&
                  tx.isDuplicateCandidate) ||
                (props.activeCase.id === 'comp-guardian' &&
                  props.isGuardianActive &&
                  props.compGuardianDupDecision === 'pending' &&
                  tx.isDuplicateCandidate)
                  ? 'ring-1 ring-indigo-300'
                  : '',
                props.activeCase.id === 'comp-coach-pro' && tx.isDuplicateCandidate
                  ? 'ring-1 ring-rose-300'
                  : '',
              ]"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <p
                      class="truncate text-xs font-bold text-slate-900"
                      :class="tx.merged ? 'line-through text-slate-500' : ''"
                    >
                      {{ tx.merchant }}
                    </p>
                    <span class="font-mono text-[10px] text-slate-400">
                      {{ tx.id }}
                    </span>
                    <span
                      v-if="tx.merged"
                      class="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                    >
                      Merged
                    </span>
                  </div>

                  <p class="mt-0.5 text-[11px] text-slate-500">
                    {{ tx.eventDate }}<span v-if="tx.eventTime"> · {{ tx.eventTime }}</span>
                    <span
                      v-if="
                        props.activeCase.id === 'sync-delay' &&
                        tx.id === 'E00078' &&
                        !props.syncReconnected
                      "
                      class="ml-1 font-medium text-rose-600"
                    >
                      (imported 2026-09-04)
                    </span>
                  </p>
                </div>

                <p
                  class="shrink-0 text-xs font-bold tabular-nums text-slate-900"
                  :class="tx.merged ? 'line-through text-slate-400' : ''"
                >
                  -{{ formatUsd(tx.amountUsd) }}
                </p>
              </div>

              <!-- Category row + AI updated badge + 1-click override -->
              <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span
                    class="inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold"
                    :class="
                      categoryColorClass(
                        getEffectiveCategory(tx, props.isGuardianActive),
                      )
                    "
                  >
                    {{ getEffectiveCategory(tx, props.isGuardianActive) }}
                  </span>

                  <!-- AI Updated subtle badge (Case 3 & Case A) -->
                  <span
                    v-if="
                      (props.activeCase.id === 'categories' ||
                        props.activeCase.id === 'comp-guardian') &&
                      props.isGuardianActive &&
                      tx.aiUpdated &&
                      !tx.categoryOverride
                    "
                    class="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700"
                  >
                    <Sparkles class="h-2.5 w-2.5" aria-hidden="true" />
                    <span>AI updated</span>
                    <span class="font-normal text-indigo-500">
                      (was {{ tx.rawCategory }})
                    </span>
                  </span>

                  <span
                    v-else-if="
                      props.activeCase.id === 'categories' &&
                      props.isGuardianActive &&
                      tx.categoryOverride
                    "
                    class="inline-flex items-center rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700"
                  >
                    User override
                  </span>
                </div>

                <!-- 1-click Override dropdown in Case 3 With AI Guardian -->
                <div
                  v-if="
                    props.activeCase.id === 'categories' &&
                    props.isGuardianActive &&
                    tx.aiUpdated
                  "
                  class="flex items-center"
                >
                  <label :for="`cat-override-${tx.id}`" class="sr-only">
                    Override category for {{ tx.merchant }}
                  </label>
                  <select
                    :id="`cat-override-${tx.id}`"
                    :value="getEffectiveCategory(tx, true)"
                    class="min-h-7 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-indigo-300 cursor-pointer"
                    @change="onCategorySelect(tx.id, $event)"
                  >
                    <option
                      v-for="cat in AVAILABLE_CATEGORIES"
                      :key="cat"
                      :value="cat"
                    >
                      {{ cat }}
                    </option>
                  </select>
                </div>
              </div>
            </li>
          </ul>
        </div>
      </div>

      <!-- 5-Second Undo Toast Region (Anchored above bottom nav) -->
      <div
        role="region"
        aria-label="Notifications"
        class="pointer-events-none absolute inset-x-3 bottom-16 z-20 flex flex-col gap-2"
      >
        <div
          v-if="props.toast.visible"
          class="pointer-events-auto flex items-center justify-between gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs text-white shadow-lg ring-1 ring-slate-700"
          @mouseenter="emit('pause-toast')"
          @mouseleave="emit('resume-toast')"
          @focusin="emit('pause-toast')"
          @focusout="emit('resume-toast')"
        >
          <div class="min-w-0 flex-1">
            <p class="font-semibold">{{ props.toast.message }}</p>
            <p class="text-[10px] text-slate-300">
              {{
                props.toast.paused
                  ? 'Paused while focused'
                  : `Auto-closes in ${props.toast.secondsLeft}s · Undo also in log`
              }}
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              class="inline-flex min-h-7 items-center gap-1 rounded-md bg-indigo-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-400 cursor-pointer"
              @click="emit('undo-merge')"
            >
              <Undo2 class="h-3 w-3" aria-hidden="true" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              aria-label="Close notification"
              class="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              @click="emit('dismiss-toast')"
            >
              <X class="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <!-- Bottom App Navigation (Visual fintech chrome) -->
      <nav
        aria-label="Pocket app tabs"
        class="grid grid-cols-4 border-t border-slate-200 bg-white px-2 py-2 text-[10px] font-medium text-slate-500"
      >
        <div class="flex flex-col items-center gap-0.5 text-indigo-600">
          <Home class="h-4 w-4" aria-hidden="true" />
          <span>Home</span>
        </div>
        <div class="flex flex-col items-center gap-0.5">
          <BarChart3 class="h-4 w-4" aria-hidden="true" />
          <span>Budgets</span>
        </div>
        <div class="flex flex-col items-center gap-0.5">
          <Sparkles class="h-4 w-4" aria-hidden="true" />
          <span>Insights</span>
        </div>
        <div class="flex flex-col items-center gap-0.5">
          <CreditCard class="h-4 w-4" aria-hidden="true" />
          <span>Banks</span>
        </div>
      </nav>
    </div>
  </section>
</template>
