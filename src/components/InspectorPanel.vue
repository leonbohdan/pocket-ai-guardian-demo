<script setup lang="ts">
import {
  Activity,
  AlertCircle,
  AlertOctagon,
  CheckCircle2,
  Cpu,
  DollarSign,
  FileJson,
  Gauge,
  ShieldCheck,
  Sparkles,
  Undo2,
} from 'lucide-vue-next'
import type {
  ActionLogEntry,
  EngineeringMetrics,
  FeatureVariantSpec,
  GuardianTestCaseDefinition,
  PipelineTraceStep,
  TestCaseId,
} from '../types/guardian'
import { AI_BUDGET_CAP_PERCENT, formatCostUsd } from '../utils/guardianEngine'

const props = defineProps<{
  activeVariant: FeatureVariantSpec
  activeCase: GuardianTestCaseDefinition
  isGuardianActive: boolean
  metrics: EngineeringMetrics
  pipelineTrace: PipelineTraceStep[]
  rawEventPayload: Record<string, unknown>
  actionLog: ActionLogEntry[]
}>()

const emit = defineEmits<{
  (e: 'undo-merge', caseId?: TestCaseId): void
}>()

function stageStyles(status: PipelineTraceStep['status']) {
  switch (status) {
    case 'ok':
      return 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
    case 'ai':
      return 'border-indigo-200 bg-indigo-50/70 text-indigo-950'
    case 'warning':
      return 'border-amber-200 bg-amber-50/70 text-amber-950'
    case 'error':
      return 'border-rose-200 bg-rose-50/70 text-rose-950'
  }
}

function stageDotColor(status: PipelineTraceStep['status']) {
  switch (status) {
    case 'ok':
      return 'bg-emerald-500'
    case 'ai':
      return 'bg-indigo-600'
    case 'warning':
      return 'bg-amber-500'
    case 'error':
      return 'bg-rose-500'
  }
}
</script>

<template>
  <aside
    aria-label="Product Engineer Inspector"
    class="space-y-4"
  >
    <!-- Active Case Overview + Flow Legend -->
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-1.5">
            <span
              class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              :class="
                props.activeVariant.id === 'coach-pro'
                  ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                  : props.activeVariant.id === 'coach-lite'
                    ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                    : props.isGuardianActive
                      ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                      : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
              "
            >
              {{
                props.activeVariant.id === 'guardian'
                  ? props.isGuardianActive
                    ? 'Variant: AI Data Guardian (Recommended)'
                    : 'Inspector · Current Pocket (Before)'
                  : `Variant: ${props.activeVariant.name}`
              }}
            </span>

            <span
              v-if="props.activeCase.isNewComparisonCase"
              class="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
            >
              <Sparkles class="h-3 w-3" aria-hidden="true" />
              <span>New Comparison Case</span>
            </span>

            <span
              v-if="props.metrics.budgetStatus === 'EXCEEDS_CAP'"
              class="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 ring-1 ring-rose-300"
            >
              <AlertOctagon class="h-3 w-3" aria-hidden="true" />
              <span>Budget Violation · {{ props.metrics.budgetSharePercent.toFixed(2) }}% &gt; {{ AI_BUDGET_CAP_PERCENT }}% Cap</span>
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200"
            >
              <CheckCircle2 class="h-3 w-3" aria-hidden="true" />
              <span>Budget Cap PASS · {{ props.metrics.budgetSharePercent.toFixed(2) }}%</span>
            </span>
          </div>

          <h2 class="text-base font-bold text-slate-900">
            {{ props.activeCase.subtitle }}
          </h2>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="uid in props.activeCase.userIds"
            :key="uid"
            class="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700"
          >
            {{ uid }}
          </span>
          <span
            v-for="eid in props.activeCase.eventIds"
            :key="eid"
            class="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700"
          >
            {{ eid }}
          </span>
        </div>
      </div>

      <p class="mt-2 text-xs leading-relaxed text-slate-600">
        {{ props.activeCase.scenarioSummary }}
      </p>
    </div>

    <!-- STEP 1: INPUT (Raw Transaction Events / Bank Sync State JSON) -->
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex items-center rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-white"
          >
            Step 1: Input
          </span>
          <h3 class="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <FileJson class="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>Raw Event Input &amp; Bank Sync State (JSON)</span>
          </h3>
        </div>
        <span class="text-[11px] text-slate-500">
          {{ props.activeVariant.trigger }}
        </span>
      </div>

      <pre
        class="mt-3 max-h-56 overflow-auto rounded-xl bg-slate-900 p-3.5 font-mono text-[11px] leading-relaxed text-slate-100"
      ><code>{{ JSON.stringify(props.rawEventPayload, null, 2) }}</code></pre>
    </div>

    <!-- STEP 2: PROCESSING (Pipeline Trace + Token/Cost + Guardrails) -->
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex items-center rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold text-white"
          >
            Step 2: Processing
          </span>
          <h3 class="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Activity class="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>AI / Logic Trace &amp; Unit Economics</span>
          </h3>
        </div>
        <span class="text-[11px] text-slate-500">
          {{ props.metrics.modelLabel }}
        </span>
      </div>

      <!-- Key Engineering Metrics -->
      <div class="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div class="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Cpu class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Tokens Used</span>
          </div>
          <p class="mt-1 text-lg font-bold tabular-nums text-slate-900">
            {{ props.metrics.totalTokens.toLocaleString() }}
          </p>
          <p class="text-[10px] text-slate-500">
            {{ props.metrics.inputTokens.toLocaleString() }} in / {{ props.metrics.outputTokens.toLocaleString() }} out
          </p>
        </div>

        <div class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div class="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <DollarSign class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Call / Monthly Cost</span>
          </div>
          <p
            class="mt-1 text-lg font-bold tabular-nums"
            :class="
              props.metrics.budgetStatus === 'EXCEEDS_CAP'
                ? 'text-rose-700'
                : props.metrics.costUsd === 0
                  ? 'text-emerald-700'
                  : 'text-indigo-700'
            "
          >
            {{ formatCostUsd(props.metrics.costUsd) }}
          </p>
          <p class="truncate text-[10px] text-slate-500">
            Total {{ formatCostUsd(props.metrics.monthlyCostPerUserUsd) }}/user/mo
          </p>
        </div>

        <div class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div class="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Gauge class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Validation / Conf.</span>
          </div>
          <p class="mt-1 text-xs font-bold tabular-nums text-slate-900">
            {{ props.metrics.confidenceLabel }}
          </p>
          <p class="truncate text-[10px] text-slate-500">
            Budget share: {{ props.metrics.budgetSharePercent.toFixed(2) }}%
          </p>
        </div>

        <div class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div class="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Sparkles class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Gate Decision</span>
          </div>
          <p
            class="mt-1 break-words font-mono text-[11px] font-bold"
            :class="
              props.metrics.budgetStatus === 'EXCEEDS_CAP' ||
              props.activeVariant.id === 'coach-lite'
                ? 'text-rose-700'
                : 'text-indigo-800'
            "
          >
            {{ props.metrics.gateDecision }}
          </p>
        </div>
      </div>

      <!-- Guardrail Status -->
      <div class="mt-3 flex flex-wrap items-center gap-2 border-y border-slate-100 py-2.5">
        <span class="text-[11px] font-semibold text-slate-500">Guardrails:</span>
        <span
          class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
          :class="
            props.metrics.guardrails.undoRateOk
              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
              : 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
          "
        >
          <CheckCircle2
            v-if="props.metrics.guardrails.undoRateOk"
            class="h-3 w-3"
            aria-hidden="true"
          />
          <AlertCircle v-else class="h-3 w-3" aria-hidden="true" />
          <span>{{ props.metrics.guardrails.undoRateLabel }}</span>
        </span>

        <span
          class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
          :class="
            props.metrics.guardrails.precisionOk
              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
              : 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
          "
        >
          <CheckCircle2
            v-if="props.metrics.guardrails.precisionOk"
            class="h-3 w-3"
            aria-hidden="true"
          />
          <AlertCircle v-else class="h-3 w-3" aria-hidden="true" />
          <span>{{ props.metrics.guardrails.precisionLabel }}</span>
        </span>

        <span
          class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
          :class="
            props.metrics.guardrails.humanInTheLoop
              ? 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200'
              : 'bg-slate-100 text-slate-600'
          "
        >
          <ShieldCheck class="h-3 w-3" aria-hidden="true" />
          <span>
            {{
              props.metrics.guardrails.humanInTheLoop
                ? 'Human-in-the-loop Active'
                : 'No Auto-Guard'
            }}
          </span>
        </span>
      </div>

      <!-- Event Pipeline Trace Steps -->
      <ol class="mt-3.5 space-y-2.5">
        <li
          v-for="step in props.pipelineTrace"
          :key="step.stage"
          class="rounded-xl border p-3 transition-colors"
          :class="stageStyles(step.status)"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span
                class="h-2 w-2 shrink-0 rounded-full"
                :class="stageDotColor(step.status)"
                aria-hidden="true"
              />
              <span class="text-xs font-bold">{{ step.label }}</span>
            </div>
            <span class="text-right text-[11px] font-semibold">
              {{ step.summary }}
            </span>
          </div>
          <p class="mt-1 pl-4 text-[11px] opacity-85">
            {{ step.detail }}
          </p>
        </li>
      </ol>
    </div>

    <!-- Persistent Action & Telemetry Log -->
    <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-bold text-slate-900">
          Action &amp; Telemetry Log
        </h3>
        <span class="text-[10px] font-medium text-slate-500">
          {{ props.actionLog.length }} event(s)
        </span>
      </div>

      <div
        v-if="props.actionLog.length === 0"
        class="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500"
      >
        Interact with the Step 3 Mobile UI preview (Merge, Undo, Keep Both, Category Override, or 👎 feedback) to inspect live telemetry signals here.
      </div>

      <ul v-else class="mt-2.5 max-h-48 space-y-2 overflow-y-auto">
        <li
          v-for="entry in props.actionLog"
          :key="entry.id"
          class="rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 text-[11px]"
        >
          <div class="flex items-center justify-between gap-2">
            <code
              class="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-800"
            >
              {{ entry.signal }}
            </code>
            <span class="font-mono text-[10px] text-slate-400">
              {{ entry.timestamp }}
            </span>
          </div>
          <p class="mt-1 text-slate-700">{{ entry.description }}</p>

          <div v-if="entry.canUndo && !entry.undone" class="mt-2">
            <button
              type="button"
              class="inline-flex min-h-7 items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              @click="emit('undo-merge', entry.caseId)"
            >
              <Undo2 class="h-3 w-3" aria-hidden="true" />
              <span>Persistent Undo Merge</span>
            </button>
          </div>
          <p
            v-else-if="entry.canUndo && entry.undone"
            class="mt-1 text-[10px] font-medium text-emerald-700"
          >
            ✓ Reverted via Undo
          </p>
        </li>
      </ul>
    </div>
  </aside>
</template>
