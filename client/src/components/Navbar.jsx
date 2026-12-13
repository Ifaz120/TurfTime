import { canManageTurfs, isAdmin } from '@turftime/shared'
import { CalendarCheck, LogOut, UserRound } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import Logo from '@/components/Logo'
import ThemeToggle from '@/components/ThemeToggle'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/AuthContext'
import { useMe } from '@/lib/useMe'
import { cn } from '@/lib/utils'

const links = [
  { to: '/', label: 'Home' },
  { to: '/turfs', label: 'Turfs' },
  { to: '/rules', label: 'Rules & FAQ' },
]

function navClass({ isActive }) {
  return cn(
    'press rounded-full px-3.5 py-2 text-sm font-semibold whitespace-nowrap',
    isActive
      ? 'bg-primary text-primary-foreground'
      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
  )
}

export default function Navbar({ theme, onToggleTheme }) {
  const { user, loading, logout } = useAuth()
  const { me } = useMe()
  const navigate = useNavigate()

  async function handleLogout() {
    try {
      navigate('/')
      await logout()
      toast.success('Logged out')
    } catch {
      toast.error('Could not log out. Please try again.')
    }
  }

  const name = user?.displayName || user?.email || ''

  function renderAccount() {
    if (loading) return <Skeleton className="size-9 rounded-full" />

    if (!user) {
      return (
        <>
          <Button asChild variant="ghost" className="press">
            <Link to="/login">Log in</Link>
          </Button>
          <Button asChild className="press">
            <Link to="/signup">Sign up</Link>
          </Button>
        </>
      )
    }

    return (
      <DropdownMenu>
        <DropdownMenuTrigger className="press flex items-center gap-2 rounded-full p-1 hover:bg-muted sm:pr-3">
          <Avatar>
            <AvatarImage src={user.photoURL || undefined} alt="" />
            <AvatarFallback className="bg-primary font-bold text-primary-foreground">
              {name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="hidden max-w-32 truncate text-sm font-semibold sm:block">{name}</span>
          <span className="sr-only">Open account menu</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/my-bookings')}>
            <CalendarCheck /> My Bookings
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate('/profile')}>
            <UserRound /> Profile
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={handleLogout}>
            <LogOut /> Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  // Shown only to Admins and Turf owners; the server still checks the role on every dashboard request
  const visibleLinks = canManageTurfs(me)
    ? [...links, { to: '/admin', label: isAdmin(me) ? 'Admin' : 'Dashboard' }]
    : links

  const navLinks = visibleLinks.map((link) => (
    <NavLink key={link.to} to={link.to} end={link.to === '/'} className={navClass}>
      {link.label}
    </NavLink>
  ))

  return (
    <header className="material sticky top-0 z-40 shadow-[0_1px_12px_rgb(0_0_0/0.07)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link to="/" className="press rounded-full">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden gap-1 md:flex">
          {navLinks}
        </nav>
        <div className="flex items-center gap-1">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          {renderAccount()}
        </div>
      </div>
      <nav aria-label="Main" className="flex justify-center gap-1 px-4 pb-2 md:hidden">
        {navLinks}
      </nav>
    </header>
  )
}
