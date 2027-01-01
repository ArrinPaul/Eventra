import { LEGAL_TITLES } from '@/lib/legal';

/**
 * Legal texts, written from what the app really does. Update them when that changes: a new service,
 * new personal data, a new way of sharing. Drafts by a developer, not advice from a lawyer.
 */
export const LEGAL_UPDATED = '1 January 2027';

/** Who runs Eventra. A detail still in [brackets] is marked on the page, and the live test fails on it. */
const OWNER = {
  name: '[name of the person or group]',
  email: '[contact email]',
  place: '[city and state]',
  minAge: 18,
};

type Section = { title: string; text?: string[]; list?: string[]; table?: { head: string[]; rows: string[][] } };
export type LegalDocument = { slug: string; title: string; summary: string; sections: Section[] };

const contact: Section = { title: 'Contact', text: [`Write to ${OWNER.name} at ${OWNER.email}. The same address is for complaints: we confirm that we got yours within 24 hours and settle it within 15 days.`] };

export const LEGAL_DOCUMENTS: LegalDocument[] = [
  {
    slug: 'terms',
    title: LEGAL_TITLES.terms,
    summary: 'The agreement between you and us when you use Eventra.',
    sections: [
      { title: 'The agreement', text: [`Eventra is run by ${OWNER.name} ("we"). By making an account you agree to these terms, and to the community and organizer rules. If you do not agree, please do not use Eventra.`, 'Eventra is free. It is not a shop: we do not sell tickets or take payments.'] },
      { title: 'Your account', list: [`You must be ${OWNER.minAge} or older.`, 'Give your real email address, and keep your password to yourself.', 'You are responsible for what happens in your account. Tell us at once if somebody else gets in.', 'You can delete your account at any time in Settings.'] },
      { title: 'Events are run by their organizers', text: ['An event is the responsibility of the person who organizes it: what it is, whether it takes place, who may come in and what happens there. We provide the tools. We do not check every event, and we are not part of what you and an organizer agree on.', 'If an organizer asks for money outside Eventra, that is between you and them.'] },
      { title: 'What you put on Eventra', text: ['Your texts, pictures and events stay yours. You allow us to store them and show them on Eventra, only to run the service.', 'Only add what you have the right to share. We can remove anything that breaks these terms, the rules or the law.'] },
      { title: 'What is not allowed', list: ['Breaking the law, or helping others to.', 'Getting into accounts, data or systems that are not yours, or testing our security without asking first.', 'Collecting data about people with scripts, or sending spam.', 'Making false tickets, certificates or check-ins.', 'Disturbing the service for others.'] },
      { title: 'Help from AI', text: ['Some tools use AI to suggest events, write drafts or summarise. AI makes mistakes. Read what it writes before you use it, and do not rely on it for important decisions.'] },
      { title: 'Changes and interruptions', text: ['We can change, pause or end parts of Eventra. We do not promise that it always works. Keep your own copy of anything you cannot lose: you can download your data under Export.'] },
      { title: 'Ending', text: ['We can block an account that breaks these terms. We say why, and you can ask us to look again. Tickets for events already published stay with the people who have them.'] },
      { title: 'Responsibility', text: ['Eventra is offered for free and as it is. As far as the law allows, we are not responsible for losses caused by events, by other people, or by the service not working. Nothing here takes away rights that the law gives you and that cannot be signed away.'] },
      { title: 'Law', text: [`These terms follow the law of India. Courts in ${OWNER.place} decide disputes, unless the law gives you the right to go elsewhere.`] },
      { title: 'New versions', text: ['When these terms change in a way that matters, we ask you to agree again before you go on.'] },
      contact,
    ],
  },
  {
    slug: 'privacy',
    title: LEGAL_TITLES.privacy,
    summary: 'What we know about you, why, who else sees it, and how to have it removed.',
    sections: [
      { title: 'Who is responsible', text: [`${OWNER.name} decides how your data is used on Eventra. Questions and requests: ${OWNER.email}.`] },
      {
        title: 'What we keep and why',
        table: {
          head: ['Data', 'Why'],
          rows: [
            ['Name, email, and a password stored only in scrambled form. With Google sign-in: your name, email and picture from Google instead of a password.', 'To give you an account and keep it safe'],
            ['Profile details you choose to fill in, such as bio, interests, college, company, country, phone and picture', 'To show who you are and suggest events and people'],
            ['Tickets, check-ins, certificates, saved events, agenda, waitlists and meetings', 'To run the events you take part in'],
            ['Events, tasks, contacts, sponsors and maps you add as an organizer', 'To help you run your events'],
            ['Posts, comments, questions, messages, feedback and problem reports', 'To show them to the people they are meant for'],
            ['Points, badges, and your choices about messages', 'For the features you use'],
            ['Network address, browser type and sign-in times', 'To keep you signed in and stop attacks'],
            ['The version of the terms you agreed to, and when', 'To prove your agreement'],
          ],
        },
      },
      { title: 'What we do not do', list: ['We do not sell your data.', 'We show no advertising and use no tracking or analytics services.', 'We do not take payments, so we never see card or bank details.'] },
      { title: 'Who sees your data', list: ['Other signed-in people can see your name, picture, role, bio, interests and points. Never your email or phone number.', 'The organizer and the team of an event you register for see your name, email, ticket, check-in and answers.', 'Feedback sent as anonymous is shown to the organizer without your name. We still store which account it came from, so that nobody answers twice.', 'Admins of Eventra can see accounts, events and reported content to keep the place safe.', 'The companies that run parts of Eventra for us. They are listed under Service providers.', 'Authorities, when the law obliges us.'] },
      { title: 'AI features', text: ['When you use an AI feature, the text it needs goes to Google Gemini: for example your question, a description you want improved, your interests and bio for suggestions, or the recent messages of a group chat when somebody in it asks for a summary. Names can be part of it. On the free version of Gemini, Google may use this text to improve its products, so do not put secrets in it. Everything else on Eventra works without AI.'] },
      { title: 'Data outside India', text: ['Our database, files and server are in Singapore. Some of our providers are based in the United States and can process data there.'] },
      {
        title: 'How long we keep it',
        list: [
          'Your account and profile: until you delete your account.',
          'After that, your name, email, profile, password, sign-ins, notifications, devices, AI chats and connections are removed at once. Tickets, posts and messages stay, marked "Deleted user", because they belong to events and conversations of others.',
          'Messages on a live stage: one day after they were sent.',
          'Sign-ins: 30 days after your last visit.',
          'Backups: encrypted, and gone after 60 days.',
        ],
      },
      { title: 'Your rights', text: ["Under India's Digital Personal Data Protection Act, 2023, and similar laws elsewhere, you can:"], list: ['see your data and get a copy (Export)', 'correct it (Profile)', 'delete it (Settings, Delete account)', 'take back your agreement, which means deleting your account', 'name someone who can use these rights if you die or cannot act yourself', 'complain to us, and after that to the Data Protection Board of India'] },
      { title: 'If something goes wrong', text: ['If your data is lost or reaches the wrong hands, we tell you and the authorities without delay: what happened, what it means for you, and what you can do.'] },
      { title: 'Children', text: [`Eventra is for people of ${OWNER.minAge} and older. If you learn that a child has an account, write to us and we remove it.`] },
      contact,
    ],
  },
  {
    slug: 'cookies',
    title: LEGAL_TITLES.cookies,
    summary: 'Only what Eventra needs to work. No advertising, no tracking.',
    sections: [
      {
        title: 'What we store in your browser',
        table: {
          head: ['What', 'Why', 'How long'],
          rows: [
            ['Sign-in cookie', 'So you stay signed in', '30 days, or until you log out'],
            ['Short-lived cookie during Google sign-in', 'So nobody else can finish your sign-in', 'A few minutes'],
            ['Saved pages and pictures of the app', 'So your tickets open without internet', 'Until a new version, or until you clear them'],
            ['Guest list and waiting check-ins, only on the device of a person who scans tickets', 'So the door keeps working without internet', 'Until you clear the browser'],
          ],
        },
      },
      { title: 'Why there is no cookie banner', text: ['We use nothing that needs your permission first. Everything in the list is needed for what you asked the app to do.'] },
      { title: 'Your choice', text: ['You can clear or block all of this in your browser. Without the sign-in cookie you cannot log in.'] },
    ],
  },
  {
    slug: 'security',
    title: LEGAL_TITLES.security,
    summary: 'How we protect your data, and how to tell us about a weak spot.',
    sections: [
      { title: 'What we do', list: ['Every connection is encrypted.', 'Passwords are stored only in scrambled form. Nobody can read yours, including us.', 'Too many wrong passwords, and sign-in pauses for that address.', 'Every action is checked on the server against your role. An organizer cannot open the event of another.', 'Ticket codes are signed, so a made-up code is refused at the door.', 'Each change to the app is checked for bugs, weak packages and leaked passwords before it goes live.', 'The database is backed up every week, encrypted.'] },
      { title: 'What you can do', list: ['Use a long password that you use nowhere else.', 'Log out on shared computers. In Settings you can log out all your other devices.'] },
      { title: 'Found a weak spot?', text: [`Write to ${OWNER.email} with the steps to see it. Please use only your own account, do not look at the data of others, and give us time to fix it before you tell anyone. We will not take legal steps against people who follow this.`] },
    ],
  },
  {
    slug: 'providers',
    title: LEGAL_TITLES.providers,
    summary: 'The companies that run parts of Eventra for us, and what they handle.',
    sections: [
      {
        title: 'Who they are',
        table: {
          head: ['Company', 'What for', 'What they handle', 'Where'],
          rows: [
            ['Vercel', 'The website, and storage for pictures and files', 'Everything you send to or see on Eventra', 'Singapore, United States'],
            ['Neon', 'The database', 'Everything we store about accounts and events', 'Singapore'],
            ['Google', 'Sending emails (Gmail), sign-in with Google if you choose it, and AI (Gemini)', 'Your email address and the email, your Google name and picture, text you give to AI features', 'Worldwide'],
            ['GitHub', 'Encrypted backups', 'A copy of the database that only we can open', 'United States'],
            ['The maker of your browser (Google, Apple, Mozilla or Microsoft)', 'Notifications on your device, if you switch them on', 'The notification, encrypted', 'Worldwide'],
          ],
        },
      },
      { title: 'Changes', text: ['We update this list before a new company starts to handle your data.'] },
    ],
  },
  {
    slug: 'accessibility',
    title: LEGAL_TITLES.accessibility,
    summary: 'Eventra should work for everyone, with or without a mouse, a screen or good eyesight.',
    sections: [
      { title: 'What we aim for', text: ['We work towards the Web Content Accessibility Guidelines 2.2, level AA. We have not had an outside check yet.'] },
      { title: 'What we do', list: ['Buttons, forms and menus work with the keyboard and have names for screen readers.', 'Text has strong contrast and grows with your browser settings.', 'Pages fit a phone without scrolling sideways.', 'If your device is set to reduce motion, we do.'] },
      { title: 'What we know is missing', list: ['Live video has no captions.', 'Venue maps are pictures. Ask the organizer for a description of the way.', 'Pictures added by organizers may have no description.'] },
      { title: 'Tell us', text: [`Is something in your way? Write to ${OWNER.email}. Say which page and what you use, and we will answer within 15 days.`] },
    ],
  },
  {
    slug: 'rules',
    title: LEGAL_TITLES.rules,
    summary: 'How we treat each other on Eventra, and what organizers promise.',
    sections: [
      { title: 'For everyone', list: ['Be kind. No insults, threats, hate or harassment, in public or in messages.', 'No sexual content, no violence, nothing that harms children.', 'Be yourself. Do not pretend to be another person or organization.', 'Do not share private details of others without asking them.', 'No spam, no scams, no false information meant to hurt.'] },
      { title: 'For organizers', list: ['Describe your event truthfully: what, when, where, for whom.', 'Have the permits and the place, and keep people safe.', 'Tell your guests quickly when something changes or is cancelled.', 'Use guest data only for that event. Do not sell it, do not add people to other lists, and delete files you downloaded when you no longer need them.', 'Only add people to guest or contact lists if they know about it.', 'Do not turn people away because of their religion, caste, gender, disability, origin or whom they love.', 'Ask before you publish pictures of people.'] },
      { title: 'When a rule is broken', text: ['Report it with the report button, or write to us. Depending on how serious it is, we remove the content, take the event down, take organizer rights back or block the account. If you think we got it wrong, write to us and a person will look again.'] },
      contact,
    ],
  },
];
