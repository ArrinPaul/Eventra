import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/core/utils/utils';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  actionOnClick?: () => void;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, actionLabel, actionHref, actionOnClick, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center rounded-xl border border-dashed border-input px-6 py-12 text-center', className)}>
      {Icon && <Icon className="mb-3 h-5 w-5 text-notion-ink-faint" strokeWidth={1.5} />}
      <h3 className="text-title text-notion-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-body-sm text-notion-ink-muted">{description}</p>}
      {actionLabel && actionHref && <Button asChild className="mt-5"><Link href={actionHref}>{actionLabel}</Link></Button>}
      {actionLabel && !actionHref && actionOnClick && <Button className="mt-5" onClick={actionOnClick}>{actionLabel}</Button>}
    </div>
  );
}
