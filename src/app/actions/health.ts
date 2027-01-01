'use server';

import { db } from '@/lib/db';
import { ai } from '@/lib/ai';
import { requirePermission } from '@/lib/auth-utils';
import { sql } from 'drizzle-orm';

export type ServiceStatus = 'operational' | 'degraded' | 'down' | 'unconfigured';

export type SystemHealth = {
  database: {
    status: ServiceStatus;
    latency: number;
  };
  ai: {
    status: ServiceStatus;
    model: string;
  };
  email: {
    status: ServiceStatus;
    provider: string;
  };
  storage: {
    status: ServiceStatus;
  };
};

export async function getSystemHealth(): Promise<SystemHealth> {
  await requirePermission('manage_platform');

  const health: SystemHealth = {
    database: { status: 'down', latency: 0 },
    ai: { status: 'unconfigured', model: 'gemini-flash-latest' },
    email: { status: 'unconfigured', provider: process.env.SMTP_URL ? 'Mail server' : process.env.GMAIL_USER ? 'Gmail' : 'Resend' },
    storage: { status: process.env.BLOB_READ_WRITE_TOKEN ? 'operational' : 'unconfigured' },
  };

  // 1. Check Database
  try {
    const start = Date.now();
    await db.execute(sql`SELECT 1`);
    health.database.status = 'operational';
    health.database.latency = Date.now() - start;
  } catch (e) {
    health.database.status = 'down';
  }

  // 2. Check AI (Google API Key)
  if (process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY) {
    health.ai.status = 'operational';
  } else {
    health.ai.status = 'unconfigured';
  }

  // 3. Check Email
  const { SMTP_URL, GMAIL_USER, GMAIL_APP_PASSWORD, RESEND_API_KEY } = process.env;
  if (SMTP_URL || (GMAIL_USER && GMAIL_APP_PASSWORD) || RESEND_API_KEY) {
    health.email.status = 'operational';
  } else {
    health.email.status = 'unconfigured';
  }

  return health;
}
