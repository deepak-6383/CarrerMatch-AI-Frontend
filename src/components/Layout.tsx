import { NavLink, Outlet } from 'react-router'

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/resumes', label: 'Resumes' },
  { to: '/jobs', label: 'Job descriptions' },
  { to: '/matches', label: 'Matches' },
  { to: '/assistant', label: 'Career assistant' },
  { to: '/agent', label: 'Career agent' },
  { to: '/applications', label: 'Applications' },
  { to: '/interviews', label: 'Interview prep' },
]

export function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 md:flex">
      <aside className="border-b border-slate-200 bg-white md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="px-5 py-4">
          <p className="text-lg font-bold text-indigo-700">CareerMatch AI</p>
          <p className="text-xs text-slate-500">Resume analysis &amp; job matching</p>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
