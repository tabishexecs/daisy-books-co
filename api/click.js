// POST /api/click {"slug": "...", "place": "buy"}: counts a click on a shop link, in the clicks table.
// Nothing about the visitor is stored: no IP address, no cookie, no browser details. See README.md.
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);
const PLACES = ['buy', 'arrow', 'price'];
const reply = (status) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

// Only the site's own pages may count clicks. Browsers always send Origin with a POST.
function fromThisSite(request) {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  try {
    return new URL(request.headers.get('origin')).host === host;
  } catch {
    return false;
  }
}

export async function POST(request) {
  if (!fromThisSite(request)) return reply(403);
  let body;
  try {
    body = await request.json();
  } catch {
    return reply(400);
  }
  if (typeof body?.slug !== 'string' || !PLACES.includes(body.place)) return reply(400);
  // Preview deployments may share the live database, so clicks made while testing there aren't counted.
  if (process.env.VERCEL_ENV !== 'production') return reply(204);
  try {
    // The shop comes from the product itself, e.g. "amazon.in". An unknown slug adds nothing.
    await sql`
      INSERT INTO clicks (slug, shop, place)
      SELECT slug, regexp_replace(lower(substring(url from '^https?://([^/:?#]+)')), '^www[.]', ''), ${body.place}
      FROM products
      WHERE slug = ${body.slug} AND published AND url IS NOT NULL`;
    return reply(204);
  } catch (err) {
    console.error('click not counted:', err.message);
    return reply(500);
  }
}
