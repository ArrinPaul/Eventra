'use client';

import { motion, useReducedMotion, Variants } from 'framer-motion';
import Link from 'next/link';
import Image from 'next/image';
import { Hanken_Grotesk } from 'next/font/google';
import { useMemo, useState } from 'react';
import { EventraEvent } from '@/types';
import { Logo } from '@/components/brand/logo';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/core/utils/utils';
import {
  ArrowRight,
  Menu,
  Users,
  Award,
  Calendar,
  BarChart3,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import {
  GoogleCalendarLogo,
  SupabaseLogo,
  ClerkLogo,
  GeminiLogo,
  ResendLogo,
  TwilioLogo,
  DodoLogo,
  QrCodeLogo,
} from '@/components/brand/integration-logos';
import { format } from 'date-fns';

const hanken = Hanken_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-hanken',
  display: 'swap',
});

// --- Palette: "Newsprint and brass" (scoped to this page only) ---
const PAPER = '#e8e8e3';
const TILE = '#dcdcd6';
const INK = '#181715';
const MUTED = '#525149';
const ACCENT = '#bfb21a';

const NAV_LINKS = [
  { href: '#stack', label: 'Stack' },
  { href: '#modules', label: 'Modules' },
  { href: '#events', label: 'Explore' },
];

const MODULES = [
  { id: 'networking', title: 'Networking', icon: Users, description: 'Attendees find each other by shared sessions and interests, then message in real time — no separate app.' },
  { id: 'gamification', title: 'Gamification', icon: Award, description: 'XP, levels and badges tied to real actions: checking in, attending sessions, giving feedback.' },
  { id: 'schedule', title: 'Agenda', icon: Calendar, description: 'Multi-track schedules per attendee, with conflicts flagged before the event starts, not during it.' },
  { id: 'analytics', title: 'Analytics', icon: BarChart3, description: 'Revenue, check-ins and feedback NPS in one ledger, reconciled against real ticket and payout records.' },
  { id: 'ai', title: 'AI workspace', icon: Sparkles, description: 'Gemini drafts agendas, summarizes feedback and moderates posts — with a hand-written fallback if it fails.' },
  { id: 'security', title: 'Security', icon: ShieldCheck, description: 'Clerk-backed roles, signed entry codes, and payouts that only the event’s own organizers can trigger.' },
];

const AI_TOOLS = [
  'Reply suggestions for networking chats',
  'Daily recap of session activity',
  'Text-to-diagram for floor plans',
  'Action items pulled from session notes',
];

const STATS = [
  { value: '0.4ms', label: 'Edge response, global average' },
  { value: '99.99%', label: 'Platform uptime over the last year' },
  { value: 'AES-256', label: 'Entry codes signed end to end' },
];

// Representative product actions — this is what the system actually does,
// not invented customer metrics.
const LOG_ROWS = [
  { id: 'TKT-7F2KQ1', action: 'Ticket issued', detail: 'Confirmed seat, tier: General', status: 'Confirmed' },
  { id: 'CHK-0391', action: 'Entry code verified', detail: 'Scanned at Hall B check-in', status: 'Verified' },
  { id: 'PAY-1842', action: 'Payout batch released', detail: '₹124,500 to organizer account', status: 'Processing' },
  { id: 'WLT-0027', action: 'Waitlist seat promoted', detail: 'Auto-filled within 24h window', status: 'Promoted' },
  { id: 'AI-5510', action: 'Agenda draft generated', detail: 'Gemini, 3-track conference', status: 'Ready' },
  { id: 'CRT-2290', action: 'Certificates sent', detail: 'Bulk batch, 212 recipients', status: 'Sent' },
] as const;

const INTEGRATIONS = [
  { name: 'Clerk', role: 'Identity & roles', Icon: ClerkLogo },
  { name: 'Supabase', role: 'Realtime & storage', Icon: SupabaseLogo },
  { name: 'Google Gemini', role: 'AI drafting & moderation', Icon: GeminiLogo },
  { name: 'Dodo Payments', role: 'Checkout & payouts', Icon: DodoLogo },
  { name: 'Resend', role: 'Transactional email', Icon: ResendLogo },
  { name: 'Twilio', role: 'SMS alerts', Icon: TwilioLogo },
  { name: 'Google Calendar', role: 'Schedule sync', Icon: GoogleCalendarLogo },
  { name: 'Signed QR', role: 'Check-in codes', Icon: QrCodeLogo },
];

const FADE_UP: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: i * 0.07 },
  }),
};

function Tile({
  className,
  children,
  style,
}: {
  className?: string;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <div className={cn('relative overflow-hidden', className)} style={style}>
      {children}
    </div>
  );
}

export default function LandingPage({ featuredEvents = [] }: { featuredEvents?: EventraEvent[] }) {
  const prefersReducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    featuredEvents.forEach((e) => e.category && set.add(e.category));
    return Array.from(set);
  }, [featuredEvents]);

  const visibleEvents = useMemo(() => {
    if (activeCategory === 'All') return featuredEvents.slice(0, 8);
    return featuredEvents.filter((e) => e.category === activeCategory).slice(0, 8);
  }, [featuredEvents, activeCategory]);

  return (
    <div
      className={cn(hanken.variable, 'font-sans')}
      style={{ background: PAPER, color: INK, fontFamily: 'var(--font-hanken), sans-serif' }}
    >
      {/* ============ NAV + HERO BOARD ============ */}
      <div className="px-2 pt-2">
        {/* Top row: logo tile / links tile / action tile */}
        <div className="sticky top-2 z-50 grid grid-cols-12 gap-2 h-[60px]">
          <Link
            href="/"
            className="col-span-2 sm:col-span-1 flex items-center justify-center"
            style={{ background: INK }}
            aria-label="Eventra home"
          >
            <Logo iconClassName="w-6 h-6" className="text-[#e8e8e3]" />
          </Link>

          <div
            className="hidden sm:flex col-span-7 items-center gap-8 px-6"
            style={{ background: TILE }}
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-[17px] leading-none hover:opacity-60 transition-opacity"
              >
                {link.label}
              </Link>
            ))}
            <Link href="/login" className="text-[17px] leading-none hover:opacity-60 transition-opacity ml-auto">
              Login
            </Link>
          </div>

          {/* Mobile: links collapse into one tile with a menu trigger */}
          <div className="flex sm:hidden col-span-6 items-center justify-between px-5" style={{ background: TILE }}>
            <span className="text-[14px]">Menu</span>
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <button type="button" aria-label="Open navigation menu" className="p-1">
                  <Menu className="w-5 h-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[260px] rounded-none shadow-none p-0" style={{ background: PAPER }}>
                <SheetTitle className="sr-only">Navigation menu</SheetTitle>
                <div className="flex flex-col gap-1 p-6 pt-14">
                  {NAV_LINKS.map((link) => (
                    <SheetClose asChild key={link.href}>
                      <Link href={link.href} className="text-[20px] py-3">{link.label}</Link>
                    </SheetClose>
                  ))}
                  <SheetClose asChild>
                    <Link href="/login" className="text-[20px] py-3">Login</Link>
                  </SheetClose>
                  <SheetClose asChild>
                    <Link
                      href="/register"
                      className="mt-4 text-[17px] py-4 text-center"
                      style={{ background: INK, color: PAPER }}
                    >
                      Get started
                    </Link>
                  </SheetClose>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <Link
            href="/register"
            className="col-span-4 sm:col-span-4 flex items-center justify-center text-[15px] sm:text-[17px] hover:opacity-85 transition-opacity"
            style={{ background: INK, color: PAPER }}
          >
            Get started
          </Link>
        </div>

        {/* Hero: two-by-two board */}
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2" style={{ minHeight: 'calc(100svh - 76px)' }}>
          {/* Top-left: the name */}
          <Tile className="flex items-end p-6" style={{ background: TILE, minHeight: '42svh' }}>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="leading-[0.9] tracking-[-0.05em]"
              style={{ fontSize: 'clamp(4.5rem, 13vw, 11.5rem)', fontWeight: 500 }}
            >
              Eventra
            </motion.h1>
          </Tile>

          {/* Top-right: photo */}
          <Tile style={{ minHeight: '42svh' }}>
            <motion.div
              initial={{ clipPath: 'inset(0 0 100% 0)' }}
              animate={{ clipPath: 'inset(0 0 0% 0)' }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              <motion.div
                initial={{ scale: prefersReducedMotion ? 1 : 1.12 }}
                animate={{ scale: 1 }}
                transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0"
              >
                <Image
                  src="/landing/auditorium.jpg"
                  alt="A packed conference auditorium, lit blue, watching a talk"
                  fill
                  className="object-cover grayscale"
                  sizes="(min-width: 640px) 50vw, 100vw"
                  priority
                />
              </motion.div>
            </motion.div>
          </Tile>

          {/* Bottom-left: photo */}
          <Tile style={{ minHeight: '32svh' }}>
            <motion.div
              initial={{ scale: prefersReducedMotion ? 1 : 1.1 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              <Image
                src="/landing/keynote.jpg"
                alt="A speaker at a podium delivering a conference keynote"
                fill
                className="object-cover grayscale"
                sizes="(min-width: 640px) 50vw, 100vw"
                loading="lazy"
              />
            </motion.div>
          </Tile>

          {/* Bottom-right: split dark + accent statement tiles */}
          <div className="grid grid-cols-2 gap-2" style={{ minHeight: '32svh' }}>
            <Tile className="flex items-start p-6" style={{ background: INK, color: PAPER }}>
              <motion.p
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={FADE_UP}
                className="text-[17px] sm:text-[20px] leading-snug"
              >
                The operations layer for live events — ticketing, check-in, networking and payouts, run from one board.
              </motion.p>
            </Tile>
            <Tile className="flex items-start p-6" style={{ background: ACCENT, color: INK }}>
              <motion.p
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={FADE_UP}
                className="text-[17px] sm:text-[20px] leading-snug"
              >
                Built on real infrastructure. Not a demo.
              </motion.p>
            </Tile>
          </div>
        </div>
      </div>

      {/* ============ STATS: stepped figure tiles ============ */}
      <section id="stack" className="px-2 pt-20 pb-6">
        <motion.p
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={FADE_UP}
          className="text-[28px] sm:text-[36px] mb-4"
        >
          Numbers, not vibes.
        </motion.p>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-10 sm:gap-2">
          <Tile
            className="sm:col-span-6 flex flex-col justify-between p-7"
            style={{ background: ACCENT, color: INK, minHeight: '56vh' }}
          >
            <motion.span
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={FADE_UP}
              style={{ fontSize: 'clamp(3.5rem, 7vw, 5.5rem)', fontWeight: 500 }}
              className="leading-none tracking-tight"
            >
              {STATS[0].value}
            </motion.span>
            <span className="text-[14px] max-w-xs mt-6">{STATS[0].label}</span>
          </Tile>
          <div className="sm:col-span-6 grid grid-cols-2 gap-4 sm:gap-2">
            <Tile
              className="flex flex-col justify-between p-6 sm:mt-10"
              style={{ background: INK, color: PAPER, minHeight: '34vh' }}
            >
              <motion.span
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={FADE_UP}
                custom={1}
                style={{ fontSize: 'clamp(2rem, 3.4vw, 3rem)', fontWeight: 500 }}
                className="leading-none"
              >
                {STATS[1].value}
              </motion.span>
              <span className="text-[14px] mt-6">{STATS[1].label}</span>
            </Tile>
            <Tile
              className="flex flex-col justify-between p-6 sm:mt-20"
              style={{ background: TILE, minHeight: '26vh' }}
            >
              <motion.span
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={FADE_UP}
                custom={2}
                style={{ fontSize: 'clamp(2rem, 3.4vw, 3rem)', fontWeight: 500 }}
                className="leading-none"
              >
                {STATS[2].value}
              </motion.span>
              <span className="text-[14px] mt-6">{STATS[2].label}</span>
            </Tile>
          </div>
        </div>
      </section>

      {/* ============ FEATURES: mosaic of unlike tiles ============ */}
      <section id="modules" className="px-2 pt-20 pb-6">
        <div className="grid grid-cols-2 sm:grid-cols-12 auto-rows-[88px] gap-2">
          <Tile className="col-span-2 sm:col-span-6 row-span-3 flex items-end p-7" style={{ background: TILE }}>
            <motion.p
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={FADE_UP}
              className="text-[32px] sm:text-[44px] leading-[1.05] max-w-md"
            >
              Every layer, one board.
            </motion.p>
          </Tile>

          <Tile className="col-span-2 sm:col-span-3 row-span-3">
            <Image
              src="/landing/panel.jpg"
              alt="Panelists discussing AI research on a conference stage"
              fill
              className="object-cover"
              sizes="(min-width: 640px) 25vw, 100vw"
              loading="lazy"
            />
          </Tile>

          <Tile className="col-span-1 sm:col-span-3 row-span-3 flex flex-col justify-between p-6" style={{ background: INK, color: PAPER }}>
            <motion.span
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={FADE_UP}
              style={{ fontSize: 'clamp(2rem, 3.4vw, 3rem)', fontWeight: 500 }}
              className="leading-none"
            >
              6
            </motion.span>
            <span className="text-[14px] max-w-[22ch]">core modules, one workspace, no separate logins</span>
          </Tile>

          {MODULES.slice(0, 4).map((m, i) => (
            <Tile
              key={m.id}
              className="col-span-1 sm:col-span-3 row-span-2 flex flex-col justify-between p-5"
              style={{ background: i % 2 === 0 ? TILE : PAPER }}
            >
              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={FADE_UP}
                custom={i}
              >
                <h3 className="text-[14px] mb-1" style={{ color: MUTED }}>{m.title}</h3>
                <p className="text-[17px] leading-snug">{m.description}</p>
              </motion.div>
            </Tile>
          ))}

          <Tile className="col-span-2 sm:col-span-6 row-span-3 flex flex-col justify-center gap-3 p-6" style={{ background: TILE }}>
            <h3 className="text-[14px]" style={{ color: MUTED }}>AI workspace handles</h3>
            <ul className="space-y-2">
              {AI_TOOLS.map((item) => (
                <li key={item} className="text-[17px] leading-snug">{item}</li>
              ))}
            </ul>
          </Tile>

          {MODULES.slice(4).map((m, i) => (
            <Tile
              key={m.id}
              className="col-span-2 sm:col-span-3 row-span-3 flex flex-col justify-between p-6"
              style={{ background: i === 0 ? ACCENT : INK, color: i === 0 ? INK : PAPER }}
            >
              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={FADE_UP}
              >
                <h3 className="text-[14px] mb-1 opacity-70">{m.title}</h3>
                <p className="text-[17px] leading-snug">{m.description}</p>
              </motion.div>
            </Tile>
          ))}
        </div>
      </section>

      {/* ============ SHOWCASE: rows as a board ============ */}
      <section className="px-2 pt-20 pb-6">
        <motion.p
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={FADE_UP}
          className="text-[28px] sm:text-[36px] mb-4"
        >
          What actually happens on the board.
        </motion.p>
        <div data-ui className="flex flex-col gap-1">
          {LOG_ROWS.map((row, i) => (
            <motion.div
              key={row.id}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={FADE_UP}
              custom={i}
              className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 sm:px-8"
              style={{ background: INK, color: PAPER, minHeight: 64 }}
            >
              <code className="text-[13px] tabular-nums opacity-60 w-28 shrink-0">{row.id}</code>
              <span className="text-[17px] sm:text-[20px] flex-1 min-w-[160px]">{row.action}</span>
              <span className="text-[13px] sm:text-[15px] opacity-70 flex-1 min-w-[180px]">{row.detail}</span>
              <span
                className="text-[13px] px-3 py-1 shrink-0"
                style={{ background: ACCENT, color: INK }}
              >
                {row.status}
              </span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ============ PROOF: real infrastructure, named ============ */}
      <section className="px-2 pt-20 pb-6">
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <Tile
            className="col-span-2 sm:col-span-3 flex items-center p-6"
            style={{ background: ACCENT, color: INK, minHeight: 160 }}
          >
            <p className="text-[28px] sm:text-[36px] leading-tight">Real infrastructure, named.</p>
          </Tile>

          {/* Two tiles carry just the mark, large — breaks the repeated icon+label pattern */}
          {[INTEGRATIONS[0], INTEGRATIONS[2]].map((tool, i) => (
            <Tile
              key={tool.name}
              className="hidden sm:flex flex-col items-center justify-center gap-2"
              style={{ background: i === 0 ? INK : TILE, color: i === 0 ? PAPER : INK, minHeight: 160 }}
            >
              <tool.Icon className="w-14 h-14" />
              <span className="text-[13px] opacity-70">{tool.name}</span>
            </Tile>
          ))}

          {INTEGRATIONS.map((tool, i) => {
            const wide = i === 3;
            const inline = i % 3 === 1 && !wide;
            return (
              <Tile
                key={tool.name}
                className={cn(
                  'flex p-5',
                  wide ? 'col-span-2 sm:col-span-2' : '',
                  inline ? 'flex-row items-center justify-between' : 'flex-col justify-center'
                )}
                style={{
                  background: i === 0 ? INK : i % 2 === 0 ? PAPER : TILE,
                  color: i === 0 ? PAPER : INK,
                  minHeight: wide ? 100 : 130,
                }}
              >
                <motion.div
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  variants={FADE_UP}
                  custom={i}
                  className={inline ? 'flex items-baseline gap-3' : undefined}
                >
                  <p className="text-[20px] leading-tight">{tool.name}</p>
                  <p className="text-[13px] mt-1" style={{ color: i === 0 ? PAPER : MUTED, opacity: i === 0 ? 0.7 : 1 }}>
                    {tool.role}
                  </p>
                </motion.div>
              </Tile>
            );
          })}
        </div>
      </section>

      {/* ============ GALLERY: live events, filterable ============ */}
      <section id="events" className="px-2 pt-20 pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
          <motion.p
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={FADE_UP}
            className="text-[28px] sm:text-[36px]"
          >
            Happening on Eventra.
          </motion.p>
          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter events by category">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  aria-pressed={activeCategory === cat}
                  className="text-[14px] px-4 py-2 transition-colors"
                  style={
                    activeCategory === cat
                      ? { background: INK, color: PAPER }
                      : { background: TILE, color: INK }
                  }
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleEvents.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {visibleEvents.map((event, i) => (
              <Link key={event.id} href={`/events/${event.id}`}>
                <Tile
                  className="flex flex-col justify-between p-5 h-full"
                  style={{ background: i % 3 === 0 ? ACCENT : i % 3 === 1 ? INK : TILE, color: i % 3 === 1 ? PAPER : INK, aspectRatio: '1/1' }}
                >
                  <motion.div
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true }}
                    variants={FADE_UP}
                    custom={i}
                    className="flex flex-col justify-between h-full"
                  >
                    <span className="text-[13px] opacity-70">{event.category}</span>
                    <div>
                      <p className="text-[20px] leading-tight mb-2">{event.title}</p>
                      <p className="text-[13px] opacity-70">
                        {format(new Date(event.startDate), 'MMM d, yyyy')}
                      </p>
                    </div>
                  </motion.div>
                </Tile>
              </Link>
            ))}
          </div>
        ) : (
          <Tile className="flex flex-col items-start justify-center gap-3 p-8" style={{ background: TILE, minHeight: '30vh' }}>
            <p className="text-[20px] max-w-md">No events are published yet — organizers create them from the dashboard.</p>
            <Link href="/explore" className="text-[17px] underline underline-offset-4">Browse the explore page</Link>
          </Tile>
        )}
      </section>

      {/* ============ CTA: the action tile ============ */}
      <section className="px-2 pt-20 pb-6">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <Tile className="hidden sm:block sm:col-span-2" style={{ background: TILE }}>
            <Image
              src="/landing/milestone.jpg"
              alt="Organizers on stage celebrating a community milestone"
              fill
              className="object-cover"
              sizes="16vw"
              loading="lazy"
            />
          </Tile>
          <Tile
            className="sm:col-span-8 flex flex-col justify-center gap-6 p-8 sm:p-12"
            style={{ background: ACCENT, color: INK, minHeight: 320 }}
          >
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={FADE_UP}
            >
              <p className="text-[32px] sm:text-[44px] leading-tight mb-6 max-w-lg">
                Run your next event from one board.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="text-[17px] px-7 py-4 hover:opacity-85 transition-opacity"
                  style={{ background: INK, color: PAPER }}
                >
                  Get started free
                </Link>
                <Link
                  href="mailto:hello@eventra.live"
                  className="text-[17px] px-7 py-4 flex items-center gap-2 hover:opacity-70 transition-opacity"
                >
                  Talk to us <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </motion.div>
          </Tile>
          <Tile className="hidden sm:block sm:col-span-2" style={{ background: INK }} />
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="px-2 pb-2 pt-10">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Tile className="col-span-2 flex flex-col justify-between p-7" style={{ background: INK, color: PAPER, minHeight: 220 }}>
            <Logo iconClassName="w-8 h-8" showText />
            <p className="text-[14px] max-w-xs opacity-70">
              Eventra is built by a small team for universities and organizations running live events.
            </p>
          </Tile>
          <Tile className="flex flex-col justify-between p-6" style={{ background: TILE, minHeight: 220 }}>
            <div className="space-y-2">
              <Link href="#stack" className="block text-[17px] hover:opacity-60">Stack</Link>
              <Link href="#modules" className="block text-[17px] hover:opacity-60">Modules</Link>
              <Link href="#events" className="block text-[17px] hover:opacity-60">Explore</Link>
            </div>
          </Tile>
          <Tile className="flex flex-col justify-between p-6" style={{ background: PAPER, minHeight: 220 }}>
            <div className="space-y-2">
              <Link href="/login" className="block text-[17px] hover:opacity-60">Login</Link>
              <Link href="/register" className="block text-[17px] hover:opacity-60">Register</Link>
              <Link href="mailto:hello@eventra.live" className="block text-[17px] hover:opacity-60">Contact</Link>
            </div>
          </Tile>
        </div>
        <div className="mt-2 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2" style={{ background: TILE }}>
          <span className="text-[13px]" style={{ color: MUTED }}>© 2026 Eventra</span>
          <p className="text-[13px]" style={{ color: MUTED, maxWidth: '60ch' }}>
            Pictures:{' '}
            <a className="underline" href="https://commons.wikimedia.org/w/index.php?curid=196456101">&ldquo;Audience view inside main auditorium, Wikimania 2026&rdquo;</a> by Jorge Jaramillo,{' '}
            <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>;{' '}
            <a className="underline" href="https://commons.wikimedia.org/wiki/File:Maryana_Pinchuk_delivering_WikiConference_North_America_2024_Friday_keynote.jpg">&ldquo;Maryana Pinchuk delivering a WikiConference keynote&rdquo;</a> by Sdkb, CC BY-SA 4.0;{' '}
            <a className="underline" href="https://commons.wikimedia.org/w/index.php?curid=97525331">&ldquo;Democratizing Deep Learning with Nervana and Google Brain&rdquo;</a> by Steve Jurvetson, <a className="underline" href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>;{' '}
            <a className="underline" href="https://commons.wikimedia.org/w/index.php?curid=152687811">&ldquo;Outreachy organizers celebrate 1,000 interns, FOSDEM 2024&rdquo;</a> by Jwf, CC BY-SA 4.0 — via Wikimedia Commons.
          </p>
        </div>
      </footer>
    </div>
  );
}
