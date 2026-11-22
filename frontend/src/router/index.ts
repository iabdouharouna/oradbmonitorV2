import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import AppLayout from '@/layouts/AppLayout.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import { authGuard } from './guards'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    component: AuthLayout,
    children: [
      {
        path: '',
        name: 'login',
        component: () => import('@/views/LoginView.vue'),
        meta: { titleKey: 'auth.loginTitle', public: true }
      }
    ]
  },
  {
    path: '/',
    component: AppLayout,
    children: [
      { path: '', redirect: { name: 'supervision' } },
      {
        path: 'supervision',
        name: 'supervision',
        component: () => import('@/views/SupervisionView.vue'),
        meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true }
      },
      {
        path: 'supervision/:targetId/collect',
        name: 'supervision-collect',
        component: () => import('@/views/SupervisionCollectView.vue'),
        meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true }
      },
      {
        path: 'supervision/:targetId/overview',
        name: 'supervision-overview',
        component: () => import('@/views/SupervisionOverviewView.vue'),
        meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true }
      },
      {
        path: 'supervision/:targetId/performance',
        name: 'supervision-performance',
        component: () => import('@/views/SupervisionPerformanceView.vue'),
        meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true }
      },
      { path: 'supervision/:targetId/capacity', name: 'supervision-capacity', component: () => import('@/views/SupervisionCapacityView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/processes', name: 'supervision-processes', component: () => import('@/views/SupervisionProcessesView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/logging', name: 'supervision-logging', component: () => import('@/views/SupervisionLoggingView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/waits', name: 'supervision-waits', component: () => import('@/views/SupervisionWaitsView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/locks', name: 'supervision-locks', component: () => import('@/views/SupervisionLocksView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/jobs', name: 'supervision-jobs', component: () => import('@/views/SupervisionJobsView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/files', name: 'supervision-files', component: () => import('@/views/SupervisionFilesView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/objects', name: 'supervision-objects', component: () => import('@/views/SupervisionObjectsView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/backups', name: 'supervision-backups', component: () => import('@/views/SupervisionBackupsView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/oracle-alerts', name: 'supervision-oracle-alerts', component: () => import('@/views/SupervisionOracleAlertsView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/security', name: 'supervision-security', component: () => import('@/views/SupervisionSecurityView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/licences', name: 'supervision-licences', component: () => import('@/views/SupervisionLicencesView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      { path: 'supervision/:targetId/recommendations', name: 'supervision-recommendations', component: () => import('@/views/SupervisionRecommendationsView.vue'), meta: { titleKey: 'nav.supervision', requiresAuth: true, hideAppHeader: true, hideAppSidebar: true, fullBleed: true } },
      {
        path: 'alerts-history',
        name: 'alerts-history',
        component: () => import('@/views/AlertsHistoryView.vue'),
        meta: { titleKey: 'nav.alertsHistory', requiresAuth: true, hideAppHeader: true }
      },
      {
        path: 'alert-log-analysis',
        name: 'alert-log-analysis',
        component: () => import('@/views/AlertLogAnalysisView.vue'),
        meta: { titleKey: 'nav.alertLog', requiresAuth: true, hideAppHeader: true }
      },
      {
        path: 'documentation',
        name: 'documentation',
        component: () => import('@/views/DocumentationView.vue'),
        meta: { titleKey: 'nav.documentation', requiresAuth: true, hideAppHeader: true }
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/views/SettingsView.vue'),
        meta: { titleKey: 'nav.settings', requiresAuth: true, hideAppHeader: true }
      },
      {
        path: 'users',
        name: 'users',
        component: () => import('@/views/UsersView.vue'),
        meta: { titleKey: 'nav.users', requiresAuth: true, hideAppHeader: true }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { title: '404', public: true }
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})

router.beforeEach(async (to) => authGuard(to))

export default router
