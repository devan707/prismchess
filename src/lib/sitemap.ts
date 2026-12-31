const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The list of pages in the form search engines read. */
export function sitemap(origin: string, entries: { path: string; changed?: string | null }[]): string {
  const urls = entries.map(({ path, changed }) => `<url><loc>${xml(encodeURI(origin + path))}</loc>${changed ? `<lastmod>${changed.slice(0, 10)}</lastmod>` : ""}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
