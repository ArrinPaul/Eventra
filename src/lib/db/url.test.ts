import { expect, it } from 'vitest';
import { cleanDatabaseUrl } from './url';

it('removes channel_binding wherever it stands and keeps the other options', () => {
  const base = 'postgresql://u:p@h/db';
  expect(cleanDatabaseUrl(`${base}?sslmode=require&channel_binding=require`)).toBe(`${base}?sslmode=require`);
  expect(cleanDatabaseUrl(`${base}?channel_binding=require&sslmode=require`)).toBe(`${base}?sslmode=require`);
  expect(cleanDatabaseUrl(`${base}?channel_binding=require`)).toBe(base);
  expect(cleanDatabaseUrl(base)).toBe(base);
});
