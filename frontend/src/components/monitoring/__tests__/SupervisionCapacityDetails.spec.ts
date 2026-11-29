import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SupervisionCapacityDetails from '../SupervisionCapacityDetails.vue'
import type { TspaceRow } from '@/utils/capacityFormat'

// Fixture mirrors the maquette capture (03_supervision_view2.htm): same five
// tablespaces, same usage tiers, same autoextend margins.
const rows: TspaceRow[] = [
  { name: 'TEMP', type: 'Temporaire', pct: 99.72, size_mb: 17489.92, used_mb: 17438.72, free_mb: 51.2, auto: 'YES', state: 'crit', space_remaining_mb: 15282.28, can_grow: true },
  { name: 'SYSTEM', type: 'Système', pct: 99.21, size_mb: 370, used_mb: 367.06, free_mb: 2.94, auto: 'YES', state: 'crit', space_remaining_mb: 33554321.92, can_grow: true },
  { name: 'SYSAUX', type: 'Système', pct: 87.29, size_mb: 960, used_mb: 837.94, free_mb: 122.06, auto: 'YES', state: 'watch', space_remaining_mb: 33553717.76, can_grow: true },
  { name: 'UNDOTBS1', type: 'Système', pct: 16.4, size_mb: 210, used_mb: 34.44, free_mb: 175.56, auto: 'YES', state: 'ok', space_remaining_mb: 33554421.76, can_grow: true },
  { name: 'USERS', type: 'Utilisateur', pct: 0, size_mb: 170, used_mb: 0, free_mb: 170, auto: 'YES', state: 'ok', space_remaining_mb: 33554484.22, can_grow: true }
]

const summary = { total: 19210.92, used: 18678.16 }

function makeWrapper(overrides: Record<string, unknown> = {}) {
  return mount(SupervisionCapacityDetails, {
    props: { hasReal: true, summary, tablespaces: rows, ...overrides }
  })
}

describe('SupervisionCapacityDetails', () => {
  it('renders the maquette header, counter and toolbar', () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    const text = wrapper.text()

    // Assert
    expect(text).toContain('Tous les tablespaces')
    expect(wrapper.find('.count-pill').text()).toBe('5 / 5')
    expect(wrapper.find('input').attributes('placeholder')).toBe('Rechercher')
    expect(wrapper.find('label[for="critical-filter-toggle"]').text()).toBe('Critiques uniquement')
    expect(wrapper.find('#critical-filter-toggle').attributes('role')).toBe('switch')
    expect(wrapper.find('#critical-filter-toggle').attributes('aria-checked')).toBe('false')
  })

  it('renders the seven maquette columns in order', () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    const headers = wrapper.findAll('thead th').map((th) => th.text().trim())

    // Assert
    expect(headers).toEqual(['Tablespace', 'Type', 'Utilisation', 'Alloué', 'Utilisé', 'Libre', 'Extension auto'])
    expect(wrapper.find('thead th .th-tip').attributes('title')).toBe(
      'Tablespaces avec extension automatique activée'
    )
  })

  it('renders one row per tablespace, sorted by utilisation descending', () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    const names = wrapper.findAll('tbody tr.clickable').map((tr) => tr.find('.col-name').text())
    const badges = wrapper.findAll('.type-badge').map((b) => b.text())

    // Assert
    expect(names).toEqual(['TEMP', 'SYSTEM', 'SYSAUX', 'UNDOTBS1', 'USERS'])
    expect(badges).toEqual(['Temporaire', 'Système', 'Système', 'Système', 'Utilisateur'])
    expect(wrapper.findAll('thead th')[2].find('i').classes()).toContain('pi-chevron-down')
  })

  it('paints the usage tiers of the maquette (TEMP blue, elevated orange, healthy green)', () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    const tones = wrapper.findAll('.bar-fill').map((el) => el.classes().join(' '))

    // Assert
    expect(tones[0]).toContain('blue')
    expect(tones[1]).toContain('orange')
    expect(tones[2]).toContain('orange')
    expect(tones[3]).toContain('green')
    expect(tones[4]).toContain('green')
  })

  it('shows the autoextend tooltip wording and the growth badge', () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    const cells = wrapper.findAll('.auto-cell')
    const systemTitle = cells[1].attributes('title') ?? ''
    const usersTitle = cells[4].attributes('title') ?? ''

    // Assert
    expect(systemTitle).toContain('✓ Extension auto Activée')
    expect(systemTitle).toContain('Croissance disponible:')
    expect(systemTitle).toContain('Statut: Surveillance - >10GB')
    expect(usersTitle).toContain('Statut: Normal')
    expect(cells[1].find('.auto-badge').classes()).toContain('on')
    expect(cells[1].find('i').classes()).toContain('pi-plus-circle')
  })

  it('renders the maquette footer counts and totals', () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    const foot = wrapper.find('.table-foot').text()

    // Assert
    expect(foot).toContain('Affichage de 5 sur 5 tablespaces')
    expect(foot).toContain('Total alloué:')
    expect(foot).toContain('Total utilisé:')
  })

  it('emits select with the clicked tablespace', async () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    await wrapper.findAll('tbody tr.clickable')[1].trigger('click')

    // Assert
    const emitted = wrapper.emitted('select')
    expect(emitted).toHaveLength(1)
    expect((emitted?.[0]?.[0] as TspaceRow).name).toBe('SYSTEM')
  })

  it('filters to critical tablespaces when the switch is on', async () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    await wrapper.find('#critical-filter-toggle').trigger('click')

    // Assert
    expect(wrapper.find('#critical-filter-toggle').attributes('aria-checked')).toBe('true')
    const names = wrapper.findAll('tbody tr.clickable').map((tr) => tr.find('.col-name').text())
    expect(names).toEqual(['TEMP', 'SYSTEM', 'SYSAUX'])
    expect(wrapper.find('.count-pill').text()).toBe('3 / 5')
    expect(wrapper.find('.table-foot').text()).toContain('Affichage de 3 sur 5 tablespaces')
  })

  it('filters rows by search text and reports an empty result', async () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    await wrapper.find('input').setValue('sysaux')

    // Assert
    expect(wrapper.findAll('tbody tr.clickable')).toHaveLength(1)
    expect(wrapper.find('.count-pill').text()).toBe('1 / 5')

    await wrapper.find('input').setValue('zzz')
    expect(wrapper.findAll('tbody tr.clickable')).toHaveLength(0)
    expect(wrapper.text()).toContain('Aucun tablespace ne correspond à la recherche.')
    expect(wrapper.find('.table-foot').text()).toContain('Affichage de 0 sur 5 tablespaces')
  })

  it('re-sorts when a sortable header is clicked', async () => {
    // Arrange
    const wrapper = makeWrapper()

    // Act
    await wrapper.findAll('thead th')[0].find('button').trigger('click')

    // Assert
    expect(wrapper.findAll('thead th')[0].find('i').classes()).toContain('pi-chevron-up')
    expect(wrapper.findAll('thead th')[2].find('i').exists()).toBe(false)
    const names = wrapper.findAll('tbody tr.clickable').map((tr) => tr.find('.col-name').text())
    expect(names).toEqual(['SYSAUX', 'SYSTEM', 'TEMP', 'UNDOTBS1', 'USERS'])
  })

  it('falls back to the empty state when nothing was collected', () => {
    // Arrange
    const wrapper = makeWrapper({ hasReal: false, tablespaces: [] })

    // Act
    const text = wrapper.text()

    // Assert
    expect(text).toContain('Aucune donnée collectée.')
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.find('.toolbar').exists()).toBe(false)
  })
})
