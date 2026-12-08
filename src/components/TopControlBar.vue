<script setup lang="ts">
import { computed } from 'vue'
import {
  AlertOctagon,
  AlertTriangle,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Sparkles,
  Terminal,
} from 'lucide-vue-next'
import {
  FEATURE_VARIANT_ORDER,
  FEATURE_VARIANTS,
  TEST_CASE_ORDER,
  TEST_CASES,
} from '../data/testCases'
import type {
  ComparisonMode,
  FeatureVariantId,
  TestCaseId,
} from '../types/guardian'

const props = defineProps<{
  activeVariantId: FeatureVariantId
  activeCaseId: TestCaseId
  mode: ComparisonMode
  mobileView: 'app' | 'inspector'
}>()

const emit = defineEmits<{
  (e: 'select-variant', id: FeatureVariantId): void
  (e: 'select-case', id: TestCaseId): void
  (e: 'set-mode', mode: ComparisonMode): void
  (e: 'set-mobile-view', view: 'app' | 'inspector'): void
  (e: 'reset'): void
}>()

const visibleCaseOrder = computed<TestCaseId[]>(() =>
  TEST_CASE_ORDER.filter(
    (caseId) => TEST_CASES[caseId].variantId === props.activeVariantId,
  ),
)

function onTabKeydown(event: KeyboardEvent, index: number) {
  const list = visibleCaseOrder.value
  if (list.length <= 1) {
    return
  }

  let nextIndex: number | null = null
  if (event.key === 'ArrowRight') {
    nextIndex = (index + 1) % list.length
  } else if (event.key === 'ArrowLeft') {
    nextIndex = (index - 1 + list.length) % list.length
  } else if (event.key === 'Home') {
    nextIndex = 0
  } else if (event.key === 'End') {
    nextIndex = list.length - 1
  }

  if (nextIndex !== null) {
    event.preventDefault()
    const nextId = list[nextIndex]
    emit('select-case', nextId)
    const button = document.getElementById(`case-tab-${nextId}`)
    button?.focus()
  }
}
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
    <div class="mx-auto max-w-7xl px-4 py-3 sm:px-6">
      <!-- Top row: Brand + Single 3-Variant Switcher + Reset -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm"
          >
            <ShieldCheck class="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 class="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              Pocket · AI Data Guardian
            </h1>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <!-- Single Prominent 3-Variant Selector -->
          <div
            class="inline-flex flex-wrap items-center rounded-xl border border-slate-200 bg-slate-100 p-1"
            role="group"
            aria-label="Compare AI Feature Variants"
          >
            <button
              v-for="vid in FEATURE_VARIANT_ORDER"
              :id="`variant-btn-${vid}`"
              :key="vid"
              type="button"
              :aria-pressed="props.activeVariantId === vid"
              class="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer"
              :class="
                props.activeVariantId === vid
                  ? vid === 'guardian'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : vid === 'coach-lite'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
              "
              @click="emit('select-variant', vid)"
            >
              <ShieldCheck
                v-if="vid === 'guardian'"
                class="h-3.5 w-3.5"
                aria-hidden="true"
              />
              <AlertTriangle
                v-else-if="vid === 'coach-lite'"
                class="h-3.5 w-3.5"
                aria-hidden="true"
              />
              <AlertOctagon v-else class="h-3.5 w-3.5" aria-hidden="true" />
              <span>{{ FEATURE_VARIANTS[vid].shortName }}</span>
            </button>
          </div>

          <button
            type="button"
            class="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            @click="emit('reset')"
          >
            <RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Demo</span>
          </button>
        </div>
      </div>

      <!-- Second row: Scoped Test Cases for Active Variant + Before/With Toggle -->
      <div class="mt-2.5 flex flex-col gap-2 border-t border-slate-100 pt-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Interactive test cases"
          class="tablist-scroll flex flex-nowrap items-center gap-1 overflow-x-auto"
        >
          <button
            v-for="(caseId, idx) in visibleCaseOrder"
            :id="`case-tab-${caseId}`"
            :key="caseId"
            type="button"
            role="tab"
            :aria-selected="props.activeCaseId === caseId"
            :tabindex="props.activeCaseId === caseId ? 0 : -1"
            class="relative flex shrink-0 min-h-9 items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
            :class="
              props.activeCaseId === caseId
                ? props.activeVariantId === 'guardian'
                  ? 'text-indigo-700 bg-indigo-50/70'
                  : props.activeVariantId === 'coach-lite'
                    ? 'text-amber-800 bg-amber-50/80'
                    : 'text-rose-800 bg-rose-50/80'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            "
            @click="emit('select-case', caseId)"
            @keydown="onTabKeydown($event, idx)"
          >
            <span>{{ TEST_CASES[caseId].tabLabel }}</span>
            <span
              v-if="TEST_CASES[caseId].isNewComparisonCase"
              class="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
              :class="
                props.activeVariantId === 'guardian'
                  ? 'bg-emerald-100 text-emerald-800'
                  : props.activeVariantId === 'coach-lite'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
              "
            >
              <Sparkles class="h-2.5 w-2.5" aria-hidden="true" />
              <span>New</span>
            </span>
            <span
              v-else
              class="rounded-full px-1.5 py-0.5 text-[10px] font-medium"
              :class="
                props.activeCaseId === caseId
                  ? 'bg-indigo-100 text-indigo-800'
                  : 'bg-slate-100 text-slate-600'
              "
            >
              {{ TEST_CASES[caseId].badge }}
            </span>
            <span
              v-if="props.activeCaseId === caseId"
              aria-hidden="true"
              class="pointer-events-none absolute inset-x-0 bottom-0 border-b-2"
              :class="
                props.activeVariantId === 'guardian'
                  ? 'border-indigo-600'
                  : props.activeVariantId === 'coach-lite'
                    ? 'border-amber-600'
                    : 'border-rose-600'
              "
            />
          </button>
        </div>

        <!-- Before vs With Guardian toggle (only when Guardian variant is active) -->
        <div
          v-if="props.activeVariantId === 'guardian'"
          class="inline-flex shrink-0 items-center self-start rounded-lg border border-slate-200 bg-slate-100 p-0.5 lg:self-auto"
          role="group"
          aria-label="Compare: Current Pocket vs AI Data Guardian"
        >
          <button
            type="button"
            :aria-pressed="props.mode === 'before'"
            class="inline-flex min-h-7 items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
            :class="
              props.mode === 'before'
                ? 'bg-white text-rose-700 shadow-2xs ring-1 ring-rose-200'
                : 'text-slate-600 hover:text-slate-900'
            "
            @click="emit('set-mode', 'before')"
          >
            <ShieldOff class="h-3 w-3" aria-hidden="true" />
            <span>Current Pocket</span>
          </button>
          <button
            type="button"
            :aria-pressed="props.mode === 'guardian'"
            class="inline-flex min-h-7 items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
            :class="
              props.mode === 'guardian'
                ? 'bg-white text-indigo-700 shadow-2xs ring-1 ring-indigo-200'
                : 'text-slate-600 hover:text-slate-900'
            "
            @click="emit('set-mode', 'guardian')"
          >
            <ShieldCheck class="h-3 w-3" aria-hidden="true" />
            <span>With Guardian</span>
          </button>
        </div>

        <!-- Mobile-only view switcher -->
        <div
          class="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 lg:hidden"
          role="group"
          aria-label="Mobile view switcher"
        >
          <button
            type="button"
            :aria-pressed="props.mobileView === 'app'"
            class="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
            :class="
              props.mobileView === 'app'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600'
            "
            @click="emit('set-mobile-view', 'app')"
          >
            <Smartphone class="h-3.5 w-3.5" aria-hidden="true" />
            <span>App View</span>
          </button>
          <button
            type="button"
            :aria-pressed="props.mobileView === 'inspector'"
            class="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
            :class="
              props.mobileView === 'inspector'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600'
            "
            @click="emit('set-mobile-view', 'inspector')"
          >
            <Terminal class="h-3.5 w-3.5" aria-hidden="true" />
            <span>Test Cases / Inspector</span>
          </button>
        </div>
      </div>
    </div>
  </header>
</template>
