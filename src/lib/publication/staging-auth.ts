export function isStagingLoginEnabled(env: NodeJS.ProcessEnv = process.env, hostHeader: string = ""): boolean {
  const hostname = hostHeader.split(":")[0].toLowerCase().trim();
  const allowedStagingHosts = new Set(["localhost", "127.0.0.1", "usayd-web-staging.mavvix.com"]);
  if (!allowedStagingHosts.has(hostname)) {
    return false;
  }
  return env.STAGING_LOGIN_ENABLED === "true";
}
