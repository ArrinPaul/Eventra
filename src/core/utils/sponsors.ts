/**
 * Sponsor Tiers and Sorting Utilities
 */

export type SponsorTier = 'title' | 'platinum' | 'gold' | 'silver' | 'bronze' | 'community';

export const tierPriority: Record<SponsorTier, number> = {
  title: 1,
  platinum: 2,
  gold: 3,
  silver: 4,
  bronze: 5,
  community: 6,
};

const TIER_LABELS: Record<SponsorTier, string> = {
  title: 'Title sponsor',
  platinum: 'Platinum sponsor',
  gold: 'Gold sponsor',
  silver: 'Silver sponsor',
  bronze: 'Bronze sponsor',
  community: 'Community partner',
};

export const tierLabel = (tier: string) => TIER_LABELS[tier as SponsorTier] ?? 'Sponsor';

/**
 * Pure helper to sort sponsors by tier hierarchy and custom order index
 */
export function sortSponsorsByTier<T extends { tier: string; orderIndex?: number; name: string }>(sponsors: T[]): T[] {
  return [...sponsors].sort((a, b) => {
    const priorityA = tierPriority[a.tier as SponsorTier] || 99;
    const priorityB = tierPriority[b.tier as SponsorTier] || 99;

    if (priorityA !== priorityB) {
      return priorityA - priorityB;
    }

    // Secondary sort: Custom orderIndex
    const orderA = a.orderIndex ?? 0;
    const orderB = b.orderIndex ?? 0;
    if (orderA !== orderB) {
      return orderA - orderB;
    }

    // Tertiary: Alphabetical
    return a.name.localeCompare(b.name);
  });
}
