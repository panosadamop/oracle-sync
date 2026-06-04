import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Table2, Wand2, Clock, ScrollText, Database } from 'lucide-react'
import { cn } from '@/lib/utils'

const nav = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/mappings', icon: Table2, label: 'Table Mappings' },
  { to: '/transformations', icon: Wand2, label: 'Transformations' },
  { to: '/scheduler', icon: Clock, label: 'Scheduler' },
  { to: '/logs', icon: ScrollText, label: 'Logs' },
]

export default function Sidebar() {
  return (
    <aside className="flex w-56 flex-col border-r bg-card">
      <div className="flex items-center gap-2 px-4 py-5 border-b">
        <Database className="h-5 w-5 text-primary" />
        <span className="font-semibold text-sm">Oracle Sync</span>
        <span className="text-xs text-muted-foreground ml-auto">12→19</span>
      </div>
      <nav className="flex-1 py-3 space-y-1 px-2">
        {nav.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="px-4 py-3 border-t">
        <p className="text-xs text-muted-foreground">Oracle Sync Manager v1.0</p>
      </div>
    </aside>
  )
}
