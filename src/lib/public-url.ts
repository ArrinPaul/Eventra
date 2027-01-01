import 'server-only';

import { lookup } from 'dns/promises';
import { BlockList, isIP } from 'net';
import { reason } from '@/lib/reason';

const internal = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const) {
  internal.addSubnet(net, bits, 'ipv4');
}
for (const [net, bits] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const) {
  internal.addSubnet(net, bits, 'ipv6');
}

export function isInternalAddress(address: string): boolean {
  const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  const ip = mapped ?? address;
  return internal.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4');
}

/**
 * Fetches a web page from a user-supplied link, refusing addresses inside our
 * own network. Redirects are followed by hand so each hop is checked too.
 * shortcut: DNS is looked up again by fetch, so a host that changes its answer in between gets
 * through. The answer is never shown to the person who gave the link. Pin the address if that changes.
 */
export async function fetchPublicPage(link: string, init: RequestInit = {}): Promise<Response> {
  let url = new URL(link);
  for (let hop = 0; hop < 4; hop++) {
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw reason('Only web links are allowed');
    const addresses = await lookup(url.hostname.replace(/^\[|\]$/g, ''), { all: true });
    if (addresses.some((a) => isInternalAddress(a.address))) throw reason('This link is not allowed');

    const response = await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(10_000) });
    const next = response.status >= 300 && response.status < 400 ? response.headers.get('location') : null;
    if (!next) return response;
    url = new URL(next, url);
  }
  throw reason('Too many redirects');
}
