/**
 * Neon's copied connection string ends in `channel_binding=require`. postgres-js
 * forwards options it does not know to the server, which refuses the connection.
 */
export function cleanDatabaseUrl(url: string): string {
  return url.replace(/([?&])channel_binding=[^&]*(&|$)/, (_match, start, end) => (end ? start : ''));
}
