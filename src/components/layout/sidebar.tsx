'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  Award, BarChart3, Bell, Building2, CalendarDays, CalendarRange, Contact, Download, House, LayoutDashboard,
  LogOut, Menu, MessageCircle, MessageSquareText, Moon, Newspaper, QrCode, Search, Settings, ShieldCheck, Sparkles,
  Star, Sun, Ticket, Trophy, UserPlus, UsersRound, type LucideIcon,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/brand/logo';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/core/utils/utils';
import type { Feature } from '@/lib/settings';

type NavItem = { href: string; label: string; icon: LucideIcon; feature?: Feature };
type NavGroup = { label?: string; signedIn?: boolean; roles?: string[]; items: NavItem[] };

const GROUPS: NavGroup[] = [
  {
    items: [
      { href: '/home', label: 'Home', icon: House },
      { href: '/explore', label: 'Explore events', icon: CalendarDays },
      { href: '/search', label: 'Search', icon: Search },
    ],
  },
  {
    label: 'Organize',
    signedIn: true,
    roles: ['organizer', 'admin'],
    items: [
      { href: '/organizer', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/check-in-scanner', label: 'Check-in', icon: QrCode },
      { href: '/organizer/agenda', label: 'Sessions', icon: CalendarRange },
      { href: '/organizer/badges', label: 'Name badges', icon: Contact },
      { href: '/organizer/certificates', label: 'Send certificates', icon: Award },
      { href: '/organizer/feedback', label: 'Feedback', icon: MessageSquareText },
      { href: '/organizer/sponsors', label: 'Sponsors', icon: Building2 },
      { href: '/organizer/analytics', label: 'Analytics', icon: BarChart3 },
      { href: '/ai-tools', label: 'Writing help', icon: Sparkles },
      { href: '/export', label: 'Export data', icon: Download },
    ],
  },
  {
    label: 'Your events',
    signedIn: true,
    items: [
      { href: '/tickets', label: 'Tickets', icon: Ticket },
      { href: '/my-events', label: 'My events', icon: Star },
      { href: '/agenda', label: 'Agenda', icon: CalendarRange },
      { href: '/ai-recommendations', label: 'For you', icon: Sparkles, feature: 'aiRecommendations' },
      { href: '/certificates', label: 'Certificates', icon: Award },
    ],
  },
  {
    label: 'People',
    signedIn: true,
    items: [
      { href: '/feed', label: 'Feed', icon: Newspaper, feature: 'feedEnabled' },
      { href: '/community', label: 'Communities', icon: UsersRound, feature: 'feedEnabled' },
      { href: '/chat', label: 'Messages', icon: MessageCircle, feature: 'chatEnabled' },
      { href: '/networking', label: 'Networking', icon: UserPlus },
      { href: '/gamification', label: 'Points and badges', icon: Trophy, feature: 'gamificationEnabled' },
    ],
  },
  {
    label: 'Admin',
    signedIn: true,
    roles: ['admin'],
    items: [{ href: '/admin', label: 'Admin', icon: ShieldCheck }],
  },
];

const row = 'flex h-8 items-center gap-2.5 rounded-sm px-2 text-body-sm transition-colors';

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(row, active ? 'bg-accent font-medium text-notion-ink' : 'text-notion-ink-secondary hover:bg-notion-sunken hover:text-notion-ink')}
    >
      <item.icon className={cn('h-4 w-4 shrink-0', active ? 'text-brand' : 'text-notion-ink-faint')} strokeWidth={1.5} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === 'dark';
  return (
    <button type="button" onClick={() => setTheme(dark ? 'light' : 'dark')} className={cn(row, 'w-full text-notion-ink-secondary hover:bg-notion-sunken')}>
      {dark ? <Sun className="h-4 w-4 text-notion-ink-faint" strokeWidth={1.5} /> : <Moon className="h-4 w-4 text-notion-ink-faint" strokeWidth={1.5} />}
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  );
}

function SidebarContent({ features, onNavigate }: { features?: Partial<Record<Feature, boolean>>; onNavigate?: () => void }) {
  const { user, isAuthenticated, logout } = useAuth();
  const pathname = usePathname() ?? '';

  const groups = GROUPS.filter((g) => (!g.signedIn || isAuthenticated) && (!g.roles || (user && g.roles.includes(user.role))))
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.feature || features?.[i.feature] !== false) }));

  // The longest matching link wins, so /organizer/feedback does not also light up /organizer.
  const active = [...groups.flatMap((g) => g.items), { href: '/notifications' }, { href: '/settings' }]
    .map((i) => i.href)
    .filter((href) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <>
      <Link href="/" onClick={onNavigate} className="flex h-14 shrink-0 items-center px-4" aria-label="Eventra home">
        <Logo showText />
      </Link>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 pb-4">
        {groups.map((group, i) => (
          <div key={i} className={cn(i > 0 && 'mt-5')}>
            {group.label && <p className="px-2 pb-1 text-xs text-notion-ink-faint">{group.label}</p>}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink key={item.href} item={item} active={item.href === active} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-border p-2">
        {isAuthenticated && (
          <>
            <NavLink item={{ href: '/notifications', label: 'Notifications', icon: Bell }} active={active === '/notifications'} onNavigate={onNavigate} />
            <NavLink item={{ href: '/settings', label: 'Settings', icon: Settings }} active={active === '/settings'} onNavigate={onNavigate} />
          </>
        )}
        <ThemeButton />
        {isAuthenticated ? (
          <div className="flex items-center gap-2 px-2 pt-2">
            <Avatar className="h-7 w-7"><AvatarImage src={user?.image ?? undefined} alt="" /><AvatarFallback>{(user?.name || '?')[0].toUpperCase()}</AvatarFallback></Avatar>
            <Link href="/profile" onClick={onNavigate} className="min-w-0 flex-1 rounded-sm">
              <span className="block truncate text-caption font-medium text-notion-ink">{user?.name || 'Your profile'}</span>
              <span className="block truncate text-xs capitalize text-notion-ink-muted">{user?.role}</span>
            </Link>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Sign out" title="Sign out" onClick={() => logout()}>
              <LogOut strokeWidth={1.5} />
            </Button>
          </div>
        ) : (
          <div className="flex gap-2 p-1 pt-2">
            <Button asChild size="sm" className="flex-1"><Link href="/register">Sign up</Link></Button>
            <Button asChild size="sm" variant="outline" className="flex-1"><Link href="/login">Log in</Link></Button>
          </div>
        )}
      </div>
    </>
  );
}

export function Sidebar({ features }: { features?: Partial<Record<Feature, boolean>> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-card px-4 md:hidden print:hidden">
        <Link href="/" aria-label="Eventra home"><Logo showText /></Link>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu"><Menu className="!size-5" strokeWidth={1.5} /></Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex w-72 flex-col gap-0 bg-card p-0">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SidebarContent features={features} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-card md:flex print:hidden">
        <SidebarContent features={features} />
      </aside>
    </>
  );
}
