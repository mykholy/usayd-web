export function resolveUpstreamOrigin(envValue?: string): string;
export function buildUpstreamUrl(upstreamOrigin: string, pathname: string, search?: string): string;
export function proxyFirstPartyRequest(
  request: Request,
  pathname: string,
  opts?: { upstreamOrigin?: string; fetcher?: typeof fetch },
): Promise<Response>;
