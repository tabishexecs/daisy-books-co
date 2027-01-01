// GET /sitemap.xml (see vercel.json): the home page and each published book's own address, for search engines.
import { getProducts, CACHE } from '../lib/products.js';
import { sitemapXML } from '../lib/page.js';

export async function GET() {
  try {
    return new Response(sitemapXML(await getProducts()), {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': CACHE },
    });
  } catch (err) {
    // Search engines keep the sitemap they have and try again later.
    console.error('products query failed, no sitemap', err);
    return new Response('Sitemap unavailable right now.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
