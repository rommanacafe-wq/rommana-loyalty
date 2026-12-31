'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LayoutDashboard, Gift, ClipboardList, Coffee, History, Megaphone, ScanLine, User, LogOut } from 'lucide-react'
import { disablePush } from '@/lib/native-app'
import { cn } from '@/lib/utils'
import { RommanaRound } from '@/components/rommana-round'


interface NavHeaderProps {
  userName?: string
  isStaff?: boolean
  canAnnounce?: boolean
  canOrder?: boolean
}

export function NavHeader({ userName, isStaff, canAnnounce, canOrder }: NavHeaderProps) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const navLinks = [
    { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
    ...(canOrder ? [{ href: '/order', label: 'Order', icon: Coffee }] : []),
    { href: '/rewards', label: 'Rewards', icon: Gift },
    { href: '/history', label: 'History', icon: History },
  ]

  async function handleSignOut() {
    // Stop this customer's notifications on this phone.
    await disablePush().catch(() => {})
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <Link href="/dashboard" className="flex items-center gap-2">
            {/* Logo Section */}
          <div className="flex items-center gap-3">
  <div className="rounded-xl bg-[#620B0B] p-2 shadow-sm">
    <RommanaRound size={40} variant="bare" />
  </div>
</div>
            <span className="font-serif font-semibold text-lg hidden sm:inline tracking-wide">Rommana</span>
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    'flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                    pathname === link.href
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {/* Mobile nav */}
          <nav className="flex md:hidden items-center gap-0.5">
            {navLinks.map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    'flex min-w-13 flex-col items-center justify-center gap-0.5 rounded-md px-1.5 py-1 text-xs font-medium transition-colors',
                    pathname === link.href
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {link.label}
                </Link>
              )
            })}
          </nav>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                <User className="h-5 w-5" />
                <span className="sr-only">User menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {userName && (
                <>
                  <div className="px-2 py-1.5 text-sm font-medium">{userName}</div>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem asChild>
                <Link href="/profile" className="cursor-pointer">
                  <User className="mr-2 h-4 w-4" />
                  Profile
                </Link>
              </DropdownMenuItem>
              {canAnnounce && (
                <DropdownMenuItem asChild>
                  <Link href="/staff/announcements" className="cursor-pointer">
                    <Megaphone className="mr-2 h-4 w-4" />
                    Send an announcement
                  </Link>
                </DropdownMenuItem>
              )}
              {isStaff && (
                <DropdownMenuItem asChild>
                  <Link href="/staff/orders" className="cursor-pointer">
                    <ClipboardList className="mr-2 h-4 w-4" />
                    Pickup orders
                  </Link>
                </DropdownMenuItem>
              )}
              {isStaff && (
                <DropdownMenuItem asChild>
                  <Link href="/staff" className="cursor-pointer">
                    <ScanLine className="mr-2 h-4 w-4" />
                    Staff scanner
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer text-destructive">
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
