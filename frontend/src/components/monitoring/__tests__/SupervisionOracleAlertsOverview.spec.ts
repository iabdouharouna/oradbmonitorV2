import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SupervisionOracleAlertsOverview from '@/components/monitoring/SupervisionOracleAlertsOverview.vue'

// Fixtures : seuils du contrat (message_level ≤1 critique, =2 avertissement).
const alerts = [
  {
    originating_timestamp: '2026-11-29 10:00:00',
    message_type: 'ORA-01653',
    message_level: 1,
    message_text: 'ORA-01653: unable to extend table EMPLOYEES by 1024 in tablespace',
    host_id: 'host1', host_address: '127.0.0.1', component_id: 'adrci'
  },
  {
    originating_timestamp: '2026-11-29 09:00:00',
    message_type: 'DIAG-LONG',
    message_level: 3,
    message_text: 'Warning: setting deprecated parameter SQL_TRACE',
    host_id: 'host1', host_address: '127.0.0.1', component_id: 'adrci'
  },
  {
    originating_timestamp: '2026-11-29 08:00:00',
    message_type: 'DIAG-LONG',
    message_level: 2,
    message_text: 'Warning: setting deprecated parameter SQL_TRACE',
    host_id: 'host1', host_address: '127.0.0.1', component_id: 'adrci'
  }
]

function mountOverview(list: unknown[] = alerts, hasReal = true) {
  return mount(SupervisionOracleAlertsOverview, {
    props: { hasReal, alerts: list as Array<Record<string, any>>, windowHours: 24 },
    // Teleport stubbed : le contenu modal reste dans l'arbre du wrapper.
    global: { stubs: { teleport: true } }
  })
}

describe('SupervisionOracleAlertsOverview — carte Alertes récentes', () => {
  beforeEach(() => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
  })

  it('renders the {shown}/{total} badge with the Deynao tooltip', async () => {
    const wrapper = mountOverview()
    const badge = wrapper.get('.recent-badge')
    // Inventaire groupé : ORA unique + SQL_TRACE partagé →2 alertes uniques.
    expect(badge.text()).toBe('2/2')
    expect(badge.attributes('title')).toBe('2 dernières sur 2 enregistrements chargés')
  })

  it('groups identical alerts and tints the unique rows by severity', async () => {
    const wrapper = mountOverview()
    const rows = wrapper.findAll('.pi-alert')
    // Les2 occurrences « SQL_TRACE » ne forment qu'une entrée d'inventaire.
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('ORA-01653')
    expect(rows[0].classes()).toContain('sev-critical')
    expect(rows[1].classes()).toContain('sev-info')
    // Chip dérivé (JVe) : ORA extrait du message → rouge ; « parameter » →
    // QVe CONFIG (system_event) → bleu.
    expect(rows[0].get('.pi-code-chip').classes()).toContain('c-red')
    expect(rows[0].get('.pi-code-chip').text()).toBe('ORA-01653')
    expect(rows[1].get('.pi-code-chip').classes()).toContain('c-blue')
    expect(rows[1].get('.pi-code-chip').text()).toBe('CONFIG')
  })

  it('caps the inventory at 10 rows with the {min(n,10)}/{n} badge', async () => {
    const many = Array.from({ length: 15 }, (_, i) => ({
      ...alerts[1],
      message_text: `Message distinct numero ${i} sans code Oracle`,
      originating_timestamp: `2026-11-29 ${String(10 - Math.floor(i / 2)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}:00`
    }))
    const wrapper = mountOverview(many)
    expect(wrapper.findAll('.pi-alert')).toHaveLength(10)
    expect(wrapper.get('.recent-badge').text()).toBe('10/15')
  })

  it('shows « Aucune alerte récente » when the payload has no rows', async () => {
    const wrapper = mountOverview([])
    expect(wrapper.find('.pi-list').exists()).toBe(false)
    expect(wrapper.get('.pi-empty').text()).toBe('Aucune alerte récente')
    expect(wrapper.get('.recent-badge').text()).toBe('0/0')
  })

  it('opens the detail modal on row click and closes it with « Fermer »', async () => {
    const wrapper = mountOverview()
    expect(wrapper.find('.alrt-overlay').exists()).toBe(false)

    await wrapper.findAll('.pi-alert')[0].trigger('click')
    const dialog = wrapper.get('[role="dialog"]')
    expect(dialog.text()).toContain('ORA-01653') // code + message
    expect(dialog.text()).toContain('Critique')
    expect(dialog.text()).toContain('Détectée le 29/11/2026 10:00:00')
    expect(dialog.text()).toContain('Oracle ADR')
    expect(dialog.text()).toContain('1 occurrence brute')
    expect(dialog.text()).toContain('Source : V$DIAG_ALERT_EXT')
    expect(dialog.text()).toContain('Recommandation non disponible') // critique → actions
    expect(dialog.text()).toContain('Message original (alert.log)')

    await wrapper.get('.alrt-btn.primary').trigger('click')
    expect(wrapper.find('.alrt-overlay').exists()).toBe(false)
  })

  it('computes real frequency/occurrence bounds from grouped rows', async () => {
    const wrapper = mountOverview()
    // Ligne info « SQL_TRACE » partagée avec l'avertissement → fréquence2.
    await wrapper.findAll('.pi-alert')[1].trigger('click')
    const dialog = wrapper.get('[role="dialog"]')
    expect(dialog.text()).toContain('2 occurrences brutes')
    expect(dialog.text()).toContain('cette alerte unique apparaît 2 fois dans alert.log')
    expect(dialog.text()).toContain('Première occurrence')
    expect(dialog.text()).toContain('29/11/2026 08:00:00')
    expect(dialog.text()).toContain('29/11/2026 09:00:00')
    // Une alerte d'information n'a pas de section « Actions recommandées ».
    expect(dialog.text()).not.toContain('Actions recommandées')
  })

  it('copies the full report through the clipboard', async () => {
    const wrapper = mountOverview()
    await wrapper.findAll('.pi-alert')[0].trigger('click')
    await wrapper.get('.alrt-btn.outline').trigger('click')
    await flushPromises()
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1)
    const content = String(vi.mocked(navigator.clipboard.writeText).mock.calls[0][0])
    expect(content).toContain('Code: ORA-01653')
    expect(content).toContain('Niveau: Critique')
    expect(content).toContain('Origine: Oracle ADR')
    expect(content).toContain('Message:')
    expect(content).toContain('ORA-01653: unable to extend table')
  })

  it('keeps the documented no-data state', async () => {
    const wrapper = mountOverview([], false)
    expect(wrapper.text()).toContain('Aucune donnée collectée.')
    expect(wrapper.find('.alrt-overlay').exists()).toBe(false)
  })
})
