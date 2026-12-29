-- Products shown on the site. Safe to run more than once.
CREATE TABLE IF NOT EXISTS products (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug         text        NOT NULL UNIQUE,              -- short id, e.g. "mac-mini-m6"
  name         text        NOT NULL,
  note         text,                                     -- one short line for the card (~30 characters)
  kind         text        NOT NULL,                     -- e.g. "Laptop"
  category     text        NOT NULL,                     -- its tabs, separated by commas: Work, Everyday
  price_inr    integer     NOT NULL CHECK (price_inr >= 0),
  why          text,                                     -- longer text, shown on the featured pick
  image        text,                                     -- photo address from Vercel Blob
  url          text,                                     -- shop or affiliate link (required, see below)
  image_inset  boolean     NOT NULL DEFAULT false,       -- true for tightly cropped photos
  featured     boolean     NOT NULL DEFAULT false,       -- the big pick at the top
  position     integer     NOT NULL DEFAULT 0,           -- lower numbers show first
  published    boolean     NOT NULL DEFAULT true,        -- false hides it without deleting
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- Specifications shown in the product details window, as [["Weight", "150 g"], ...].
-- Typed in by hand from the maker's page; see README.md.
ALTER TABLE products ADD COLUMN IF NOT EXISTS specs jsonb;
ALTER TABLE products ADD COLUMN IF NOT EXISTS specs_source text;   -- the page the specifications came from

-- The maker, e.g. "Casio". Shown on the card above the name and price.
ALTER TABLE products ADD COLUMN IF NOT EXISTS brand text;

-- Credit for photos under a Creative Commons licence, shown in the product details window; see README.md.
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_credit jsonb;

-- Every product needs a shop link starting with http:// or https://.
-- NOT VALID: products added before this rule are let through until they are next edited.
-- Once every product has a link, run: ALTER TABLE products VALIDATE CONSTRAINT products_url_required;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_url_required') THEN
    ALTER TABLE products ADD CONSTRAINT products_url_required
      CHECK (url IS NOT NULL AND url ~ '^https?://\S+$') NOT VALID;
  END IF;
END $$;

-- Only one product can be featured at a time.
CREATE UNIQUE INDEX IF NOT EXISTS products_one_featured ON products (featured) WHERE featured;

-- Keep updated_at current on every edit.
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS products_touch ON products;
CREATE TRIGGER products_touch BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- Clicks on shop links, one row each, saved by api/click.js. Nothing about the visitor is kept.
CREATE TABLE IF NOT EXISTS clicks (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clicked_at  timestamptz NOT NULL DEFAULT now(),
  slug        text        NOT NULL,                      -- the product; kept even if the product is deleted
  shop        text        NOT NULL,                      -- e.g. "amazon.in"
  place       text        NOT NULL CHECK (place IN ('buy', 'arrow', 'price'))
);

-- The clicks added up for each book, most clicked first. Days start at midnight in India.
CREATE OR REPLACE VIEW click_counts AS
SELECT coalesce(p.name, c.slug) AS book,
       c.shop,
       count(*) FILTER (WHERE c.clicked_at >= date_trunc('day', now(), 'Asia/Kolkata')) AS today,
       count(*) FILTER (WHERE c.clicked_at >= now() - interval '7 days') AS last_7_days,
       count(*) FILTER (WHERE c.clicked_at >= now() - interval '30 days') AS last_30_days,
       count(*) AS all_time,
       count(*) FILTER (WHERE c.place = 'buy') AS buy_button,
       count(*) FILTER (WHERE c.place = 'arrow') AS arrow,
       count(*) FILTER (WHERE c.place = 'price') AS price_link
FROM clicks c LEFT JOIN products p ON p.slug = c.slug
GROUP BY c.slug, p.name, c.shop
ORDER BY all_time DESC, book;
