// Builds the home page: templates/index.html with the products drawn in, using the same
// functions the browser uses (public/js/render.js). The rows also go into the page as JSON,
// so the browser needs no second request for them.
// On a book's own address (/books/slug) it is the same page with that book's details drawn in,
// and with the book's title, description and share tags in the <head>, so search engines can list each book.
import { readFile } from 'node:fs/promises';
import { esc, fromApi, featuredOf, tabsOf, featureHTML, tabsHTML, shelvesHTML, thumbsHTML, detailHTML, bookPath, bookTitle, shortName, editionOf } from '../public/js/render.js';

// The live site's address, as in the <head> of templates/index.html, public/robots.txt and README.md.
export const SITE = 'https://daisybooks.xyz';

// Read once, on the first request.
let template;
const getTemplate = () => (template ??= readFile(new URL('../templates/index.html', import.meta.url), 'utf8'));

// A row of the book's specifications, e.g. spec(p, 'ISBN'), or '' when it has none.
const spec = (p, name) => (Array.isArray(p.specs) ? p.specs : []).find(([k]) => k === name)?.[1] || '';

// What Google reads about a book (schema.org/Book). Only rows the book has are included.
// No price: most books link to Amazon, whose prices can't be shown (see README, Amazon links).
function bookData(p, url, description) {
  const person = (name) => (name ? { '@type': 'Person', name } : undefined);
  const pages = spec(p, 'Pages');
  const publisher = spec(p, 'Publisher').split(',')[0].trim();
  return {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: shortName(p.name),
    bookEdition: editionOf(p.name) || undefined,
    author: person(spec(p, 'Author') || p.brand),
    illustrator: person(spec(p, 'Illustrator')),
    isbn: spec(p, 'ISBN') || undefined,
    numberOfPages: /^\d+$/.test(pages) ? Number(pages) : undefined,
    publisher: publisher ? { '@type': 'Organization', name: publisher } : undefined,
    image: p.img || undefined,
    description,
    url,
  };
}

// The book's own title, description and share tags, in place of the home page's.
function bookHead(p) {
  const url = SITE + bookPath(p.slug);
  const title = esc(bookTitle(p));
  const description = p.why || p.note || `${p.name}, ${p.kind}.`;
  // A cover is taller than wide, so it is shared as a small square card rather than a wide one.
  const image = p.img
    ? `<meta property="og:image" content="${esc(p.img)}">\n<meta property="og:image:alt" content="${esc(p.name)}">\n<meta name="twitter:card" content="summary">`
    : `<meta property="og:image" content="${SITE}/images/share.png">\n<meta name="twitter:card" content="summary_large_image">`;
  return `<title>${title}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="book">
<meta property="og:url" content="${esc(url)}">
<meta property="og:site_name" content="Daisy Books Co.">
${image}
<script type="application/ld+json">${JSON.stringify(bookData(p, url, description)).replace(/</g, '\\u003c')}</script>
`;
}

// rows: product rows from the database, or null if they couldn't be read. Then the page goes out
// without products and the browser fetches them from /api/products itself, as it used to.
// slug: on a book's own address, the book to show. api/page.js has already checked that it is listed.
export async function renderPage(rows, slug) {
  const P = (rows || []).map(fromApi);
  const f = featuredOf(P);
  const tabs = tabsOf(P);
  const book = slug ? P.find((p) => p.slug === slug) : null;
  const parts = {
    feature: featureHTML(f),
    tabs: tabsHTML(tabs, 'All'),
    // The home page, as app.js's draw() shows it: sections of books, with the catalogue's grid hidden.
    shelves: shelvesHTML(P, f),
    home: P.length ? ' hidden' : '',
    thumbs: P.length ? thumbsHTML(P) : '',
    // The details window, closed until app.js opens it, so it looks the same as after a click.
    detail: book ? detailHTML(book) : '',
    // "<" is escaped so no product text can end the script element early.
    data: rows ? `<script type="application/json" id="products-data">${JSON.stringify(rows).replace(/</g, '\\u003c')}</script>` : '',
  };
  let html = (await getTemplate()).replace(/<!--@(\w+)-->/g, (m, name) => parts[name] ?? m);
  if (book) html = html.replace(/<!--seo-->[\s\S]*?<!--\/seo-->\r?\n/, () => bookHead(book));
  return html;
}

// The sitemap: the home page and each published book's own address. Served at /sitemap.xml by api/sitemap.js.
export const sitemapXML = (rows) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc></url>
${rows.map((r) => `  <url><loc>${esc(SITE + bookPath(r.slug))}</loc></url>`).join('\n')}
</urlset>
`;
