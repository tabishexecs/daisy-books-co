// GET / (see vercel.json): the home page with the products already in it.
// GET /books/slug: the same page with that book's details open, for search engines and shared links.
import { getProducts, CACHE } from '../lib/products.js';
import { renderPage } from '../lib/page.js';
import { slugFromPath } from '../public/js/render.js';

// vercel.json passes the book as ?slug=; the address itself is read too, in case the rewrite doesn't.
const slugOf = (request) => {
  const url = new URL(request.url);
  return url.searchParams.get('slug') || slugFromPath(url.pathname);
};

export async function GET(request) {
  const slug = request ? slugOf(request) : '';
  let rows = null;
  try {
    rows = await getProducts();
  } catch (err) {
    console.error('products query failed, sending the page without them', err);
  }
  // A book that isn't listed, or no longer is, gets the home page with "not found", so search engines drop its address.
  const missing = !!(slug && rows && !rows.some((r) => r.slug === slug));
  return new Response(await renderPage(rows, missing ? null : slug), {
    status: missing ? 404 : 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // A page without products is never kept, so the next visitor gets a fresh try.
      'Cache-Control': rows ? CACHE : 'no-store',
    },
  });
}

// HEAD /: the same answer without the page itself. Link checkers use it to ask whether the site is up.
export async function HEAD(request) {
  const { status, headers } = await GET(request);
  return new Response(null, { status, headers });
}
