import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SupervisionCapacityAnalysis from '../SupervisionCapacityAnalysis.vue'
import type { TspaceRow } from '@/utils/capacityFormat'

// Rows shaped exactly like SupervisionCapacity's `tablespaces` computed
// (payload spread + name/type/pct/size_mb/used_mb/free_mb/auto/state).
const rows: TspaceRow[] = [
  {
    name: 'TEMP', type: 'Temporaire', pct: 99.7, size_mb: 17490, used_mb: 17438, free_mb: 52,
    auto: 'YES', state: 'ok', used_pct: 99.7, space_remaining_mb: null, can_grow: null
  },
  {
    name: 'SYSAUX', type: 'Système', pct: 87.3, size_mb: 960, used_mb: 837.94, free_mb: 122.06,
    auto: 'YES', state: 'watch', used_pct: 87.3, space_remaining_mb: 33554432, can_grow: true
  },
  {
    name: 'SYSTEM', type: 'Système', pct: 99.2, size_mb: 370, used_mb: 367.06, free_mb: 2.94,
    auto: 'YES', state: 'crit', used_pct: 99.2, space_remaining_mb: 33554432, can_grow: true
  },
  {
    name: 'UNDOTBS1', type: 'Système', pct: 16.4, size_mb: 210, used_mb: 34.44, free_mb: 175.56,
    auto: 'YES', state: 'ok', used_pct: 16.4, space_remaining_mb: 33554432, can_grow: true
  },
  {
    name: 'USERS', type: 'Utilisateur', pct: 0, size_mb: 170, used_mb: 0, free_mb: 170,
    auto: 'YES', state: 'ok', used_pct: 0, space_remaining_mb: 33554432, can_grow: true
  }
]

function makeWrapper(overrides: { hasReal?: boolean; tablespaces?: TspaceRow[] } = {}) {
  return mount(SupervisionCapacityAnalysis, {
    props: {
      hasReal: overrides.hasReal ?? true,
      tablespaces: overrides.tablespaces ?? rows
    }
  })
}

/** Collapse template line breaks so sentence assertions stay stable. */
function flat(wrapper: ReturnType<typeof makeWrapper>): string {
  return wrapper.text().replace(/\s+/g, ' ')
}

describe('SupervisionCapacityAnalysis', () => {
  it('renders the two cards of the maquette', () => {
    const wrapper = makeWrapper()
    const cards = wrapper.findAll('article.content-card')
    expect(cards).toHaveLength(2)
    expect(cards[0].text()).toContain("Répartition de l'espace")
    expect(cards[1].text()).toContain('Analyse de croissance')
    expect(wrapper.find('h3 i.pi-chart-pie').exists()).toBe(true)
    expect(wrapper.find('h3 i.pi-chart-line').exists()).toBe(true)
  })

  it('groups tablespaces by type with the maquette figures', () => {
    const wrapper = makeWrapper()
    const groups = wrapper.findAll('.type-card')
    expect(groups).toHaveLength(2)

    const system = groups[0]
    expect(system.classes()).toContain('system')
    expect(system.text()).toContain('Espace système')
    expect(system.text()).toContain('18.24 GB')
    expect(system.text()).toContain('sur 18.58 GB')
    expect(system.text()).toContain('98.1% utilisé')
    expect(system.find('.bar-fill').classes()).toContain('hot')

    const user = groups[1]
    expect(user.classes()).toContain('user')
    expect(user.text()).toContain('Espace utilisateur')
    expect(user.text()).toContain('0.00 MB')
    expect(user.text()).toContain('sur 170.00 MB')
    expect(user.text()).toContain('0.0% utilisé')
    expect(user.find('.bar-fill').classes()).toContain('ok')
  })

  it('lists the top 10 by size with the legend and tone bars', () => {
    const wrapper = makeWrapper()

    expect(wrapper.findAll('.legend span').map((s) => s.text())).toEqual([
      'Critique',
      'Surveillance',
      'Attention',
      'Normal',
      'TEMP (normal à 100%)'
    ])

    const names = wrapper.findAll('.top-row .tn').map((el) => el.text())
    expect(names).toEqual(['TEMP', 'SYSAUX', 'SYSTEM', 'UNDOTBS1', 'USERS'])

    const sizes = wrapper.findAll('.top-row .tv').map((el) => el.text())
    expect(sizes).toEqual([
      '17.03 / 17.08 GB',
      '837.94 / 960.00 MB',
      '367.06 / 370.00 MB',
      '34.44 / 210.00 MB',
      '0.00 / 170.00 MB'
    ])

    expect(wrapper.findAll('.top-row .rank').map((el) => el.text())).toEqual([
      '#1', '#2', '#3', '#4', '#5'
    ])

    const tones = wrapper
      .findAll('.top-row .bar-fill')
      .map((el) => el.classes().find((c) => c !== 'bar-fill'))
    expect(tones).toEqual(['temp', 'mon', 'mon', 'ok', 'ok'])
  })

  it('lists the tablespaces to watch with autoextend and the global recommendation', () => {
    const wrapper = makeWrapper()
    const text = flat(wrapper)

    expect(text).toContain('Tablespaces à surveiller (autoextend actif) (2)')
    const cards = wrapper.findAll('.watch-card')
    expect(cards).toHaveLength(2)
    expect(cards[0].text()).toContain('SYSTEM')
    expect(cards[0].text()).toContain('99.2%')
    expect(cards[1].text()).toContain('SYSAUX')
    expect(cards[1].text()).toContain('87.3%')
    expect(wrapper.findAll('.pill.auto')).toHaveLength(2)
    expect(wrapper.findAll('.pill.auto')[0].text()).toBe('✓ Autoextend actif')

    // The MAXSIZE margin comes from the payload (space_remaining_mb); the value
    // itself is locale formatted, so only the sentence is asserted here.
    const note = wrapper.find('.watch-note').text()
    expect(note).not.toContain('—')
    expect(note).toContain(
      "encore disponible grâce à l'autoextend. Surveiller la croissance et planifier une extension future."
    )
    expect(text).toContain(
      "2 tablespace(s) en surveillance : autoextend actif et marge disponible. L'échéancier détaillé par tablespace est dans l'onglet Recommandations."
    )
    expect(wrapper.find('.reco-box').exists()).toBe(true)
  })

  it('renders the TEMP block with the explanatory note', () => {
    const wrapper = makeWrapper()
    const text = flat(wrapper)

    expect(text).toContain('Tablespaces temporaires (TEMP)')
    expect(text).toContain(
      'Les tablespaces TEMP se vident automatiquement après utilisation.'
    )
    expect(wrapper.findAll('.temp-row')).toHaveLength(1)
    expect(wrapper.find('.temp-row').text()).toContain('- 99.7% (normal pour TEMP)')
  })

  it('shows the empty state when no collection is available', () => {
    const wrapper = makeWrapper({ hasReal: false })
    expect(wrapper.find('article').exists()).toBe(false)
    expect(wrapper.text()).toContain('Aucune donnée collectée.')
  })

  it('degrades to empty states when no tablespace row exists', () => {
    const wrapper = makeWrapper({ tablespaces: [] })
    expect(wrapper.findAll('article.content-card')).toHaveLength(2)
    expect(wrapper.findAll('.type-card')).toHaveLength(2)
    expect(wrapper.text()).toContain('Aucun tablespace collecté.')
    expect(wrapper.text()).toContain('Aucun tablespace en seuil de surveillance.')
    expect(wrapper.text()).toContain('Aucun tablespace temporaire.')
    expect(wrapper.find('.reco-box').exists()).toBe(false)
    expect(wrapper.text()).toContain('Tablespaces à surveiller (autoextend actif) (0)')
  })
})
