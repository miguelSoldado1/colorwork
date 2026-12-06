const URL_PROTOCOL_PATTERN = /^[a-z][a-z\d+.-]*:\/\//i;
const LOCAL_SITE_URL = "http://localhost:4173";

export function resolveSiteUrl() {
  const value =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.SITE_URL ?? process.env.VERCEL_URL ?? LOCAL_SITE_URL;
  const url = new URL(URL_PROTOCOL_PATTERN.test(value) ? value : `https://${value}`);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`[site-url] Site URL must use http or https: ${value}`);
  }

  return url.origin;
}
