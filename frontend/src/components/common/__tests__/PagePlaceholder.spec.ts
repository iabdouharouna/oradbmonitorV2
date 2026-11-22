import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => {
      const map: Record<string, string> = {
        'common.loading': 'Loading',
        'common.error': 'Error',
        'common.placeholder': 'Placeholder',
        'common.comingSoon': 'Coming soon',
      }
      return map[key] ?? key
    },
  }),
}))

import PagePlaceholder from '@/components/common/PagePlaceholder.vue'

describe('PagePlaceholder', () => {
  it('renders loading state', () => {
    const wrapper = mount(PagePlaceholder, {
      props: { state: 'loading', title: 'Supervision', description: 'Desc' },
    })
    expect(wrapper.text()).toContain('Loading')
  })

  it('renders error state with message', () => {
    const wrapper = mount(PagePlaceholder, {
      props: { state: 'error', title: 'Supervision', errorMessage: 'Boom' },
    })
    expect(wrapper.text()).toContain('Error')
    expect(wrapper.text()).toContain('Boom')
  })

  it('renders empty state', () => {
    const wrapper = mount(PagePlaceholder, {
      props: { state: 'empty', title: 'Supervision' },
    })
    expect(wrapper.text()).toContain('Coming soon')
  })
})
