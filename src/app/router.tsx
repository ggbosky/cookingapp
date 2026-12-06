import { lazy, Suspense, type ReactNode } from 'react'
import { createHashRouter, Navigate, Outlet, useRouteError, Link } from 'react-router'
import { AppShell, GlobalLayer } from '@/components/layout/AppShell'
import { useLoaded, useSettings } from '@/data/store'
import { Spinner } from '@/components/ui'
import { t } from '@/i18n'

const Dashboard = lazy(() => import('@/features/dashboard/Dashboard'))
const Onboarding = lazy(() => import('@/features/onboarding/Onboarding'))
const Assistant = lazy(() => import('@/features/assistant/Assistant'))
const RecipeStudio = lazy(() => import('@/features/studio/RecipeStudio'))
const RecipeLibrary = lazy(() => import('@/features/recipes/RecipeLibrary'))
const RecipeDetail = lazy(() => import('@/features/recipes/RecipeDetail'))
const RecipeEditor = lazy(() => import('@/features/recipes/RecipeEditor'))
const CookingMode = lazy(() => import('@/features/recipes/CookingMode'))
const ReelList = lazy(() => import('@/features/reels/ReelList'))
const ReelWorkspace = lazy(() => import('@/features/reels/ReelWorkspace'))
const HookLab = lazy(() => import('@/features/reels/HookLab'))
const PublishStudio = lazy(() => import('@/features/reels/PublishStudio'))
const StylingStudio = lazy(() => import('@/features/reels/StylingStudio'))
const FilmingMode = lazy(() => import('@/features/filming/FilmingMode'))
const VideoStudio = lazy(() => import('@/features/video/VideoStudio'))
const VideoEditor = lazy(() => import('@/features/video/VideoEditor'))
const Planner = lazy(() => import('@/features/planner/Planner'))
const Inspiration = lazy(() => import('@/features/inspiration/Inspiration'))
const MediaLibrary = lazy(() => import('@/features/media/MediaLibrary'))
const Shopping = lazy(() => import('@/features/shopping/Shopping'))
const Pantry = lazy(() => import('@/features/pantry/Pantry'))
const Analytics = lazy(() => import('@/features/analytics/Analytics'))
const Experiments = lazy(() => import('@/features/experiments/Experiments'))
const Collaborations = lazy(() => import('@/features/collaborations/Collaborations'))
const MediaKit = lazy(() => import('@/features/collaborations/MediaKit'))
const Settings = lazy(() => import('@/features/settings/Settings'))

function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-muted">
      <Spinner className="size-5" />
    </div>
  )
}

const page = (node: ReactNode) => <Suspense fallback={<Loading />}>{node}</Suspense>

/** Redirects first-time users to onboarding once settings have loaded. */

function Gate() {
  const loaded = useLoaded('settings')
  const profile = useSettings('profile')
  if (!loaded) return <Loading />
  if (!profile.onboardingCompleted) return <Navigate to="/onboarding" replace />
  return <AppShell />
}

function Fullscreen() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
      <GlobalLayer />
    </>
  )
}

function RouteError() {
  const err = useRouteError() as any
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-8 text-center">
      <div className="max-w-[460px]">
        <div className="eyebrow mb-2">{t('Error')}</div>
        <h1 className="display text-[38px]">{t('This page hit a problem.')}</h1>
        <p className="mt-2 text-[13.5px] text-muted">{String(err?.message ?? err?.statusText ?? t('Unknown error'))}</p>
        <p className="mt-1 text-[12.5px] text-muted">{t('Your data is stored locally and has not been affected.')}</p>
        <Link to="/" className="mt-5 inline-flex h-10 items-center rounded-full bg-ink px-5 font-meta text-[13px] font-semibold text-paper">{t('Back to dashboard')}</Link>
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-8 text-center">
      <div>
        <div className="eyebrow mb-2">404</div>
        <h1 className="display text-[40px]">{t('Nothing cooking here.')}</h1>
        <p className="mt-2 text-[13.5px] text-muted">{t('The page you are looking for doesn’t exist or was deleted.')}</p>
        <Link to="/" className="mt-5 inline-flex h-10 items-center rounded-full bg-ink px-5 font-meta text-[13px] font-semibold text-paper">{t('Go to dashboard')}</Link>
      </div>
    </div>
  )
}

export const router = createHashRouter([
  {
    errorElement: <RouteError />,
    children: [
      { path: '/onboarding', element: <Fullscreen />, children: [{ index: true, element: <Onboarding /> }] },
      {
        element: <Fullscreen />,
        children: [
          { path: '/filming/:id', element: <FilmingMode /> },
          { path: '/cook/:id', element: <CookingMode /> },
          { path: '/collaborations/media-kit', element: <MediaKit /> },
        ],
      },
      {
        path: '/',
        element: <Gate />,
        children: [
          { index: true, element: page(<Dashboard />) },
          { path: 'assistant', element: page(<Assistant />) },
          { path: 'studio', element: page(<RecipeStudio />) },
          { path: 'recipes', element: page(<RecipeLibrary />) },
          { path: 'recipes/new', element: page(<RecipeEditor />) },
          { path: 'recipes/:id', element: page(<RecipeDetail />) },
          { path: 'recipes/:id/edit', element: page(<RecipeEditor />) },
          { path: 'reels', element: page(<ReelList />) },
          { path: 'reels/hooks', element: page(<HookLab />) },
          { path: 'reels/publish', element: page(<PublishStudio />) },
          { path: 'reels/styling', element: page(<StylingStudio />) },
          { path: 'reels/:id', element: page(<ReelWorkspace />) },
          { path: 'video', element: page(<VideoStudio />) },
          { path: 'video/:id', element: page(<VideoEditor />) },
          { path: 'planner', element: page(<Planner />) },
          { path: 'inspiration', element: page(<Inspiration />) },
          { path: 'media', element: page(<MediaLibrary />) },
          { path: 'shopping', element: page(<Shopping />) },
          { path: 'pantry', element: page(<Pantry />) },
          { path: 'analytics', element: page(<Analytics />) },
          { path: 'experiments', element: page(<Experiments />) },
          { path: 'collaborations', element: page(<Collaborations />) },
          { path: 'settings', element: page(<Settings />) },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
])
