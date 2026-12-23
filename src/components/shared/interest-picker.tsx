'use client';

import { cn } from '@/core/utils/utils';

export const INTERESTS = [
  'Technology', 'Design', 'Business', 'Marketing', 'AI/ML', 'Web Development', 'Mobile Development', 'Data Science', 'Cybersecurity', 'Cloud Computing', 'DevOps', 'Blockchain',
  'Gaming', 'IoT', 'Entrepreneurship', 'Finance', 'Healthcare', 'Education', 'Social Impact', 'Music', 'Art', 'Photography', 'Writing', 'Public Speaking',
];

export function InterestPicker({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {[...INTERESTS, ...value.filter((i) => !INTERESTS.includes(i))].map((interest) => {
        const on = value.includes(interest);
        return (
          <button
            key={interest}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((i) => i !== interest) : [...value, interest])}
            className={cn('h-8 rounded-md border px-3 text-caption transition-colors', on ? 'border-notion-ink bg-notion-primary text-notion-on-primary' : 'border-border bg-card hover:border-input')}
          >
            {interest}
          </button>
        );
      })}
    </div>
  );
}
