# Daisy Books Co.

Special editions worth owning, picked by a collector. Hosted on Vercel; products live in a Neon Postgres database and product photos in Vercel Blob.

## How it fits together

```
templates/index.html  Page structure; products are filled in before it is sent
public/               Served as-is (no build step)
  css/site.css        All styles
  js/render.js        Turns products into markup; used by both the server and the browser
  js/app.js           Search, tabs, cards, windows
  fonts/  images/     Fonts and logo
api/page.js           The home page (/), with products already in it, and each book's own page (/books/slug)
api/sitemap.js        /sitemap.xml, listing each book's page for Google
api/products.js       Published products as JSON, for when the page arrives without them
api/subscribe.js      Saves newsletter sign-ups to Resend
api/click.js          Counts clicks on shop links
lib/                  The database query and the page builder, shared by the two above
db/schema.sql         The products and clicks tables
db/products.json      Starting product list, loaded by the seed script
scripts/seed.mjs      Creates the table and loads db/products.json
```

The home page is built on each request (and cached, see below), so visitors see products as soon as the page appears, without waiting for a second request. If the database can't be reached, the page is sent without products and the browser asks `/api/products` itself.

The database (`daisy-books-db`, Neon Free plan) was created through Vercel's Neon integration, so Vercel sets `DATABASE_URL` for the site automatically. The page and the API response are cached for 5 minutes, so edits show up on the site within a few minutes.

## Editing products

Open the database from Vercel: **Storage → daisy-books-db → Open in Neon → Tables → products**. You can edit cells, add rows, and delete rows there.

| Column | What it is |
| --- | --- |
| `slug` | Short unique id, e.g. `lamy-safari` |
| `name`, `kind`, `category` | Name, type (e.g. "Fountain pen"), and tab. Tabs say what the product is for: Work, Listen, Gaming, Everyday, or a new one. For more than one tab, separate them with commas: `Work, Everyday` |
| | For books, write the name as `Book name: Edition`, e.g. `The Jungle Book: 130th Anniversary Edition`. Cards and the details window show only the part before the last colon, and the edition becomes a row at the top of the specifications, so don't add it to `specs`. If an edition adds something, list it in `specs` as `New in this edition`; that row is always shown first. The featured pick shows the full name |
| `brand` | The maker, e.g. "Casio". Shown on the card above the name and price |
| `note` | One short line, shown in the details window when there is no `why` |
| `why` | Longer text, shown when the product is featured |
| `price_inr` | Price in rupees, whole number. Not shown for Amazon, Etsy and Folio Society links, see [Amazon links](#amazon-links), [Etsy links](#etsy-links) and [Folio Society links](#folio-society-links) |
| `image` | Photo address from Vercel Blob (see below) |
| `image_credit` | Photographer and licence, needed for Creative Commons photos. See [Adding a photo](#adding-a-photo) |
| `url` | **Required.** Shop or affiliate link, starting with `https://`. The arrow opens it in a new tab |
| `image_inset` | Tick for tightly cropped photos, so they show a little smaller |
| `featured` | The big pick at the top. Only one product can have it |
| `position` | Discover shows the highest first, so give a new book the highest number. The Catalogue sorts itself, see [Order in the Catalogue](#order-in-the-catalogue) |
| `published` | Untick to hide a product without deleting it |
| `specs` | Specifications in the details window, as `[["Weight", "150 g"], ...]`. See [Adding specifications](#adding-specifications) |
| `specs_source` | The maker's page the specifications came from |

### Sections on Discover

Discover shows the featured pick, then sections of up to six books, newest (highest `position`) first. Books sort themselves into sections. Each book appears once, in the first section below that it fits and that has room:

| Section | Which books |
| --- | --- |
| Love Stories | `kind` mentions "romance" or "romantic" |
| Handmade on Etsy | `url` is an Etsy link and `Format` in `specs` mentions "handmade" |
| In a Slipcase | `Format` in `specs` mentions "slipcase" |
| Foil Covers and Painted Edges | `Format` in `specs` mentions "foil" or "edges" |
| Timeless Classics | `category` includes Classics but not Fantasy |
| Into Other Worlds | `category` includes Fantasy |

For a matching set, write the `Series` row as `A Song of Ice and Fire, book 2 of 5`. Only book 1 is then shown on Discover, so the set doesn't fill a section.

Books that aren't on Discover are still in the Catalogue. To change the headings or rules, edit `SHELVES` in `public/js/render.js`.

### Order in the Catalogue

The Catalogue sorts itself, so new books find their own place. Books are grouped by `kind`: fantasy, young adult, romance, science fiction and comic, children's classics, classics, then everything else. Within a group:

- An author's books (same `brand`) stay together, and authors with the most books come first.
- Each author's matching set (`book 2 of 5` in the `Series` row) comes first, then other editions in reading order, then handmade ones.
- Books of the same edition stay together, editions with the most books first. The edition is the part of the name after the last colon, so name every book in a set the same way, e.g. `Harry Potter and the Chamber of Secrets: MinaLima Edition`.

To change the order of the groups, edit `GENRES` in `public/js/render.js`.

### Shop links are required

The database won't save a product without a link that starts with `http://` or `https://`. Products added before this rule can stay without one, but the first time you edit such a product you'll need to add its link too. If Neon shows an error mentioning `products_url_required`, the link is missing or doesn't start with `https://`.

## Amazon links

Products whose `url` goes to Amazon follow the Amazon Associates terms:

- **Link:** use the plain amazon.in link, e.g. `https://www.amazon.in/dp/B01FFIQFGY`. The site adds the Associates tag by itself (`AMAZON_TAG` in `public/js/render.js`). Links to other Amazon sites, such as amazon.com, don't get the tag and earn nothing.
- **Price:** the site shows "on" and the small Amazon logo (`public/images/amazon.svg`) instead of `price_inr`. Amazon only allows prices that come from its own links or API. The column still needs a value, but visitors never see it.
- **Photo:** never upload a photo from an Amazon page. Amazon doesn't allow its images to be stored or altered. Use your own photo, or one the brand allows you to use.
- **Text:** don't copy descriptions, reviews or star ratings from Amazon.
- **Disclosure:** "As an Amazon Associate I earn from qualifying purchases." is beside the Buy button in the product details window. Keep the wording as it is.

## Google and shared links

The page title, description and share image are set in the `<head>` of `templates/index.html`. The image shown when someone shares the site is `public/images/share.png` (1200 × 630). `public/robots.txt` tells Google where the sitemap is. If the site's address changes, update it in those two files and in `SITE` in `lib/page.js`.

### Each book's own page

Every published book has its own address, made from its `slug`: `https://daisybooks.xyz/books/dune-collectible`. It shows the home page with that book's details window open, exactly as a click on its card does, so Google can list each book on its own. Clicking a card puts the book's address in the address bar, so a copied link leads to that book, and Back closes the window.

The page's title, description and share image come from the book: its `name`, its `why` (or `note`) and its `image`. Its `Author`, `Illustrator`, `ISBN`, `Pages` and `Publisher` rows in `specs` are passed to Google as book details.

`/sitemap.xml` lists every published book's page and updates itself. A book that is unpublished or deleted leaves the sitemap, and its page answers "not found", so Google drops it. Changing a book's `slug` changes its address too, so links to the old one stop working: keep slugs as they are once a book is live.

Submit `https://daisybooks.xyz/sitemap.xml` once in [Google Search Console](https://search.google.com/search-console) (**Sitemaps**) to have the book pages found sooner.

## Etsy links

Products whose `url` goes to Etsy show "on" and the small Etsy logo (`public/images/etsy.png`) instead of `price_inr`, because handmade prices change and items sell out. The column still needs a value (use 0), but visitors never see it. Get the maker's permission before using their photo or design.

## Folio Society links

Products whose `url` goes to foliosociety.com show "on" and the small Folio logo (`public/images/folio.png`) instead of `price_inr`, because Folio doesn't sell in rupees. The column still needs a value (use 0), but visitors never see it.

## Adding specifications

Type them into the product's `specs` column in Neon, as a list of label and value pairs, 4 to 7 rows:

```json
[["Weight", "150 g"], ["Battery life", "Up to 70 days"], ["Warranty", "2 years"]]
```

Take the values from the maker's own page and put that page's address in `specs_source`, so they can be checked later. Products without specifications show placeholder rows (Dimensions, Weight, Material, Warranty) with a dash.

In `db/products.json`, `npm run db:seed` only loads `specs` for products that also have a `specs_source`. Rows without one are samples for the local preview.

## Adding a photo

Photos are kept in Vercel Blob (`daisy-books-images`), not in the code, so adding one needs no redeploy.

1. In Vercel, open **Storage → daisy-books-images** and upload the photo, ideally into the `products/` folder.
2. Copy the file's URL. It looks like `https://….public.blob.vercel-storage.com/products/name.jpg`.
3. Paste it into the product's `image` column in Neon.

Only use photos you took, or that you have permission or a licence to use. Photos from Amazon, shops or a brand's website don't count unless their terms allow it.

For a Creative Commons photo, fill in `image_credit` too. The details window shows it:

```json
{"author": "Name", "source": "https://page-of-the-photo", "license": "CC BY 4.0", "license_url": "https://creativecommons.org/licenses/by/4.0/", "changes": "cropped"}
```

An edited CC BY-SA photo stays under the same licence. When you swap a photo, update or clear its credit.

Photos on a white or plain background look best, since cards are white.

## Newsletter

The form at the bottom of the page saves each email as a contact in [Resend](https://resend.com/audience). Nothing is stored in the database. Someone who unsubscribed isn't added again by the form; to add them back, change their status in Resend.

It uses two environment variables, set in Vercel under **Settings → Environment Variables**. Redeploy after changing them.

| Variable | What it is |
| --- | --- |
| `RESEND_API_KEY` | **Required.** A Resend API key with full access. Keep it secret |
| `RESEND_SEGMENT_ID` | The id of the Resend segment new sign-ups join. Resend sends newsletters to a segment, so without this you add contacts to one by hand before sending |

Put Resend's unsubscribe link in every newsletter. Finished newsletters are in `newsletters/`. The form doesn't work in `npm run serve`, which never saves anything.

### Newsletter pictures

Emails already sent load their pictures from the site every time they're opened, so changing or deleting a picture changes every email that used it. Each newsletter therefore has its own folder in `public/images/newsletter/`, named after the month and its title, e.g. `2027-01-into-other-worlds/`. Pictures used in every newsletter, the logo and the name, are in `shared/`.

- Start each newsletter with a new folder, even for a picture you used before.
- After a newsletter is sent, don't change, rename or delete anything in its folder. For a new version of a picture, give it a new name.
- Change something in `shared/` only if you want every sent newsletter to show the change.

## Clicks on shop links

Each click on a link to a shop is saved in the `clicks` table: the book, the shop, the time, and which link it was (`buy` is the Buy button, `arrow` the arrow on a card, `price` the "on Amazon" or "on Etsy" link). Nothing about the visitor is stored.

To see the totals, open the database (**Storage → daisy-books-db → Open in Neon**) and open **click_counts** under **Tables**. It lists each clicked book with its clicks today, in the last 7 and 30 days, and in total. If it isn't listed there, run `SELECT * FROM click_counts` in the **SQL Editor**.

These are clicks, not people or sales: someone who clicks twice counts twice, and your own clicks count unless you turn them off (below). Links opened from the right-click menu aren't counted. Only the live site counts; previews and `npm run serve` don't.

To leave out your own clicks, open `https://daisybooks.xyz/?notme` once in every browser you use, on each device. A message confirms it. `https://daisybooks.xyz/?countme` turns counting back on. The browser remembers this until its site data is cleared. Safari can forget it after a week without a visit, and private windows forget it when closed; then open the link again.

## For developers

```sh
npm install
npx vercel link            # once, to connect this folder to the Vercel project
npx vercel env pull .env.local
npm run db:seed            # create the table and load db/products.json (safe to re-run)
npx vercel dev             # run locally with the API
npm run serve              # or: preview at localhost:3000, reading the database (sample products if .env.local is missing)
```

`npm run db:seed` only adds products whose `slug` isn't in the table yet. It never changes or deletes existing rows, so edits made in Neon are safe.

## Fonts

- Switzer, © Indian Type Foundry, [ITF Free Font License](https://www.fontshare.com/licenses/itf-ffl). The site's text font. The licence allows serving it on your own site but not putting the file anywhere the public can download it, and this repository is public. So the file lives in the Vercel Blob store (`https://icmpxvtmfldulkaw.public.blob.vercel-storage.com/fonts/Switzer-Variable.woff2`) and **must not be committed here**. To replace it, download it from [Fontshare](https://www.fontshare.com/fonts/switzer) and upload it to the same path.
- Geist, © Vercel, [SIL Open Font License 1.1](https://openfontlicense.org). In `public/fonts/`, used only for the rupee sign, which Switzer lacks.
- Geist Pixel Square, © Vercel, [SIL Open Font License 1.1](https://openfontlicense.org). In `public/fonts/`, used only for the name in the footer and on the share image.
