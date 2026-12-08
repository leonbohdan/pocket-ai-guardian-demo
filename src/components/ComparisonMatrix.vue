<script setup lang="ts">
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
} from 'lucide-vue-next'
import { FEATURE_VARIANT_ORDER, FEATURE_VARIANTS } from '../data/testCases'
import type { FeatureVariantId } from '../types/guardian'
import {
  ADDITIONAL_LIFETIME_MONTHS,
  AI_BUDGET_CAP_PERCENT,
  AI_BUDGET_CAP_USD,
  CURRENT_INSIGHTS_MONTHLY_COST_USD,
  NET_REVENUE_PER_PAID_USER_USD,
  PAID_USER_BASE,
  REMAINING_AI_BUDGET_USD,
  formatBreakEvenLiftPp,
  formatCostUsd,
  formatUsdWithCommas,
} from '../utils/guardianEngine'

const props = defineProps<{
  activeVariantId: FeatureVariantId
}>()

const emit = defineEmits<{
  (e: 'select-variant', id: FeatureVariantId): void
}>()

function activeColClass(vid: FeatureVariantId): string {
  if (props.activeVariantId !== vid) {
    return ''
  }
  if (vid === 'guardian') {
    return 'bg-indigo-50/40'
  }
  if (vid === 'coach-lite') {
    return 'bg-amber-50/40'
  }
  return 'bg-rose-50/40'
}
</script>

<template>
  <section
    aria-label="Feature Variant Comparison Matrix"
    class="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
  >
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 class="text-sm font-bold text-slate-900">
        Comparison Matrix · Unit Economics &amp; Accuracy
      </h2>
      <p class="text-[11px] text-slate-500">
        AI Budget Cap: ≤ {{ AI_BUDGET_CAP_PERCENT }}% of ${{ NET_REVENUE_PER_PAID_USER_USD.toFixed(4) }} net revenue (${{ AI_BUDGET_CAP_USD.toFixed(5) }}/mo · ${{ REMAINING_AI_BUDGET_USD.toFixed(5) }} left after ${{ CURRENT_INSIGHTS_MONTHLY_COST_USD.toFixed(2) }} baseline) · {{ PAID_USER_BASE.toLocaleString('en-US') }} paid users
      </p>
    </div>

    <!-- Always-Open Comparison Table -->
    <div class="mt-3 overflow-x-auto rounded-xl border border-slate-200">
      <table class="min-w-[700px] w-full border-collapse text-left text-xs">
        <thead class="bg-slate-50 text-[11px] text-slate-700">
          <tr>
            <th
              scope="col"
              class="w-40 border-b border-slate-200 px-3.5 py-3 font-bold uppercase tracking-wider text-slate-500"
            >
              Metric
            </th>
            <th
              v-for="vid in FEATURE_VARIANT_ORDER"
              :key="vid"
              scope="col"
              class="border-b border-slate-200 px-3.5 py-2.5 align-top"
              :class="
                props.activeVariantId === vid
                  ? vid === 'guardian'
                    ? 'bg-indigo-50/80 border-b-2 border-b-indigo-600'
                    : vid === 'coach-lite'
                      ? 'bg-amber-50/80 border-b-2 border-b-amber-600'
                      : 'bg-rose-50/80 border-b-2 border-b-rose-600'
                  : ''
              "
            >
              <button
                type="button"
                :aria-pressed="props.activeVariantId === vid"
                class="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
                @click="emit('select-variant', vid)"
              >
                <span class="text-xs font-bold text-slate-900">
                  {{ FEATURE_VARIANTS[vid].name }}
                </span>
                <span
                  v-if="FEATURE_VARIANTS[vid].recommended"
                  class="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800"
                >
                  <Sparkles class="h-2.5 w-2.5" aria-hidden="true" />
                  Recommended
                </span>
                <span
                  v-else
                  class="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                >
                  Control
                </span>
              </button>
            </th>
          </tr>
        </thead>

        <tbody class="divide-y divide-slate-100 text-[11px] text-slate-700">
          <tr>
            <th scope="row" class="bg-slate-50/50 px-3.5 py-2.5 font-semibold text-slate-900">
              Trigger
            </th>
            <td
              v-for="vid in FEATURE_VARIANT_ORDER"
              :key="vid"
              class="px-3.5 py-2.5"
              :class="activeColClass(vid)"
            >
              {{ FEATURE_VARIANTS[vid].trigger }}
            </td>
          </tr>

          <tr>
            <th scope="row" class="bg-slate-50/50 px-3.5 py-2.5 font-semibold text-slate-900">
              Cost / Paid User / Mo
            </th>
            <td
              v-for="vid in FEATURE_VARIANT_ORDER"
              :key="vid"
              class="px-3.5 py-2.5 tabular-nums"
              :class="activeColClass(vid)"
            >
              <strong class="text-xs text-slate-900">
                {{ formatCostUsd(FEATURE_VARIANTS[vid].featureCostPerUserMo) }}
              </strong>
              <span class="ml-1 text-[10px] text-slate-500">
                ({{ formatCostUsd(FEATURE_VARIANTS[vid].costPerCallUsd) }}/call)
              </span>
              <span class="block text-[10px] text-slate-500">
                + ${{ FEATURE_VARIANTS[vid].currentInsightsCostMo.toFixed(2) }} Insights = {{ formatCostUsd(FEATURE_VARIANTS[vid].totalAiCostPerUserMo) }}/mo
              </span>
            </td>
          </tr>

          <tr>
            <th scope="row" class="bg-slate-50/50 px-3.5 py-2.5 font-semibold text-slate-900">
              Monthly Cost ({{ PAID_USER_BASE.toLocaleString('en-US') }} Users)
            </th>
            <td
              v-for="vid in FEATURE_VARIANT_ORDER"
              :key="vid"
              class="px-3.5 py-2.5 tabular-nums"
              :class="activeColClass(vid)"
            >
              <strong class="text-xs text-slate-900">
                {{ formatUsdWithCommas(FEATURE_VARIANTS[vid].fleetFeatureCostMo) }}
              </strong>
              <span class="block text-[10px] text-slate-500">
                Total AI: {{ formatUsdWithCommas(FEATURE_VARIANTS[vid].fleetTotalAiCostMo) }}/mo
              </span>
            </td>
          </tr>

          <tr>
            <th scope="row" class="bg-slate-50/50 px-3.5 py-2.5 font-semibold text-slate-900">
              AI Budget Share (≤ {{ AI_BUDGET_CAP_PERCENT }}%)
            </th>
            <td
              v-for="vid in FEATURE_VARIANT_ORDER"
              :key="vid"
              class="px-3.5 py-2.5"
              :class="activeColClass(vid)"
            >
              <span
                v-if="FEATURE_VARIANTS[vid].budgetStatus === 'PASS'"
                class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200"
              >
                <CheckCircle2 class="h-3 w-3 text-emerald-600" aria-hidden="true" />
                {{ FEATURE_VARIANTS[vid].budgetStatusLabel }}
              </span>
              <span
                v-else
                class="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 ring-1 ring-rose-300"
              >
                <AlertOctagon class="h-3 w-3 text-rose-600" aria-hidden="true" />
                {{ FEATURE_VARIANTS[vid].budgetStatusLabel }}
              </span>
            </td>
          </tr>

          <tr>
            <th scope="row" class="bg-slate-50/50 px-3.5 py-2.5 font-semibold text-slate-900">
              Break-Even Renewal Lift
            </th>
            <td
              v-for="vid in FEATURE_VARIANT_ORDER"
              :key="vid"
              class="px-3.5 py-2.5 tabular-nums"
              :class="activeColClass(vid)"
            >
              <strong class="text-xs text-slate-900">
                {{ formatBreakEvenLiftPp(FEATURE_VARIANTS[vid].breakEvenRenewalLiftPp) }}
              </strong>
              <span class="block text-[10px] text-slate-500">
                {{ ADDITIONAL_LIFETIME_MONTHS }}-mo contrib: {{ formatUsdWithCommas(FEATURE_VARIANTS[vid].contributionPerRetainedUserUsd) }} ·
                {{
                  FEATURE_VARIANTS[vid].breakEvenRetainedUsers < 1
                    ? '< 1 retained user'
                    : `~${Math.round(FEATURE_VARIANTS[vid].breakEvenRetainedUsers)} retained users`
                }}
              </span>
            </td>
          </tr>

          <tr>
            <th scope="row" class="bg-slate-50/50 px-3.5 py-2.5 font-semibold text-slate-900">
              Accuracy / Offline Eval
            </th>
            <td
              v-for="vid in FEATURE_VARIANT_ORDER"
              :key="vid"
              class="px-3.5 py-2.5"
              :class="activeColClass(vid)"
            >
              <div class="space-y-1">
                <span
                  v-if="FEATURE_VARIANTS[vid].errorSeverity === 'ok'"
                  class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200"
                >
                  <CheckCircle2 class="h-3 w-3 text-emerald-600" aria-hidden="true" />
                  Blocks $0 sync-delay insights
                </span>
                <span
                  v-else-if="FEATURE_VARIANTS[vid].errorSeverity === 'warning'"
                  class="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200"
                >
                  <AlertTriangle class="h-3 w-3 text-amber-600" aria-hidden="true" />
                  4% complete · 27% incomplete error
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800 ring-1 ring-rose-200"
                >
                  <AlertOctagon class="h-3 w-3 text-rose-600" aria-hidden="true" />
                  2% complete · 25% dirty-data error
                </span>
                <p class="leading-snug text-slate-600">
                  {{ FEATURE_VARIANTS[vid].accuracySummary }}
                </p>
              </div>
            </td>
          </tr>

          <tr>
            <th scope="row" class="bg-slate-50/50 px-3.5 py-2.5 font-semibold text-slate-900">
              Retention Impact
            </th>
            <td
              v-for="vid in FEATURE_VARIANT_ORDER"
              :key="vid"
              class="px-3.5 py-2.5 leading-snug text-slate-600"
              :class="activeColClass(vid)"
            >
              {{ FEATURE_VARIANTS[vid].retentionImpact }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
