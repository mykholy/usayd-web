import { proxyFirstPartyRequest } from "@/lib/api/first-party-proxy.mjs";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  return proxyFirstPartyRequest(request, "/sanctum/csrf-cookie");
}
