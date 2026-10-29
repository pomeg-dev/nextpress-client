/** Hosts the media proxies are allowed to fetch from: localhost + the API host. */
export function allowedHostsFor(apiUrl: string): string[] {
  return ["localhost", apiUrl.replace("http://", "").replace("https://", "").split("/")[0]].filter(
    Boolean
  );
}

export function isAllowedHost(target: string, apiUrl: string): boolean {
  try {
    const { hostname } = new URL(target);
    return allowedHostsFor(apiUrl).some((host) => hostname === host);
  } catch {
    return false;
  }
}
