// Central SEO settings. When you get a custom domain, set VITE_SITE_URL in .env.local
// (and update the URLs in public/robots.txt and public/sitemap.xml).
const env = ((import.meta as any).env ?? {}) as Record<string, string | undefined>;
export const SITE_URL = (env["VITE_SITE_URL"] ?? "https://j-universe.alisher-juniverse.workers.dev").replace(/\/$/, "");
export const SITE_NAME = "J-UniVerse";
export const SITE_TITLE = "J-UniVerse: University student network & code hub";
export const SITE_DESC =
  "J-UniVerse brings your university together: share projects and photos, connect and message classmates, find internships, and collaborate on code with branches and pull requests.";
export const OG_IMAGE = `${SITE_URL}/og-image.png`;
