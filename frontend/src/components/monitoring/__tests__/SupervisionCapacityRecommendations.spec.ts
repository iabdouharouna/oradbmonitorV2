import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SupervisionCapacityRecommendations from '../SupervisionCapacityRecommendations.vue'
import { buildCapacityRecommendations } from '@/utils/capacityRecos'
import type { TspaceRow } from '@/utils/capacityFormat'

interface RowOpts {
  auto?: string
  remaining?: number
  canGrow?: boolean
}

/** Pane row fixture — `null` margin/growth mirrors the collector's TEMP rows. */
function row(name: string, pct: number, opts: RowOpts = {}): TspaceRow {
  return {
    name,
    type: 'Utilisateur',
    pct,
    size_mb: 1024,
    used_mb: 0,
    free_mb: 1024,
    auto: opts.auto ?? 'YES',
    state: pct >= 95 ? 'crit' : pct >= 85 ? 'watch' : 'ok',
    space_remaining_mb: opts.remaining ?? null,
    can_grow: opts.canGrow ?? null,
  }
}

function mountPane(tablespaces: TspaceRow[], hasReal = true) {
  return mount(SupervisionCapacityRecommendations, { props: { hasReal, tablespaces } })
}

describe('buildCapacityRecommendations (Deynao capacity_score port)', () => {
  it('never recommends TEMP tablespaces', () => {
    expect(buildCapacityRecommendations([row('TEMP', 99), row('TEMP2', 100)])).toEqual([])
  })

  it('returns nothing for tablespaces classified as normal', () => {
    expect(buildCapacityRecommendations([row('USERS', 50), row('UNDOTBS1', 10)])).toEqual([])
  })

  it('flags SYSTEM at 97% as the saturated MEDIUM case', () => {
    const [reco] = buildCapacityRecommendations([row('SYSTEM', 97, { remaining: 33_554_000, canGrow: true })])

    expect(reco.priority).toBe('MEDIUM')
    expect(reco.type).toBe('tablespace')
    expect(reco.tablespace_name).toBe('SYSTEM')
    expect(reco.title).toBe('Tablespace système SYSTEM saturé à 97%')
    expect(reco.title_fr).toBe(reco.title)
    expect(reco.title_en).toBe('System tablespace SYSTEM saturated at 97%')
    expect(reco.description).toContain('Le tablespace système SYSTEM est à 97%.')
    expect(reco.description).toContain('GB restants')
    expect(reco.description_en).toContain('GB remaining')
    expect(reco.action).toContain('dès que possible')
    expect(reco.action_en).toContain('as soon as possible')
  })

  it('flags SYSAUX at 84% as the high-risk MEDIUM case', () => {
    const [reco] = buildCapacityRecommendations([row('SYSAUX', 84, { remaining: 5000, canGrow: true })])

    expect(reco.priority).toBe('MEDIUM')
    expect(reco.title).toBe('Tablespace système SYSAUX à 84% — situation à haut risque')
    expect(reco.title_en).toBe('System tablespace SYSAUX at 84% — high-risk situation')
    expect(reco.description).toContain("L'autoextend est actif")
    expect(reco.action).toContain('24-48h')
  })

  it('raises HIGH when a critical tablespace has no autoextend', () => {
    const [reco] = buildCapacityRecommendations([row('USERS', 90, { auto: 'NO', remaining: 0, canGrow: false })])

    expect(reco.priority).toBe('HIGH')
    expect(reco.title).toBe('Activer autoextend ou étendre USERS (sans autoextend)')
    expect(reco.title_en).toBe('Enable autoextend or extend USERS (no autoextend)')
    expect(reco.description).toContain('ORA-01653')
    expect(reco.action).toContain('validation espace disque requise')
  })

  it('recommends watching a protected tablespace with autoextend', () => {
    const [reco] = buildCapacityRecommendations([row('USERS', 90, { remaining: 5000, canGrow: true })])

    // 90% sits in the attention band (80 < pct <= 90) → preventive priority.
    expect(reco.priority).toBe('LOW')
    expect(reco.title).toBe('Surveiller USERS (autoextend activé)')
    expect(reco.title_en).toBe('Monitor USERS (autoextend enabled)')
    expect(reco.description).toContain("GB grâce à l'autoextend")
    expect(reco.action).toBe('Surveiller la croissance et planifier une extension future')
  })

  it('raises MEDIUM for a protected tablespace above 90%', () => {
    const [reco] = buildCapacityRecommendations([row('USERS', 91, { remaining: 20_480, canGrow: true })])

    expect(reco.priority).toBe('MEDIUM')
    expect(reco.title).toBe('Surveiller USERS (autoextend activé)')
  })

  it('sorts HIGH before MEDIUM before LOW', () => {
    const recos = buildCapacityRecommendations([
      row('USERS', 84, { remaining: 20_480, canGrow: true }),
      row('APP', 90, { auto: 'NO', remaining: 0, canGrow: false }),
      row('SYSTEM', 97, { remaining: 33_554_000, canGrow: true }),
    ])

    expect(recos.map((r) => r.priority)).toEqual(['HIGH', 'MEDIUM', 'LOW'])
  })

  it('embeds the tablespace name in the shared SQL script', () => {
    const [reco] = buildCapacityRecommendations([row('USERS', 90, { auto: 'NO', remaining: 0, canGrow: false })])

    expect(reco.sql_script).toContain("WHERE tablespace_name = 'USERS';")
    expect(reco.sql_script).toContain('AUTOEXTEND ON NEXT 100M MAXSIZE 20G;')
    expect(reco.sql_script).toContain('AUTOEXTEND ON NEXT 100M MAXSIZE UNLIMITED;')
    expect(reco.sql_script.split('-- Option').length - 1).toBe(2)
  })
})

describe('SupervisionCapacityRecommendations', () => {
  const rows: TspaceRow[] = [
    row('SYSTEM', 97, { remaining: 33_554_000, canGrow: true }),
    row('SYSAUX', 84, { remaining: 5000, canGrow: true }),
    row('USERS', 90, { auto: 'NO', remaining: 0, canGrow: false }),
    row('TEMP', 99),
    row('UNDOTBS1', 10),
  ]

  it('asks for a collection when there is no real data', () => {
    const wrapper = mountPane([], false)

    expect(wrapper.text()).toContain('Collectez les métriques de capacité pour générer des recommandations.')
    expect(wrapper.find('.cr-summary').exists()).toBe(false)
  })

  it('renders the maquette analysis block with the three counters', () => {
    const wrapper = mountPane(rows)
    const text = wrapper.text()

    expect(text).toContain('Analyse de vos 5 tablespaces')
    expect(text).toContain('actions urgentes')
    expect(text).toContain('surveillances')
    expect(text).toContain('préventives')
    expect(text).toContain('Situation critique. 1 tablespace(s) nécessitent une action urgente.')
    expect(wrapper.findAll('.cr-counter')).toHaveLength(3)
  })

  it('renders the recommendation groups with priority badges', () => {
    const wrapper = mountPane(rows)
    const text = wrapper.text()

    expect(text).toContain('Actions urgentes')
    expect(text).toContain('Surveillance renforcée (avec autoextend actif)')
    expect(text).not.toContain('Veille préventive')
    expect(text).toContain('Activer autoextend ou étendre USERS (sans autoextend)')
    expect(text).toContain('Tablespace système SYSTEM saturé à 97%')
    expect(text).toContain('Urgent')
    expect(text).toContain('Autoextend désactivé')
    expect(text).toContain("Plan d'action :")
    expect(text).toContain('Plan de surveillance :')
    expect(text).toContain("Pour plus d'informations sur la gestion de l'espace")
    expect(wrapper.findAll('.cr-item')).toHaveLength(3)
  })

  it('toggles the Pourquoi / SQL detail panel', async () => {
    const wrapper = mountPane(rows)

    expect(wrapper.text()).not.toContain('dba_data_files')
    expect(wrapper.text()).not.toContain('ORA-01653')

    const button = wrapper.find('button.cr-script-btn')
    expect(button.exists()).toBe(true)
    expect(button.text()).toContain('Voir les détails (Pourquoi, Conséquences, SQL)')

    await button.trigger('click')
    expect(wrapper.text()).toContain('Pourquoi')
    expect(wrapper.text()).toContain('ORA-01653')
    expect(wrapper.text()).toContain('dba_data_files')

    await wrapper.find('button.cr-script-btn').trigger('click')
    expect(wrapper.text()).not.toContain('dba_data_files')
  })

  it('shows the "no immediate action" state when nothing needs attention', () => {
    const wrapper = mountPane([row('USERS', 40), row('TEMP', 99)])
    const text = wrapper.text()

    expect(text).toContain("Pas d'action immédiate détectée")
    expect(text).toContain('Analyse de vos 2 tablespaces')
    expect(text).toContain('Situation sous contrôle. Aucune action requise sur les tablespaces.')
    expect(wrapper.findAll('.cr-group')).toHaveLength(0)
  })
})
