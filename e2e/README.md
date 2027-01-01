# Browser tests

Each folder is a feature group and each file is one feature. They run on GitHub (see `.github/workflows/pipeline.yml`) against a production build, with an empty Postgres, sample people and a fake mailbox, so nothing real is touched.

**Rules for a test file**
- Open pages with `as('ann')`, `as('org')`, `as(null)` for a visitor, or `as('ann', { phone: true })`. People are in `people.ts`, their events in `seed.ts`. A page opened this way also fails the test on script errors and 5xx answers.
- Cover four things: the normal path, a wrong input, someone without permission, and the phone size (`expectFitsScreen`).
- After an action, reload or look from another person's page, to prove it was saved and not only shown.
- Find things the way a person does: `getByRole`, `getByLabel`, `getByText`. No CSS classes, no fixed waiting times.
- Leave shared data as you found it, or use an event of your own. The files of a group share one database.
- A test that fails because the app is wrong stays as it is. Fix the app, never the expectation.
- `latestEmail(address)` reads the fake mailbox. `sql` from `seed.ts` reads or prepares rows a person cannot reach by clicking.

**Run one group on GitHub:** push to a branch called `qa/<folder>`.

**Run on your computer:** start Postgres with pgvector and Mailpit (the two images in the pipeline), set the same variables as the pipeline, then `npm run build`, `npm run db:migrate` and `npm run test:e2e -- e2e/accounts`. Use an empty database on localhost: anything else is refused.
