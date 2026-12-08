// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.vue'

describe('Pocket AI Data Guardian — End-to-End UI Integration (TESTING.md Stage 2)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('Case 1 (Sync Delay): switches Before vs With AI Guardian, shows $0.00 misleading insight vs paused banner (0 tokens / $0.0000), and reconnects bank', async () => {
    const wrapper = mount(App)

    // Default: Case 1 With AI Guardian
    expect(wrapper.text()).toContain(
      'Bank sync delayed — insights paused to prevent inaccurate advice',
    )
    expect(wrapper.text()).toContain('AI Insights Safely Paused')
    expect(wrapper.text()).toContain('$0.0000')
    expect(wrapper.text()).toContain('U0006')
    expect(wrapper.text()).toContain('U0018')

    // Switch to Current Pocket (Before)
    const beforeBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Current Pocket'))!
    await beforeBtn.trigger('click')

    expect(wrapper.text()).toContain('$0.00')
    expect(wrapper.text()).toContain('100% under your Shopping budget')

    // Switch back to With Guardian and click Reconnect Bank / Refresh
    const guardianBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('With Guardian'))!
    await guardianBtn.trigger('click')

    const reconnectBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Reconnect Bank / Refresh'))!
    await reconnectBtn.trigger('click')
    vi.advanceTimersByTime(600)
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Bank Reconnected · AI Insights Active')
    expect(wrapper.text()).toContain('bank_reconnected')
  })

  it('Case 2 (Duplicate): Merge Duplicate updates total -$19.23, toast Undo restores exact total, Keep Both leaves balance unchanged', async () => {
    const wrapper = mount(App)

    await wrapper.find('#case-tab-duplicate').trigger('click')
    expect(wrapper.text()).toContain('Possible duplicate detected (96% match)')
    expect(wrapper.text()).toContain('$91.55')
    expect(wrapper.text()).toContain('E00078')
    expect(wrapper.text()).toContain('E00080')

    // Click Merge Duplicate
    const mergeBtn = wrapper
      .findAll('button')
      .find((b) => b.text().trim() === 'Merge Duplicate')!
    await mergeBtn.trigger('click')

    expect(wrapper.text()).toContain('$72.32')
    expect(wrapper.text()).toContain('Duplicate merged (-$19.23)')

    // Click Undo inside the 5s notification toast
    const toastRegion = wrapper.find('[aria-label="Notifications"]')
    const undoToastBtn = toastRegion
      .findAll('button')
      .find((b) => b.text().includes('Undo'))!
    await undoToastBtn.trigger('click')

    expect(wrapper.text()).toContain('$91.55')
    expect(wrapper.text()).toContain('Possible duplicate detected (96% match)')

    // Click Keep Both
    const keepBothBtn = wrapper
      .findAll('button')
      .find((b) => b.text().trim() === 'Keep Both')!
    await keepBothBtn.trigger('click')

    expect(wrapper.text()).not.toContain(
      'Possible duplicate detected (96% match)',
    )
    expect(wrapper.text()).toContain('$91.55')
    expect(wrapper.text()).toContain('keep_both_confirmed')
  })

  it('Case 3 (Categories): auto-fixes Uber Eats, Bolt, IKEA and recalculates budgets on 1-click manual override', async () => {
    const wrapper = mount(App)

    await wrapper.find('#case-tab-categories').trigger('click')
    expect(wrapper.text()).toContain('U0056')
    expect(wrapper.text()).toContain('E00732')
    expect(wrapper.text()).toContain('E00733')
    expect(wrapper.text()).toContain('E00734')
    expect(wrapper.text()).toContain('AI updated')
    expect(wrapper.text()).toContain('$34.45') // Dining after AI fix

    // Override Uber Eats (E00732) category in 1 click from Dining to Groceries
    const select = wrapper.find('#cat-override-E00732')
    await select.setValue('Groceries')

    expect(wrapper.text()).toContain('$24.50') // Dining recalculated immediately
    expect(wrapper.text()).toContain('User override')
    expect(wrapper.text()).toContain('category_override')
  })

  it('Case 4 (Edge Case): shows quiet badge (no popup), keeps $9.00, and logs negative_feedback_logged', async () => {
    const wrapper = mount(App)

    await wrapper.find('#case-tab-edge-case').trigger('click')
    expect(wrapper.text()).toContain('$9.00')
    expect(wrapper.text()).toContain('2 similar charges')
    expect(wrapper.text()).not.toContain('Keep Both (Legitimate)')

    // Click quiet badge
    const quietBadge = wrapper
      .findAll('button')
      .find((b) => b.text().includes('2 similar charges'))!
    await quietBadge.trigger('click')

    expect(wrapper.text()).toContain('Keep Both (Legitimate)')

    // Confirm legitimate
    const keepLegitBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Keep Both (Legitimate)'))!
    await keepLegitBtn.trigger('click')

    expect(wrapper.text()).toContain('$9.00')
    expect(wrapper.text()).toContain('negative_feedback_logged')
  })

  it('Reset Demo restores state and mobile switcher toggles views cleanly', async () => {
    const wrapper = mount(App)

    await wrapper.find('#case-tab-edge-case').trigger('click')
    const quietBadge = wrapper
      .findAll('button')
      .find((b) => b.text().includes('2 similar charges'))!
    await quietBadge.trigger('click')
    const keepLegitBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Keep Both (Legitimate)'))!
    await keepLegitBtn.trigger('click')
    expect(wrapper.text()).toContain('negative_feedback_logged')

    // Click Reset Demo
    const resetBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Reset Demo'))!
    await resetBtn.trigger('click')

    expect(wrapper.text()).not.toContain('negative_feedback_logged')
    expect(wrapper.text()).toContain('2 similar charges')

    // Toggle mobile view switcher to Inspector
    const mobileInspectorBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Test Cases / Inspector'))!
    await mobileInspectorBtn.trigger('click')
    expect(mobileInspectorBtn.attributes('aria-pressed')).toBe('true')
  })

  it('Comparison Mode: table is always open, header has no duplicate variant buttons, Before mode isolates merges, and all 3 new test cases work', async () => {
    const wrapper = mount(App)

    // Comparison table is always open by default (no hide/show toggle)
    expect(wrapper.find('table').exists()).toBe(true)
    expect(wrapper.text()).toContain('PASS (0.76% of Net Rev)')
    expect(wrapper.text()).toContain('PASS (2.51% of Net Rev)')
    expect(wrapper.text()).toContain('EXCEEDS 10% CAP (16.60% of Net Rev)')

    // Dynamic unit economics rows: per-user cost, 5,223-user fleet cost, and break-even lift
    expect(wrapper.text()).toContain('$0.0045')
    expect(wrapper.text()).toContain('$0.0645/mo')
    expect(wrapper.text()).toContain('$23.50')
    expect(wrapper.text()).toContain('+0.015 p.p.')
    expect(wrapper.text()).toContain('$0.1530')
    expect(wrapper.text()).toContain('$0.2130/mo')
    expect(wrapper.text()).toContain('$799.12')
    expect(wrapper.text()).toContain('$1,112.50/mo')
    expect(wrapper.text()).toContain('+0.52 p.p.')
    expect(wrapper.text()).toContain('$1.3500')
    expect(wrapper.text()).toContain('$1.4100/mo')
    expect(wrapper.text()).toContain('$7,051.05')
    expect(wrapper.text()).toContain('$7,364.43/mo')
    expect(wrapper.text()).toContain('+5.46 p.p.')

    // No duplicate "AI Data Guardian" button in header
    const headerGuardianButtons = wrapper
      .find('header')
      .findAll('button')
      .filter((b) => b.text().trim() === 'AI Data Guardian')
    expect(headerGuardianButtons).toHaveLength(1)

    // Only Guardian cases (5) are shown in tablist when Guardian variant is active
    const visibleTabs = wrapper.findAll('[role="tab"]')
    expect(visibleTabs).toHaveLength(5)

    // Test Case A (AI Data Guardian Combined)
    await wrapper.find('#case-tab-comp-guardian').trigger('click')
    expect(wrapper.text()).toContain('New Comparison Case')
    expect(wrapper.text()).toContain(
      'Bank sync delayed (38h). Weekly AI Insights are paused until data is up to date.',
    )
    expect(wrapper.text()).toContain(
      'Possible duplicate: Starbucks $5.40 (10:12 & 10:19)',
    )
    expect(wrapper.text()).toContain('Categorized AMZN Mktp as Shopping')
    expect(wrapper.text()).toContain('$52.80')

    // Merge Starbucks duplicate (-$5.40 -> $47.40), check Before mode isolation ($52.80), then Undo
    const mergeBtn = wrapper
      .findAll('button')
      .find((b) => b.text().trim() === 'Merge Duplicate')!
    await mergeBtn.trigger('click')
    expect(wrapper.text()).toContain('$47.40')

    const beforeBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Current Pocket'))!
    await beforeBtn.trigger('click')
    expect(wrapper.text()).toContain('$52.80')

    const withGuardianBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('With Guardian'))!
    await withGuardianBtn.trigger('click')
    expect(wrapper.text()).toContain('$47.40')

    // Undo via Persistent Undo button in Inspector log
    const persistentUndoBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Persistent Undo Merge'))!
    await persistentUndoBtn.trigger('click')
    expect(wrapper.text()).toContain('$52.80')

    // Test Case B (Daily AI Coach — Lite) via Variant Switcher
    await wrapper.find('#variant-btn-coach-lite').trigger('click')
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(1)
    expect(wrapper.text()).toContain(
      'Amazing discipline! You spent $0.00 on Groceries this week — 100% under your $150 budget. Keep it up!',
    )
    expect(wrapper.text()).toContain('27% error rate on incomplete data')
    expect(wrapper.text()).toContain('$0.0051')

    const thumbsDownLite = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Wrong amount'))!
    await thumbsDownLite.trigger('click')
    expect(wrapper.text()).toContain('thumbs_down sent')

    // Test Case C (Daily AI Coach — Pro) via Variant Switcher
    await wrapper.find('#variant-btn-coach-pro').trigger('click')
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(1)
    expect(wrapper.text()).toContain(
      'Your Fitness spending spiked +100% to $290.00 this month due to two $145 Equinox charges.',
    )
    expect(wrapper.text()).toContain('Garbage In, Garbage Out')
    expect(wrapper.text()).toContain('16.60% of net revenue — Exceeds 10% AI Budget Cap')
    expect(wrapper.text()).toContain('$0.0450')
    expect(wrapper.text()).toContain('Budget Violation · 16.60% > 10% Cap')
  })
})
