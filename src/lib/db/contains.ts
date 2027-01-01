import { ilike, type AnyColumn } from 'drizzle-orm';

/** Case-blind "has this text in it". `%` and `_` are searched as themselves, not as wildcards. */
export const contains = (column: AnyColumn, text: string) => ilike(column, `%${text.replace(/[\\%_]/g, '\\$&')}%`);
