// Makes someone an admin: npm run make-admin -- name@example.com
// They need an account first. After that, admins can do this for others in the app.
import dotenv from 'dotenv';
import postgres from 'postgres';

dotenv.config({ path: ['.env.local', '.env'], quiet: true });
const email = process.argv[2]?.trim().toLowerCase();
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!email || !url) {
  console.error(email ? 'DATABASE_URL is not set.' : 'Usage: npm run make-admin -- name@example.com');
  process.exit(1);
}
const sql = postgres(url, { max: 1 });
const rows = await sql`update users set role = 'admin', updated_at = now() where email = ${email} and "emailVerified" returning id`;
console.log(rows.length ? `${email} is an admin now.` : `No account with a confirmed email ${email}. Sign up first.`);
await sql.end();
process.exitCode = rows.length ? 0 : 1;
