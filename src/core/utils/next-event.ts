/** From a list that starts with the newest: the event people most likely want, which is the next one that is not a draft. */
export function nextEvent<T extends { status: string; endDate: Date }>(events: T[]): T | undefined {
  const now = new Date();
  return events.filter((e) => e.status !== 'draft' && e.status !== 'cancelled' && e.endDate > now).at(-1) ?? events[0];
}
