/* Normalised site base path: always ends with a slash.
   Astro's import.meta.env.BASE_URL may or may not include the trailing slash. */
const raw = import.meta.env.BASE_URL;
export const BASE = raw.endsWith('/') ? raw : raw + '/';
