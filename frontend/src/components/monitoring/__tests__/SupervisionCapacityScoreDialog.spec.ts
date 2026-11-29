import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SupervisionCapacityScoreDialog from '../SupervisionCapacityScoreDialog.vue'

const globalStubs = {
  stubs: {
    RouterLink: { template: '<a><slot /></a>' },
    Dialog: {
      props: ['visible'],
      template: '<div v-if="visible" class="dialog-stub"><slot name="header" /><slot /></div>'
    }
  }
}

const details = [
  { name: 'SYSTEM', used_pct: 97.38, size_gb: 0.37, class: 'monitoring', penalty: 0.3 },
  { name: 'SYSAUX', used_pct: 90.96, size_gb: 0.99, class: 'monitoring', penalty: 0.8 },
  { name: 'UNDOTBS1', used_pct: 10.95, size_gb: 0.21, class: 'normal', penalty: 0 },
]

function makeWrapper(overrides: Record<string, unknown> = {}) {
  return mount(SupervisionCapacityScoreDialog, {
    props: {
      visible: true,
      score: 99,
      capped: false,
      criticalNames: [],
      breakdown: { critical: 0, monitoring: 2, attention: 0, good: 3 },
      details,
      ...overrides
    },
    global: globalStubs
  })
}

describe('SupervisionCapacityScoreDialog', () => {
  it('renders the title and the three Deynao tabs', async () => {
    const wrapper = makeWrapper()
    await flushPromises()
    expect(wrapper.text()).toContain('Comprendre le Score de Capacité')
    expect(wrapper.text()).toContain("Vue d'ensemble")
    expect(wrapper.text()).toContain('Calcul')
    expect(wrapper.text()).toContain('Actions')
  })

  it('renders the orange header band with its own close button', async () => {
    const wrapper = makeWrapper()
    await flushPromises()
    const head = wrapper.get('.csd-head')
    expect(head.text()).toContain('Comprendre le Score de Capacité')
    expect(head.get('.csd-close').attributes('aria-label')).toBe('Fermer')
  })

  it('shows the interpretation scale and points clés on the overview tab', async () => {
    const wrapper = makeWrapper()
    await flushPromises()
    expect(wrapper.text()).toContain("Qu'est-ce que le Score de Capacité ?")
    expect(wrapper.text()).toContain('Échelle d\'interprétation')
    expect(wrapper.text()).toContain('Gestion d\'espace optimale')
    expect(wrapper.text()).toContain('Points clés')
    expect(wrapper.text()).toContain('Aucune licence supplémentaire requise')
  })

  it('shows the capped verdict box only when the verdict is capped', async () => {
    const open = makeWrapper({ capped: true, criticalNames: ['SYSTEM'] })
    await flushPromises()
    expect(open.text()).toContain('Verdict plafonné')
    expect(open.text()).toContain('Tablespaces concernés : SYSTEM')

    const plain = makeWrapper({ capped: false })
    await flushPromises()
    expect(plain.text()).not.toContain('Verdict plafonné')
  })

  it('sums per-tablespace penalties in the calculation tab', async () => {
    const wrapper = makeWrapper()
    await flushPromises()
    await wrapper.findAll('.csd-tab')[1].trigger('click')
    const text = wrapper.text()
    expect(text).toContain('Score = 100 - (Pénalités totales)')
    expect(text).toContain('Barème de pénalités')
    expect(text).toContain('Calcul détaillé de VOTRE score')
    // monitoring total = 0.30 + 0.80 = 1.10; overall total = 1.10 (normal rows are 0)
    expect(text).toContain('1.10 pts')
    expect(text).toContain('SYSTEM (97%, 0.4 GB)')
    expect(text).toContain('Score = 100 - 1.10')
    expect(text).toContain('99%')
    expect(text).toContain('Excellent')
    expect(text).toContain('Répartition de vos tablespaces')
    expect(text).toContain('Surveillance')
  })

  it('lists the four action bands on the actions tab', async () => {
    const wrapper = makeWrapper()
    await flushPromises()
    await wrapper.findAll('.csd-tab')[2].trigger('click')
    const text = wrapper.text()
    expect(text).toContain('Que faire selon votre score ?')
    expect(text).toContain('Score Excellent (80-100)')
    expect(text).toContain('Score Bon (60-79)')
    expect(text).toContain('Score Attention (40-59)')
    expect(text).toContain('Score Critique (0-39)')
    expect(text).toContain("Pourquoi c'est critique ?")
  })

  it('renders the Deynao footer (source pill, licence note, Fermer)', async () => {
    const wrapper = makeWrapper()
    await flushPromises()
    const foot = wrapper.get('.csd-foot')
    expect(foot.get('.csd-source-pill').text()).toBe('Vues Oracle standard')
    expect(foot.get('.csd-source-note').text()).toBe('Aucune licence Diagnostics/Tuning Pack requise')
    expect(foot.get('.csd-foot-close').text()).toBe('Fermer')
  })
})
