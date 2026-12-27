import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";

const FULL_SHA = /^[a-f0-9]{40}$/;

function readGitHead(): string | undefined {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
}

export function resolveReleaseRevision(
  env: Record<string, string | undefined> = process.env,
  getGitHead: () => string | undefined = readGitHead,
): string | null {
  const explicit = env.USAYD_RELEASE_REVISION?.trim();
  if (explicit) return FULL_SHA.test(explicit) ? explicit : null;
  const fallback = getGitHead()?.trim();
  return fallback && FULL_SHA.test(fallback) ? fallback : null;
}

const releaseRevision = resolveReleaseRevision();

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    if (!releaseRevision) return [];
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Usayd-Revision", value: releaseRevision }],
      },
    ];
  },
};

export default config;
