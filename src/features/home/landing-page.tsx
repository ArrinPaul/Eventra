import Image from 'next/image';
import Link from 'next/link';
import { format } from 'date-fns';
import { QRCodeSVG } from 'qrcode.react';
import type { getEvents } from '@/app/actions/events';
import { Logo } from '@/components/brand/logo';
import { EventCover } from '@/components/shared/event-cover';
import { venueOf } from '@/core/utils/event-place';
import { cn } from '@/core/utils/utils';

type PublicEvent = Awaited<ReturnType<typeof getEvents>>[number];

const wrap = 'mx-auto w-full max-w-[1360px] px-4 md:px-10';
const display = 'font-poster uppercase leading-[1.06] text-balance';
const solid = 'inline-flex h-12 items-center rounded-md px-6 text-[16px] font-medium transition-colors';

const DAY = [
  { when: 'The day before', what: 'An email reminds you where to be, and when' },
  { when: 'At the door', what: 'Show the code on your phone. No printer, no app to install' },
  { when: 'Inside', what: 'Save the sessions you want, ask the speaker a question, vote in a poll' },
  { when: 'In the break', what: 'Find people who like what you like, and arrange to meet' },
  { when: 'The week after', what: 'Look through the photos and download your certificate' },
];

const TOOLS = [
  ['Guest list', 'Add a list from a spreadsheet. A free seat goes to the next person who is waiting'],
  ['Sessions', 'Several rooms at once, each with its speakers. Guests add them to their calendar'],
  ['Name badges', 'Six on a sheet of paper, with the same code that opens the door'],
  ['Team', 'Give helpers the scanner and nothing else'],
  ['Live stage', 'Speak to people who could not come, with chat and raised hands'],
  ['Certificates', 'Design one, then send it to everyone who was really there'],
  ['Feedback', 'Ask your own questions and see the answers next to each other'],
];

/** The front page for people who are not signed in. It always wears its own paper and ink, also in dark mode. */
export function LandingPage({ events }: { events: PublicEvent[] }) {
  const site = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:9002';
  const [first, ...others] = events;

  return (
    <div className="bg-[#F0E6D2] font-sans text-[#16120E] [color-scheme:light]">
      <header className={cn(wrap, 'flex h-16 items-center gap-6 md:h-20')}>
        <Link href="/" aria-label="Eventra home" className="mr-auto flex items-center gap-2">
          <Logo iconClassName="h-8 w-8 text-[#C8351C]" />
          <span className="font-poster text-[24px] uppercase leading-none">Eventra</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-5 text-[15px] font-medium md:gap-8">
          <Link href="/explore" className="hidden underline-offset-4 hover:underline sm:inline">Events</Link>
          <a href="#organizers" className="hidden underline-offset-4 hover:underline sm:inline">For organizers</a>
          <Link href="/login" className="underline-offset-4 hover:underline">Log in</Link>
          <Link href="/register" className="inline-flex h-10 items-center rounded-md bg-[#16120E] px-4 text-[#F8F2E4] hover:bg-[#3A332B]">Sign up</Link>
        </nav>
      </header>

      <main>
        {/* The hero is a ticket: the room on the left, the part you tear off on the right. */}
        <section className={cn(wrap, 'pb-14 md:pb-20')}>
          <div className="landing-ticket relative flex min-h-[calc(100svh-7rem)] flex-col overflow-hidden bg-[#0B1020] text-[#F8F2E4] md:min-h-[min(720px,calc(100svh-7.5rem))] md:flex-row">
            <div className="relative flex flex-1 flex-col justify-end p-6 pt-40 md:p-12 md:pt-24">
              <Image src="/landing/auditorium.jpg" alt="A full auditorium in blue light, everyone looking at the stage" fill priority sizes="(min-width: 768px) 78vw, 100vw" className="object-cover object-[60%_30%]" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#070B17] via-[#070B17]/70 to-transparent" />
              <div className="relative">
                <h1 className={cn(display, 'max-w-[11ch] text-[clamp(56px,8.6vw,136px)]')}>One ticket, the whole event</h1>
                <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] md:text-[20px]">Find something to go to, register for free and walk in with the code on your phone. Or run your own event, from the guest list to the certificates.</p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link href="/explore" className={cn(solid, 'bg-[#F8F2E4] text-[#16120E] hover:bg-white')}>Find an event</Link>
                  <Link href="/register" className={cn(solid, 'border border-[#F8F2E4] hover:bg-[#F8F2E4]/15')}>Run an event</Link>
                </div>
              </div>
            </div>
            <div className="landing-stub relative flex shrink-0 items-center justify-between gap-6 bg-[#C8351C] p-6 text-white md:w-[250px] md:flex-col md:items-start md:justify-between md:p-8">
              <p className={cn(display, 'text-[36px] md:text-[56px]')}>Admit<br />one</p>
              <div className="flex items-center gap-4 md:flex-col md:items-start">
                <div className="rounded-sm bg-white p-2.5"><QRCodeSVG value={`${site}/explore`} size={148} className="h-24 w-24 md:h-[148px] md:w-[148px]" title="Code that opens the list of events" /></div>
                <p className="max-w-[16ch] text-[15px] leading-snug">Scan it. It opens the list of events.</p>
              </div>
            </div>
          </div>
        </section>

        {first && (
          <section className={cn(wrap, 'pb-20 md:pb-28')}>
            <div className="flex items-end justify-between gap-6 border-b-2 border-[#16120E] pb-4">
              <h2 className={cn(display, 'text-[clamp(40px,5vw,72px)]')}>Coming up</h2>
              <Link href="/explore" className="pb-1 text-[16px] font-medium underline underline-offset-4 hover:text-[#C8351C]">All events</Link>
            </div>
            <div className="grid lg:grid-cols-[1.1fr_1fr] lg:gap-14">
              <Link href={`/events/${first.id}`} className="group block pt-6">
                <EventCover event={first} className="aspect-[3/2] rounded-md" />
                <p className="mt-4 text-[16px]">{format(new Date(first.startDate), 'EEEE d MMMM, HH:mm')}</p>
                <h3 className={cn(display, 'mt-1 text-[40px] group-hover:text-[#C8351C] md:text-[52px]')}>{first.title}</h3>
                <p className="mt-1 text-[16px] text-[#4A4238]">{venueOf(first.location)}</p>
              </Link>
              <ul className="divide-y divide-[#16120E]/25">
                {others.map((event) => (
                  <li key={event.id}>
                    <Link href={`/events/${event.id}`} className="group grid grid-cols-[72px_1fr] items-center gap-5 py-6 md:grid-cols-[96px_1fr]">
                      <span className="text-center"><span className="block font-poster text-[52px] leading-none md:text-[64px]">{format(new Date(event.startDate), 'd')}</span><span className="mt-1 block text-[15px]">{format(new Date(event.startDate), 'MMMM')}</span></span>
                      <span className="min-w-0"><span className="block text-[21px] font-medium leading-snug underline-offset-4 group-hover:underline">{event.title}</span><span className="mt-1 block text-[16px] text-[#4A4238]">{venueOf(event.location)}, {format(new Date(event.startDate), 'HH:mm')}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section className="bg-[#EBB23C]">
          <div className={cn(wrap, 'grid gap-10 py-20 md:py-28 lg:grid-cols-[0.8fr_1.2fr]')}>
            <div className="lg:sticky lg:top-16 lg:self-start">
              <h2 className={cn(display, 'max-w-[9ch] text-[clamp(48px,6.6vw,104px)]')}>You only have to turn up</h2>
            </div>
            <ol>
              {DAY.map(({ when, what }, i) => (
                <li key={when} className={cn('grid gap-1 py-6 md:grid-cols-[180px_1fr] md:gap-8 md:py-8', i > 0 && 'border-t border-[#16120E]/40')}>
                  <span className="pt-1 text-[17px] font-medium">{when}</span>
                  <span className="text-balance text-[24px] leading-[1.25] md:text-[32px]">{what}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="organizers" className="scroll-mt-0 bg-[#16120E] text-[#F8F2E4]">
          <div className={cn(wrap, 'grid items-center gap-12 py-20 md:py-28 lg:grid-cols-2 lg:gap-20')}>
            <div>
              <h2 className={cn(display, 'text-[clamp(48px,6.6vw,104px)]')}>Your phone is the door</h2>
              <p className="mt-6 max-w-[48ch] text-[18px] leading-[1.55] text-[#DDD3C0] md:text-[20px]">Open the scanner on any phone and point it at a ticket. Green means come in. A ticket works once, so a screenshot does not get a second person inside. If the wifi drops, keep scanning: the guest list is on the phone, and it catches up later.</p>
              <Link href="/register" className={cn(solid, 'mt-8 bg-[#F8F2E4] text-[#16120E] hover:bg-white')}>Create your first event</Link>
            </div>
            <ScannerPicture />
          </div>
          <div className={cn(wrap, 'pb-20 md:pb-28')}>
            <dl className="border-t border-[#F8F2E4]/30">
              {TOOLS.map(([name, text]) => (
                <div key={name} className="grid gap-1 border-b border-[#F8F2E4]/30 py-5 md:grid-cols-[1fr_1.4fr] md:items-baseline md:gap-8">
                  <dt className="font-poster text-[28px] uppercase leading-[1.1] md:text-[40px]">{name}</dt>
                  <dd className="text-[17px] leading-[1.5] text-[#DDD3C0] md:text-[19px]">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="bg-[#C8351C] text-white">
          <div className={cn(wrap, 'flex flex-col gap-10 py-20 md:flex-row md:items-end md:justify-between md:py-28')}>
            <h2 className={cn(display, 'max-w-[8ch] text-[clamp(64px,11vw,176px)]')}>See you at the door</h2>
            <div className="flex flex-col items-start gap-4 md:pb-4">
              <Link href="/register" className={cn(solid, 'bg-white text-[#16120E] hover:bg-[#F8F2E4]')}>Make an account</Link>
              <Link href="/explore" className="text-[17px] font-medium underline underline-offset-4">Look at events first</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={cn(wrap, 'flex flex-col gap-6 py-10 text-[15px] md:flex-row md:items-start md:justify-between')}>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 font-medium">
          <Link href="/explore" className="underline-offset-4 hover:underline">Events</Link>
          <Link href="/certificates/verify" className="underline-offset-4 hover:underline">Check a certificate</Link>
          <Link href="/login" className="underline-offset-4 hover:underline">Log in</Link>
        </nav>
        <p className="max-w-[60ch] text-[#4A4238] md:text-right">
          Picture: <a className="underline underline-offset-2" href="https://commons.wikimedia.org/w/index.php?curid=196456101">Audience view inside main auditorium, Wikimania 2026</a> by Jorge Jaramillo, <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, cropped and darkened.
        </p>
      </footer>
    </div>
  );
}

/** The real check-in screen, redrawn with a made-up guest. */
function ScannerPicture() {
  return (
    <figure className="mx-auto w-full max-w-[380px]">
      <div className="rounded-[44px] border border-[#F8F2E4]/25 bg-[#24201B] p-3">
        <div className="overflow-hidden rounded-[33px] bg-[#F6F5F3] text-[#16120E]">
          <div className="flex items-end justify-between px-6 pb-4 pt-7">
            <div><p className="text-[20px] font-medium">Check-in</p><p className="text-[15px] text-[#5B544B]">Spring open day</p></div>
            <p className="text-right text-[14px] text-[#5B544B]"><span className="block font-poster text-[34px] leading-none text-[#16120E]">86</span>of 120 in</p>
          </div>
          <div className="mx-6 h-1.5 rounded-full bg-[#DEDAD3]"><div className="h-full w-[72%] rounded-full bg-[#16120E]" /></div>
          <div className="mt-6 flex min-h-[330px] flex-col justify-between bg-[#1F6B45] p-6 text-white">
            <div><p className={cn(display, 'text-[72px]')}>Come in</p><p className="mt-3 text-[24px] font-medium">Sam Whitlock</p><p className="text-[16px]">Checked in just now</p></div>
            <span className="flex h-12 items-center justify-center rounded-md bg-white text-[16px] font-medium text-[#16120E]">Scan the next one</span>
          </div>
          <p className="px-6 py-5 text-[15px] text-[#5B544B]">Or type the code on the ticket</p>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-[15px] text-[#DDD3C0]">The check-in screen, with an example guest</figcaption>
    </figure>
  );
}
