import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SupervisionHelpGuide from '../SupervisionHelpGuide.vue'

const globalStubs = {
  stubs: {
    RouterLink: { template: '<a><slot /></a>' }
  }
}

describe('SupervisionHelpGuide', () => {
  it('renders the banner with all 12 sections open by default', async () => {
    const wrapper = mount(SupervisionHelpGuide, { global: globalStubs })
    await flushPromises()

    expect(wrapper.text()).toContain('Guide de Performance Oracle')
    expect(wrapper.text()).toContain('12/12 sections ouvertes')
    expect(wrapper.findAll('section.gsec')).toHaveLength(12)
    expect(wrapper.findAll('button.toc-btn')).toHaveLength(12)
    expect(wrapper.findAll('.gbody').every((body) => body.isVisible())).toBe(true)
  })

  it('ports static maquette content into every section family', async () => {
    const wrapper = mount(SupervisionHelpGuide, { global: globalStubs })
    await flushPromises()
    const text = wrapper.text()

    // glossary terms, sql blocks, checklist, faq — all from the maquette port
    expect(text).toContain('SGA (System Global Area)')
    expect(text).toContain('SHOW PARAMETER sga_target')
    expect(text).toContain('Vérifications Quotidiennes (5 min)')
    expect(text).toContain('Questions Fréquentes')
    expect(wrapper.findAll('.sql-block').length).toBeGreaterThanOrEqual(20)
    expect(wrapper.findAll('.faq-item')).toHaveLength(10)
    expect(wrapper.findAll('.gcheck-row')).toHaveLength(18)
    expect(wrapper.findAll('.gterm-card')).toHaveLength(12)
  })

  it('collapses a section from its header and updates the open count', async () => {
    const wrapper = mount(SupervisionHelpGuide, { global: globalStubs })
    await flushPromises()

    const firstHead = wrapper.find('section.gsec .gsec-head')
    await firstHead.trigger('click')

    expect(wrapper.find('section.gsec .gbody').isVisible()).toBe(false)
    expect(wrapper.text()).toContain('11/12 sections ouvertes')
  })

  it('toggles every section with the header action', async () => {
    const wrapper = mount(SupervisionHelpGuide, { global: globalStubs })
    await flushPromises()

    await wrapper.find('.guide-toggle-all').trigger('click')
    expect(wrapper.text()).toContain('0/12 sections ouvertes')
    expect(wrapper.text()).toContain('Tout ouvrir')

    await wrapper.find('.guide-toggle-all').trigger('click')
    expect(wrapper.text()).toContain('12/12 sections ouvertes')
    expect(wrapper.text()).toContain('Tout fermer')
  })

  it('renders the banner title from the title prop', async () => {
    const wrapper = mount(SupervisionHelpGuide, {
      global: globalStubs,
      props: { title: "Guide de Gestion de l'Espace Oracle" }
    })
    await flushPromises()

    expect(wrapper.find('.guide-banner-text h2').text()).toBe("Guide de Gestion de l'Espace Oracle")
  })

  it('keeps the default banner title when no title prop is passed', async () => {
    const wrapper = mount(SupervisionHelpGuide, { global: globalStubs })
    await flushPromises()

    expect(wrapper.find('.guide-banner-text h2').text()).toBe('Guide de Performance Oracle')
  })

  it('accepts the capacity domain and keeps the 12-section guide structure', async () => {
    const wrapper = mount(SupervisionHelpGuide, {
      global: globalStubs,
      props: { domain: 'capacity', title: "Guide de Gestion de l'Espace Oracle" }
    })
    await flushPromises()

    expect(wrapper.text()).toContain("Guide de Gestion de l'Espace Oracle")
    expect(wrapper.findAll('section.gsec')).toHaveLength(12)
    expect(wrapper.findAll('button.toc-btn')).toHaveLength(12)
    expect(wrapper.text()).toContain('12/12 sections ouvertes')
    expect(wrapper.findAll('.gbody').every((body) => body.isVisible())).toBe(true)
    // Capacity-specific ported content (UI_maquette/03_supervision_view5.htm)
    expect(wrapper.text()).toContain("Qu'est-ce que la Gestion de l'Espace Oracle ?")
    expect(wrapper.text()).toContain('Tablespace')
    expect(wrapper.text()).toContain('Autoextend (Extension Automatique)')
    expect(wrapper.text()).toContain('ORA-01653')
    expect(wrapper.findAll('.sql-block').length).toBeGreaterThanOrEqual(30)
  })

  it('collapses a capacity section from its header and updates the open count', async () => {
    const wrapper = mount(SupervisionHelpGuide, {
      global: globalStubs,
      props: { domain: 'capacity' }
    })
    await flushPromises()

    await wrapper.find('section.gsec .gsec-head').trigger('click')

    expect(wrapper.find('section.gsec .gbody').isVisible()).toBe(false)
    expect(wrapper.text()).toContain('11/12 sections ouvertes')
  })
})
