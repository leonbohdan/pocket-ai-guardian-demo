<script setup lang="ts">
import {
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Terminal,
} from 'lucide-vue-next'
import { TEST_CASE_ORDER, TEST_CASES } from '../data/testCases'
import type { ComparisonMode, TestCaseId } from '../types/guardian'

const props = defineProps<{
  activeCaseId: TestCaseId
  mode: ComparisonMode
  mobileView: 'app' | 'inspector'
}>()

const emit = defineEmits<{
  (e: 'select-case', id: TestCaseId): void
  (e: 'set-mode', mode: ComparisonMode): void
  (e: 'set-mobile-view', view: 'app' | 'inspector'): void
  (e: 'reset'): void
}>()

function onTabKeydown(event: KeyboardEvent, index: number) {
  let nextIndex: number | null = null
  if (event.key === 'ArrowRight') {
    nextIndex = (index + 1) % TEST_CASE_ORDER.length
  } else if (event.key === 'ArrowLeft') {
    nextIndex = (index - 1 + TEST_CASE_ORDER.length) % TEST_CASE_ORDER.length
  } else if (event.key === 'Home') {
    nextIndex = 0
  } else if (event.key === 'End') {
    nextIndex = TEST_CASE_ORDER.length - 1
  }

  if (nextIndex !== null) {
    event.preventDefault()
    const nextId = TEST_CASE_ORDER[nextIndex]
    emit('select-case', nextId)
    const button = document.getElementById(`case-tab-${nextId}`)
    button?.focus()
  }
}
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
    <div class="mx-auto max-w-7xl px-4 py-3 sm:px-6">
      <!-- Top row: Brand + Global Mode Toggle + Reset -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm"
          >
            <ShieldCheck class="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 class="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              Pocket · AI Data Guardian
            </h1>
            <p class="text-xs text-slate-500">
              Event-driven hybrid bank data validator prototype
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 sm:gap-3">
          <!-- Global Compare Toggle -->
          <div
            class="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5"
            role="group"
            aria-label="Compare: Current Pocket vs AI Data Guardian"
          >
            <button
              type="button"
              :aria-pressed="props.mode === 'before'"
              class="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer"
              :class="
                props.mode === 'before'
                  ? 'bg-white text-rose-700 shadow-xs ring-1 ring-rose-200'
                  : 'text-slate-600 hover:text-slate-900'
              "
              @click="emit('set-mode', 'before')"
            >
              <ShieldOff class="h-3.5 w-3.5" aria-hidden="true" />
              <span>Current Pocket</span>
            </button>
            <button
              type="button"
              :aria-pressed="props.mode === 'guardian'"
              class="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer"
              :class="
                props.mode === 'guardian'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              "
              @click="emit('set-mode', 'guardian')"
            >
              <ShieldCheck class="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI Data Guardian</span>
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

      <!-- Second row: 4 Test Cases Tablist -->
      <div class="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Interactive test cases"
          class="tablist-scroll flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-slate-100 lg:border-b-0"
        >
          <button
            v-for="(caseId, idx) in TEST_CASE_ORDER"
            :id="`case-tab-${caseId}`"
            :key="caseId"
            type="button"
            role="tab"
            :aria-selected="props.activeCaseId === caseId"
            :tabindex="props.activeCaseId === caseId ? 0 : -1"
            class="relative flex shrink-0 min-h-9 items-center gap-2 rounded-t-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
            :class="
              props.activeCaseId === caseId
                ? 'text-indigo-700 bg-indigo-50/70'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            "
            @click="emit('select-case', caseId)"
            @keydown="onTabKeydown($event, idx)"
          >
            <span>{{ TEST_CASES[caseId].tabLabel }}</span>
            <span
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
              class="pointer-events-none absolute inset-x-0 bottom-0 border-b-2 border-indigo-600"
            />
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
