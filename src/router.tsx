import { createBrowserRouter, isRouteErrorResponse, Link, useRouteError, type RouteObject } from 'react-router'

import { Layout } from './components/Layout'
import { AgentPage } from './pages/AgentPage'
import { ApplicationDetailPage } from './pages/ApplicationDetailPage'
import { ApplicationsPage } from './pages/ApplicationsPage'
import { AssistantPage } from './pages/AssistantPage'
import { DashboardPage } from './pages/DashboardPage'
import { InterviewDetailPage } from './pages/InterviewDetailPage'
import { InterviewsPage } from './pages/InterviewsPage'
import { JobDetailPage } from './pages/JobDetailPage'
import { JobsPage } from './pages/JobsPage'
import { MatchDetailPage } from './pages/MatchDetailPage'
import { MatchesPage } from './pages/MatchesPage'
import { ResumeDetailPage } from './pages/ResumeDetailPage'
import { ResumesPage } from './pages/ResumesPage'

function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <Link to="/" className="mt-4 inline-block text-indigo-700 underline">
        Back to the dashboard
      </Link>
    </div>
  )
}

/** Shown if a page crashes while rendering, instead of a blank screen. */
function RouteError() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error instanceof Error ? error.message : 'Unknown error'
  return (
    <div role="alert" className="mx-auto max-w-xl py-16 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-sm text-slate-600">{message}</p>
      <Link to="/" className="mt-4 inline-block text-indigo-700 underline">
        Back to the dashboard
      </Link>
    </div>
  )
}

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/resumes', element: <ResumesPage /> },
      { path: '/resumes/:resumeId', element: <ResumeDetailPage /> },
      { path: '/jobs', element: <JobsPage /> },
      { path: '/jobs/:jobId', element: <JobDetailPage /> },
      { path: '/matches', element: <MatchesPage /> },
      { path: '/matches/:matchId', element: <MatchDetailPage /> },
      { path: '/assistant', element: <AssistantPage /> },
      { path: '/agent', element: <AgentPage /> },
      { path: '/applications', element: <ApplicationsPage /> },
      { path: '/applications/:applicationId', element: <ApplicationDetailPage /> },
      { path: '/interviews', element: <InterviewsPage /> },
      { path: '/interviews/:interviewId', element: <InterviewDetailPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]

export const createRouter = () => createBrowserRouter(routes)
