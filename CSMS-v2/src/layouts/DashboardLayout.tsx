// Provides the shared dashboard shell, sidebar, and sign-out control.
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Outlet } from 'react-router-dom'
import { CalendarDays, ChevronRight, LogOut } from 'lucide-react'
import Sidebar, { type NavItem } from '../components/navigation/Sidebar'
import { useAuth } from '../hooks/useAuth'

/** Slim icon rail on every screen size. Mouse: hover widens it. Touch: the first tap widens it (showing the
 *  labels), the next tap picks a tab; tapping anywhere else folds it back. It floats over the page, so the content never jumps. */
// Receives the role label, navigation items, and optional toggle; returns the dashboard shell.
export default function DashboardLayout({
  roleLabel,
  nav,
  showSidebarToggle = false,
}: {
  roleLabel: string
  nav: NavItem[]
  showSidebarToggle?: boolean
}) {
  const { profile, session, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const rail = useRef<HTMLElement>(null)
  const pointer = useRef<string>('mouse')
  // Checks whether the last pointer input came from a touch screen or pen.
  const touch = () => pointer.current === 'touch' || pointer.current === 'pen'

  useEffect(() => {
    if (!open) return
    // Receives a pointer event and closes the rail when the click is outside it.
    const away = (e: PointerEvent) => {
      if (!rail.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  // Collapsed rail + finger: just open it, don't follow the link yet.
  // Receives a click and opens the collapsed rail before following a touch link.
  const onClickCapture = (e: MouseEvent) => {
    const target = e.target
    const toggleClicked =
      target instanceof Element && target.closest('[data-sidebar-toggle]')
    if (!open && touch() && !toggleClicked) {
      e.preventDefault()
      e.stopPropagation()
      setOpen(true)
    }
  }

  return (
    <div className="min-h-screen print:min-h-0">
      <aside
        ref={rail}
        onPointerDownCapture={(e) => {
          pointer.current = e.pointerType
        }}
        onMouseEnter={() => {
          if (!touch()) setOpen(true)
        }}
        onMouseLeave={() => {
          if (!touch()) setOpen(false)
        }}
        onClickCapture={onClickCapture}
        className={`no-print fixed inset-y-0 left-0 z-40 flex flex-col overflow-hidden bg-navy-900 text-white shadow-xl transition-[width] duration-200 ${open ? 'w-64' : 'w-16'}`}
      >
        <div className="relative flex items-center gap-4 whitespace-nowrap px-[22px] py-5">
          <CalendarDays className="h-5 w-5 shrink-0 text-teal-400" />
          <div
            className={`transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`}
          >
            <div className="text-sm font-semibold leading-tight">
              Class Schedule
            </div>
            <div className="text-xs text-navy-100">{roleLabel}</div>
          </div>
          {showSidebarToggle && (
            <button
              type="button"
              data-sidebar-toggle
              onClick={() => setOpen((value) => !value)}
              aria-label={open ? 'Collapse sidebar' : 'Expand sidebar'}
              aria-expanded={open}
              className="absolute right-0 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-navy-100 transition hover:bg-navy-700"
            >
              <ChevronRight
                className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <Sidebar
            items={nav}
            expanded={open}
            onNavigate={() => {
              if (touch()) setOpen(false)
            }}
          />
        </div>

        <div className="border-t border-navy-700 px-2 py-3 text-xs text-navy-100">
          <div
            className={`mb-2 whitespace-nowrap px-[14px] transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`}
          >
            <div className="truncate font-medium text-white">
              {profile?.full_name || session?.user.email}
            </div>
            <div className="truncate">{session?.user.email}</div>
          </div>
          <button
            onClick={signOut}
            title="Sign out"
            aria-label="Sign out"
            className="flex w-full items-center gap-4 whitespace-nowrap rounded-lg px-[14px] py-2.5 text-sm font-medium text-navy-100 hover:bg-navy-700"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span
              className={`transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`}
            >
              Sign out
            </span>
          </button>
        </div>
      </aside>

      <div className="min-w-0 pl-16 print:pl-0">
        <main className="p-4 md:p-8 print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
