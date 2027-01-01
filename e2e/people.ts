/** Sample accounts. Each one signs in with `<id>@example.com` and PASSWORD. */
export const PASSWORD = 'sample-password-1';
export const PEOPLE = {
  admin: { name: 'Priya Raman', role: 'admin' },
  org: { name: 'Marcus Bell', role: 'organizer' },
  // A second organizer, to prove that one organizer cannot touch another's events.
  rival: { name: 'Dana Whitfield', role: 'organizer' },
  ann: { name: 'Ana Duarte', role: 'student' },
  vol: { name: 'Tom Okafor', role: 'attendee' },
  sam: { name: 'Sam Whitlock', role: 'professional' },
  ines: { name: 'Ines Kaya', role: 'student' },
  leo: { name: 'Leo Marchetti', role: 'speaker' },
  noor: { name: 'Noor Haddad', role: 'attendee' },
} as const;
export type Person = keyof typeof PEOPLE;
export const emailOf = (who: Person) => `${who}@example.com`;
export const stateOf = (who: Person) => `e2e/.auth/${who}.json`;
