import { describe, it, expect } from 'vitest';
import { formatAttendeeSubtitle } from '@/core/utils/badge-generator';

describe('name badges', () => {
  it('shows what a person does and where, and leaves out what is missing', () => {
    expect(formatAttendeeSubtitle('Lead AI Engineer', 'Google')).toBe('Lead AI Engineer, Google');
    expect(formatAttendeeSubtitle('Founder', '')).toBe('Founder');
    expect(formatAttendeeSubtitle('', 'MIT')).toBe('MIT');
    expect(formatAttendeeSubtitle('', '')).toBe('');
  });
});
