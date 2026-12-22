import { describe, it, expect, beforeEach } from 'vitest';
import { serverEnvSchema, getEnvironmentStatus, isServiceConfigured } from './env';

describe('Environment Validation & Service Status', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  it('requires a database URL on the server', () => {
    expect(serverEnvSchema.safeParse({}).success).toBe(false);
    expect(serverEnvSchema.safeParse({ DATABASE_URL: 'postgresql://u:p@host/db' }).success).toBe(true);
  });

  it('should report third-party service status accurately', () => {
    process.env.BLOB_READ_WRITE_TOKEN = 'token';
    process.env.RESEND_API_KEY = 're_12345';
    delete process.env.TWILIO_ACCOUNT_SID;

    const status = getEnvironmentStatus();
    expect(status.uploads).toBe(true);
    expect(status.email).toBe(true);
    expect(status.sms).toBe(false);

    expect(isServiceConfigured('email')).toBe(true);
    expect(isServiceConfigured('sms')).toBe(false);
  });
});
