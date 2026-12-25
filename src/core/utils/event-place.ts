/** The place to print for an event, whatever shape an old or imported event stored it in. */
export function venueOf(location: unknown): string {
  if (typeof location === 'string' && location.trim()) return location;
  const place = location as { venue?: string; address?: string } | null;
  return place?.venue || place?.address || 'Online';
}
