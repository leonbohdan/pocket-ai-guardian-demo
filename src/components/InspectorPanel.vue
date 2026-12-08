<script setup lang="ts">
import {
  Activity,
  AlertCircle,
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
  GuardianTestCaseDefinition,
  PipelineTraceStep,
} from '../types/guardian'
import { formatCostUsd } from '../utils/guardianEngine'

const props = defineProps<{
  activeCase: GuardianTestCaseDefinition
  isGuardianActive: boolean
  metrics: EngineeringMetrics
  pipelineTrace: PipelineTraceStep[]
  rawEventPayload: Record<string, unknown>
  actionLog: ActionLogEntry[]
}>()

const emit = defineEmits<{
  (e: 'undo-merge'): void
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
    <!-- Active Case Overview -->
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span
            class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
            :class="
              props.isGuardianActive
                ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
            "
          >
            {{
              props.isGuardianActive
                ? 'Inspector · With AI Data Guardian'
                : 'Inspector · Current Pocket (Before)'
            }}
          </span>
          <h2 class="mt-2 text-base font-bold text-slate-900">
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

    <!-- Key Engineering Metrics -->
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          <Activity class="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Key Engineering Metrics</span>
        </h3>
        <span class="text-[11px] text-slate-500">
          Lite pricing: $0.35 / 1M in · $1.50 / 1M out
        </span>
      </div>

      <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div class="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Cpu class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Tokens Used</span>
          </div>
          <p class="mt-1 text-lg font-bold tabular-nums text-slate-900">
            {{ props.metrics.totalTokens }}
          </p>
          <p class="text-[10px] text-slate-500">
            {{ props.metrics.inputTokens }} in / {{ props.metrics.outputTokens }} out
          </p>
        </div>

        <div class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div class="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <DollarSign class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Est. Cost</span>
          </div>
          <p
            class="mt-1 text-lg font-bold tabular-nums"
            :class="
              props.metrics.costUsd === 0 ? 'text-emerald-700' : 'text-indigo-700'
            "
          >
            {{ formatCostUsd(props.metrics.costUsd) }}
          </p>
          <p class="truncate text-[10px] text-slate-500">
            {{ props.metrics.costUsd === 0 ? '0 LLM cost' : 'LLM Lite call' }}
          </p>
        </div>

        <div class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div class="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Gauge class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Confidence</span>
          </div>
          <p class="mt-1 text-sm font-bold tabular-nums text-slate-900">
            {{ props.metrics.confidenceLabel }}
          </p>
          <p class="truncate text-[10px] text-slate-500">
            {{ props.metrics.modelLabel.split(' ')[0] }}
          </p>
        </div>

        <div class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div class="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Sparkles class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Gate Decision</span>
          </div>
          <p class="mt-1 break-words font-mono text-xs font-bold text-indigo-800">
            {{ props.metrics.gateDecision }}
          </p>
        </div>
      </div>

      <!-- Guardrail Status -->
      <div class="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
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
    </div>

    <!-- Event Pipeline Trace -->
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <h3 class="text-sm font-bold text-slate-900">
        Event Pipeline Trace
      </h3>
      <p class="mt-0.5 text-[11px] text-slate-500">
        Raw Event Input (JSON) → Rules / Confidence Gate → AI Model Trigger → UI Action
      </p>

      <ol class="mt-3.5 space-y-2.5">
        <li
          v-for="step in props.pipelineTrace"
          :key="step.stage"
          class="rounded-xl border p-3 transition-colors"
          :class="stageStyles(step.status)"
        >
          <div class="flex items-center justify-between gap-2">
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

    <!-- Raw Event JSON + Live Action Log -->
    <div class="grid gap-4 xl:grid-cols-2">
      <!-- Raw Event JSON -->
      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div class="flex items-center gap-1.5 text-xs font-bold text-slate-900">
          <FileJson class="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Raw Event Input (JSON)</span>
        </div>
        <pre
          class="mt-2.5 max-h-56 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-100"
        ><code>{{ JSON.stringify(props.rawEventPayload, null, 2) }}</code></pre>
      </div>

      <!-- Persistent Action & Signal Log (with Persistent Undo) -->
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
          class="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-6 text-center text-xs text-slate-500"
        >
          Interact with the Pocket mobile app to see emitted telemetry signals and persistent Undo controls here.
        </div>

        <ul v-else class="mt-2.5 max-h-56 space-y-2 overflow-y-auto">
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
                @click="emit('undo-merge')"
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
    </div>
  </aside>
</template>
