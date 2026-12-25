import { cn } from '@/core/utils/utils';

interface LogoProps {
  className?: string;
  iconClassName?: string;
  showText?: boolean;
}

/** A ticket with an E punched out of it. */
export function Logo({ className, iconClassName, showText = false }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-6 w-6 shrink-0 text-brand', iconClassName)}>
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M3 4h18a1 1 0 0 1 1 1v4.5a2.5 2.5 0 0 0 0 5V19a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-4.5a2.5 2.5 0 0 0 0-5V5a1 1 0 0 1 1-1Zm5 3.5v9h8v-2h-5.5V13H15v-2h-4.5V9.5H16v-2H8Z"
        />
      </svg>
      {showText && <span className="text-title text-notion-ink">Eventra</span>}
    </span>
  );
}
