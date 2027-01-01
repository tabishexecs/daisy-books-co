/* Turns products into page markup. Shared by the browser (js/app.js) and the server (lib/page.js),
   so the page arrives with products already in it and the browser draws exactly the same thing.
   No DOM here: it must also run in Node. */
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const rs=n=>'₹'+n.toLocaleString('en-IN');
/* Amazon's Associates terms: a price may be shown only if it comes from Amazon's own link or API, so prices typed in by hand
   are never shown for products that link to Amazon. The links also have to make clear that they lead to Amazon. */
export const isAmazon=url=>{try{return /(^|\.)(amazon\.(com|in|ca|de|fr|it|es|nl|se|pl|sg|ae|sa|eg|ie|co\.uk|co\.jp|co\.za|com\.(au|be|br|mx|tr))|amzn\.(to|in|eu|asia)|a\.co)$/.test(new URL(url).hostname)}catch(e){return false}};
/* Etsy prices change and handmade items sell out, so those products link to Etsy for the price too. */
export const isEtsy=url=>{try{return /(^|\.)(etsy\.com|etsy\.me)$/.test(new URL(url).hostname)}catch(e){return false}};
/* The Folio Society doesn't sell in rupees, so its products link to Folio for the price. */
export const isFolio=url=>{try{return /(^|\.)foliosociety\.com$/.test(new URL(url).hostname)}catch(e){return false}};
/* The shop named in place of a price, or '' when the typed-in price is shown. */
export const priceShop=url=>isAmazon(url)?'Amazon':isEtsy(url)?'Etsy':isFolio(url)?'Folio':'';
export const DISCLOSURE='As an Amazon Associate I earn from qualifying purchases.';
export const ph=p=>`<div class="ph${p.inset?' inset':''}">${p.img?`<img src="${esc(p.img)}" alt="${esc(p.name)}">`:''}</div>`;
/* Our Associates tag, added to every amazon.in link so the sale earns a commission. It only works on Amazon India,
   so links to other Amazon sites, and short links, which carry their own tag, are left as they are. */
const AMAZON_TAG='daisybooks03-21';
export const shopUrl=url=>{try{const u=new URL(url);if(!/(^|\.)amazon\.in$/.test(u.hostname))return url;u.searchParams.set('tag',AMAZON_TAG);return u.href}catch(e){return url}};
/* Shop links open in a new tab. "sponsored" tells search engines they may be affiliate links. data-slug is for counting clicks (js/app.js). */
export const link=p=>p.url?`href="${esc(shopUrl(p.url))}" target="_blank" rel="sponsored noopener" data-slug="${esc(p.slug)}"`:'';
/* The arrow is a link when the product has a shop url, otherwise a plain mark. */
export const ARROW='<svg viewBox="0 0 24 24"><path d="M7 17 17 7m0 0H7m10 0v10"/></svg>';
/* The price, or for Amazon, Etsy and Folio products a link to see it there. */
const LOGO={Amazon:'<img src="/images/amazon.svg" alt="Amazon" width="16" height="16">',Etsy:'<img class="etsy" src="/images/etsy.png" alt="Etsy" width="14" height="14">',Folio:'<img class="folio" src="/images/folio.png" alt="Folio" width="20" height="20">'};
export const price=p=>{const shop=priceShop(p.url);return shop?`<a class="price" ${link(p)} aria-label="See the price of ${esc(p.name)} on ${shop} (opens in a new tab)">on ${LOGO[shop]}</a>`:`<span class="price">${rs(p.price)}</span>`};
/* Photographer, licence and changes, for photos under a Creative Commons licence, which require it. */
export const creditHTML=c=>{if(!c||!c.author)return '';const a=(u,t)=>u?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`:esc(t);return `<p class="credit mute">Photo: ${a(c.source,c.author)}${c.license?', '+a(c.license_url,c.license):''}${c.changes?', '+esc(c.changes):''}</p>`};
export const go=p=>p.url?`<a class="go" ${link(p)} aria-label="View ${esc(p.name)} ${priceShop(p.url)?'on '+priceShop(p.url):'at shop'} (opens in a new tab)">${ARROW}</a>`:`<span class="go" aria-hidden="true">${ARROW}</span>`;
/* A database row (see api/products.js) as the page uses it. A product can be under several tabs: its category lists them, separated by commas. */
export const fromApi=r=>({slug:r.slug,specs:r.specs,name:r.name,brand:r.brand,note:r.note,kind:r.kind,cats:r.category.split(',').map(c=>c.trim()).filter(Boolean),price:priceShop(r.url)?null:r.price_inr,why:r.why,img:r.image,credit:r.image_credit,url:r.url,inset:r.image_inset,featured:r.featured});
/* The featured pick is the one marked featured, or the first product if none is. */
export const featuredOf=P=>P.find(p=>p.featured)||P[0]||null;
export const tabsOf=P=>['All',...new Set(P.flatMap(p=>p.cats))];
const spec=(p,name)=>(Array.isArray(p.specs)?p.specs:[]).filter(([k])=>k===name).map(([,v])=>v).join();
/* The catalogue's order, worked out from each book's kind, author and Series row, so new books find their own place.
   Kinds come in this order, and a book takes the first that fits; anything else goes last. */
const GENRES=[/^(epic |children's )?fantasy/i,/young adult/i,/romance|romantic/i,/science fiction|comic/i,/children's/i,/classic|gothic|detective/i];
/* Within a kind, an author's books stay together, authors with the most books first. Each author's matching set ("book 2 of 5") comes first,
   then other editions in reading order, then handmade ones. Books of one edition (the part of the name after the last colon) stay together,
   editions with the most books first, so two illustrated sets of a series don't interleave. Ties keep the database's order. */
export const arrange=P=>{
  const by=p=>p.brand||p.slug,authors=P.map(by);
  const ed=p=>by(p)+'\n'+(p.name.includes(':')?p.name.slice(p.name.lastIndexOf(':')+1).trim().toLowerCase():''),eds=P.map(ed);
  const key=p=>{
    const genre=GENRES.findIndex(g=>g.test(p.kind)),series=spec(p,'Series'),book=series.match(/book (\d+)/),n=eds.filter(e=>e===ed(p)).length;
    return [genre<0?GENRES.length:genre,-authors.filter(a=>a===by(p)).length,authors.indexOf(by(p)),/handmade/i.test(p.name+spec(p,'Format'))?1:0,/book \d+ of \d/.test(series)?0:1,-n,n>1?eds.indexOf(ed(p)):-1,book?+book[1]:Infinity];
  };
  return P.map(p=>[p,key(p)]).sort(([,a],[,b])=>{const i=a.findIndex((v,n)=>v!==b[n]);return i<0?0:a[i]<b[i]?-1:1}).map(([p])=>p);
};
/* The catalogue's and search's list. */
export const visible=(P,{cat='All',q=''}={})=>arrange(P).filter(p=>(cat==='All'||p.cats.includes(cat))&&[p.name,p.kind,p.brand||''].join(' ').toLowerCase().includes(q));
/* Marks the featured pick: Untitled UI check-verified-02, with the badge in a fire gradient (a glow from yellow at the base out to red) and the tick in white. */
const SEAL='<svg viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="seal" cx=".5" cy="1" r="1.05"><stop stop-color="#ffc23a"/><stop offset=".25" stop-color="#ff8f1f"/><stop offset=".52" stop-color="#f9561a"/><stop offset="1" stop-color="#d3220f"/></radialGradient></defs><path fill="url(#seal)" stroke="none" d="M17.901 4.999a2.03 2.03 0 0 0 1.1 1.1l1.744.723a2.033 2.033 0 0 1 1.1 2.656l-.722 1.744a2.03 2.03 0 0 0 0 1.556l.722 1.744a2.033 2.033 0 0 1-1.1 2.656L19 17.901A2.033 2.033 0 0 0 17.9 19l-.723 1.745a2.032 2.032 0 0 1-2.656 1.1l-1.744-.722a2.032 2.032 0 0 0-1.555 0l-1.745.723a2.033 2.033 0 0 1-2.654-1.1L6.1 19.001A2.033 2.033 0 0 0 5 17.9l-1.744-.723a2.033 2.033 0 0 1-1.1-2.654l.721-1.744a2.033 2.033 0 0 0 0-1.556l-.722-1.746a2.033 2.033 0 0 1 1.1-2.657L5 6.098A2.03 2.03 0 0 0 6.1 5l.723-1.745a2.033 2.033 0 0 1 2.656-1.1l1.744.722a2.033 2.033 0 0 0 1.555-.001l1.746-.72a2.032 2.032 0 0 1 2.655 1.1l.723 1.746v-.003Z"/><path stroke="#fff" stroke-width="2.25" d="m9 12 2 2 4.5-4.5"/></svg>';
/* Each book has its own address, so search engines can list it: the home page with that book's details open (api/page.js).
   The names on cards are links to it. A click opens the details in place (js/app.js); a middle click opens the book in a new tab. */
export const bookPath=slug=>'/books/'+encodeURIComponent(slug);
export const slugFromPath=path=>{const m=/^\/books\/([^/]+)\/?$/.exec(path);try{return m?decodeURIComponent(m[1]):''}catch(e){return ''}};
/* The browser tab's title: the same as the <title> in templates/index.html, or a book's own title on its address. */
export const SITE_TITLE="Daisy Books Co. | Special and Collector's Edition Books";
export const bookTitle=p=>`${p.name} | Daisy Books Co.`;
const opener=(p,i)=>`<a class="open" href="${bookPath(p.slug)}"${i==null?'':` data-i="${i}"`} aria-haspopup="dialog">`;
export const featureHTML=f=>f?`${ph(f)}<article><p class="small pick">${SEAL}Pick of the Month</p><div class="title"><h2>${opener(f)}${esc(f.name)}</a></h2>${go(f)}</div><p class="mute">${esc(f.why)}</p>
<dl><div><dt class="mute">Price</dt><dd>${price(f)}</dd></div><div><dt class="mute">Type</dt><dd>${esc(f.kind)}</dd></div></dl></article>`:'';
export const tabsHTML=(tabs,cat)=>tabs.map(t=>`<button aria-pressed="${t===cat}" data-cat="${esc(t)}">${esc(t)}</button>`).join('');
/* Names are written "The Jungle Book: 130th Anniversary Edition". Cards and the details window show just the book's name;
   the edition, whatever follows the last colon, is a row in the specifications. */
export const shortName=n=>n.replace(/:\s[^:]*$/,'');
export const editionOf=n=>n.slice(shortName(n).length).replace(/^:\s+/,'');
export const cardsHTML=(P,list)=>list.map(p=>`<article class="item">${ph(p)}${go(p)}${p.brand?`<p class="small">${esc(p.brand)}</p>`:''}<div class="line"><h3>${opener(p,P.indexOf(p))}${esc(shortName(p.name))}</a></h3>${price(p)}</div></article>`).join('');
/* The details window's contents. Drawn by the browser when a card is clicked, and by the server on a book's own address. */
/* Books without specifications show these rows, with a dash, to show where they will go. */
const SPEC_ROWS=['Dimensions','Weight','Material','Warranty'];
export const detailHTML=p=>{
  const specs=Array.isArray(p.specs)&&p.specs.length?p.specs:SPEC_ROWS.map(k=>[k,'—']),edition=editionOf(p.name);
  /* What the edition adds comes first when it's listed, then the edition, then the rest in their own order. */
  const isNew=([k])=>k==='New in this edition',rows=[...specs.filter(isNew),...(edition?[['Edition',edition]]:[]),...specs.filter(r=>!isNew(r))];
  return `<div class="sum">
<div class="ph${p.inset?' inset':''}">${p.img?`<img src="${esc(p.img)}" alt="${esc(p.name)}">`:''}</div>
<div class="what"><div class="name"><h2 id="detailTitle">${esc(shortName(p.name))}</h2><p class="mute" id="detailWhy">${esc(p.why||p.note||'')}</p></div>
<div class="buy">${p.url?`<a class="shop" ${link(p)}>${priceShop(p.url)?'Buy on '+priceShop(p.url):'Buy'} ${ARROW}</a>${isAmazon(p.url)?`<p class="small mute">${DISCLOSURE}</p>`:''}`:`<span class="shop" aria-disabled="true">Buy ${ARROW}</span>`}</div></div></div>
<dl class="specs">${rows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${creditHTML(p.credit)}`;
};
/* The home page's sections, in order. A book joins the first section whose rule it meets and that has room, going by its kind, category, link
   and the Format row of its specifications, so new books sort themselves. */
/* A matching set, whose Series row reads "book 2 of 5", is represented by its first book, so it doesn't fill a section. */
const laterInSet=p=>/book (?!1 )\d+ of \d/.test(spec(p,'Series'));
const SHELVES=[
  ['Love Stories',p=>/romance|romantic/i.test(p.kind)],
  ['Handmade on Etsy',p=>isEtsy(p.url)&&/handmade/i.test(spec(p,'Format'))],
  ['In a Slipcase',p=>/slipcase/i.test(spec(p,'Format'))],
  ['Foil Covers and Painted Edges',p=>/foil|edges/i.test(spec(p,'Format'))],
  ['Timeless Classics',p=>p.cats.includes('Classics')&&!p.cats.includes('Fantasy')],
  ['Into Other Worlds',p=>p.cats.includes('Fantasy')],
];
/* Six books make two rows of three. The newest come first, so a new book is never the one left out. The featured pick is already
   at the top of the page. A section with no books isn't shown. */
export const shelvesHTML=(P,f)=>{const shown=new Set();return P.length<2?'':SHELVES.map(([title,has],i)=>{
  const list=P.filter(p=>p!==f&&!shown.has(p)&&!laterInSet(p)&&has(p)).reverse().slice(0,6);
  list.forEach(p=>shown.add(p));
  return list.length?`<section class="shelf" aria-labelledby="shelf${i}"><h2 id="shelf${i}">${title}</h2><div class="row">${cardsHTML(P,list)}</div></section>`:'';
}).join('')};
/* Marquee: eight tiles, all with a photo (an empty tile looks broken). With fewer than eight photos they repeat to fill
   the strip. The set is then repeated twice so the loop has no seam. */
export const thumbsHTML=P=>{const pics=P.filter(p=>p.img);if(!pics.length)return '';const set=Array.from({length:8},(_,i)=>`<i><img src="${esc(pics[i%pics.length].img)}" alt=""></i>`).join('');return `<div>${set+set}</div>`};
