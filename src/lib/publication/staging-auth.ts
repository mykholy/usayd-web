export function isStagingLoginEnabled(env: NodeJS.ProcessEnv = process.env, host: string = ""): boolean {
  if (host.includes("usaydacademy.com") && !host.includes("staging")) {
    return false;
  }
  const flag = env.STAGING_LOGIN_ENABLED === "true" || env.NEXT_PUBLIC_STAGING_LOGIN_ENABLED === "true" || env.STAGING_LOGIN === "true";
  if (!flag) return false;
  if (env.NODE_ENV === "production" && host.includes("usaydacademy.com")) {
    return false;
  }
  return true;
}
