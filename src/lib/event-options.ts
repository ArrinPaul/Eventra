/** One list for the event form and the Explore filter, so every event can be found by its category. */
export const EVENT_CATEGORIES = [
  'Conference', 'Workshop', 'Talk', 'Panel', 'Meetup', 'Hackathon', 'Networking', 'Career', 'Exhibition',
  'Technology', 'Business', 'Design', 'Science', 'Arts', 'Social', 'Other',
] as const;

/** Published events, including the ones happening right now. */
export const LIVE_STATUSES = ['published', 'active'];
