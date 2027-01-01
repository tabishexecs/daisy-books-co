import {fromApi,featuredOf,tabsOf,visible,featureHTML,tabsHTML,cardsHTML,shelvesHTML,thumbsHTML,detailHTML,bookPath,slugFromPath,SITE_TITLE,bookTitle} from './render.js';
import {drawDissolve,clearDissolve} from './dissolve.js';
const $=id=>document.getElementById(id);
/* Products arrive inside the page (see lib/page.js), or else from /api/products (see api/products.js). */
let P=[],f=null,tabs=['All'],loaded=false;
/* Writes markup only when it differs from what the element already shows.
   While priming, it only notes what the server already put there, so nothing is redrawn. */
let priming=false;
const put=(el,html)=>{if(!priming&&el._html!==html)el.innerHTML=html;el._html=html};
function showProducts(list){
  P=list;loaded=true;
  f=featuredOf(P);
  tabs=tabsOf(P);
  dissolve();
  const thumbs=thumbsHTML(P);
  document.querySelectorAll('.thumbs').forEach(t=>put(t,thumbs));
  put($('feature'),featureHTML(f));
  /* The page just grew, so recheck which menu item is current. */
  draw();mark();
}
let cat='All',page='home';
/* Browse is its own page inside this one file: #browse in the address. */
const pageFromHash=()=>location.hash==='#browse'?'browse':'home';
function setPage(name){
  page=name;
  document.body.classList.toggle('browse',name==='browse');
  draw();mark();
}
function openPage(name){
  if(header.classList.contains('searching'))closeSearch();
  document.querySelector('#products .bar').getAnimations().forEach(a=>a.finish());
  cat='All';
  setPage(name);scrollTo(0,0);
  document.querySelector('main').animate([{opacity:0},{opacity:1}],{duration:250,easing:'ease'});
  try{history.pushState(null,'',name==='browse'?'/#browse':'/#top')}catch(e){}
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href="#browse"],a[href="#top"]');
  if(a){e.preventDefault();openPage(a.getAttribute('href')==='#browse'?'browse':'home')}
});
/* Counts clicks on shop links (api/click.js): which book, and which of its links. Nothing about the visitor is sent.
   The shop opens whether or not this works. A middle click, which also opens the shop, arrives as auxclick. */
const PLACES={shop:'buy',go:'arrow',price:'price'};
/* The owner's own devices aren't counted. Opening the site with ?notme marks this browser, and ?countme unmarks it. */
const isOwner=()=>{try{return localStorage.getItem('notme')==='1'}catch(e){return false}};
function markOwner(){
  const u=new URL(location.href),off=u.searchParams.has('notme');
  if(!off&&!u.searchParams.has('countme'))return;
  let text=off?"Done. Clicks from this browser won't be counted.":'Done. Clicks from this browser will be counted again.';
  try{if(off)localStorage.setItem('notme','1');else localStorage.removeItem('notme')}
  catch(e){text="This browser doesn't let the site remember that, so nothing changed."}
  /* Taken out of the address, so a link copied from here doesn't mark someone else's browser. */
  u.searchParams.delete('notme');u.searchParams.delete('countme');
  history.replaceState(history.state,'',u);
  alert(text);
}
function countClick(e){
  const a=e.target.closest('a[data-slug]');
  if(!a||e.defaultPrevented||e.button>1||isOwner())return;
  fetch('/api/click',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:a.dataset.slug,place:PLACES[a.className]})}).catch(()=>{});
}
document.addEventListener('click',countClick);
document.addEventListener('auxclick',countClick);
/* Back and Forward. A book's address keeps the page it was opened from (see openProduct), so the page behind the window stays put. */
addEventListener('popstate',()=>{
  const slug=slugFromPath(location.pathname);
  setPage(history.state?.page||pageFromHash());
  if(slug)openProduct(P.find(p=>p.slug===slug),false);
  else if($('detail').open)$('detail').close();
});
/* Newsletter in the menu glides down to the sign-up form instead of jumping. */
document.querySelector('header nav a[href="#subscribe"]').addEventListener('click',e=>{
  e.preventDefault();
  $('subscribe').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
});
function draw(){
  put($('tabs'),tabsHTML(tabs,cat));
  const q=$('q').value.trim().toLowerCase();
  const searching=!!document.querySelector('header.searching');
  /* The home page shows its sections; the catalogue and search show the grid. Without products, the grid's message shows instead. */
  const home=page==='home'&&!searching&&P.length>0;
  $('shelves').hidden=!home;
  $('products').hidden=home;
  if(home){put($('shelves'),shelvesHTML(P,f));return}
  const l=visible(P,{cat,q});
  put($('grid'),cardsHTML(P,l));
  $('empty').hidden=!loaded||!!l.length;
}
/* A click anywhere on a card opens its details. The arrow still goes straight to the shop. The book's name is a link to its own address:
   a plain click opens the details here, while a middle click or Ctrl/Cmd-click opens the book in a new tab, as links do. */
const newTab=e=>e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey;
$('grid').onclick=$('shelves').onclick=e=>{const b=e.target.closest('.open');if(b&&!newTab(e)){e.preventDefault();openProduct(P[b.dataset.i])}};
/* So does a click on the featured pick's photo or text, except on a shop link, or when the click ends a text selection. */
$('feature').onclick=e=>{
  const name=e.target.closest('a.open');
  if(name&&newTab(e))return;
  if(name)e.preventDefault();
  if(e.target.closest('.ph,article')&&!e.target.closest('a:not(.open)')&&getSelection().isCollapsed)openProduct(f);
};
/* Opens a window over the page, noting how wide the scrollbar is before it goes away (see --bar in site.css). */
function openWindow(d){
  document.documentElement.style.setProperty('--bar',innerWidth-document.documentElement.clientWidth+'px');
  d.showModal();
}
/* Opens a book's details. A click also puts the book's own address in the address bar, noting the page behind it.
   On that address already (arriving there, or Back and Forward), the address stays as it is. */
function openProduct(p,fromClick=true){
  if(!p)return;
  if(fromClick&&slugFromPath(location.pathname)!==p.slug)try{history.pushState({page,book:true},'',bookPath(p.slug))}catch(e){}
  document.title=bookTitle(p);
  const html=detailHTML(p);
  /* Already showing this book: nothing to redraw. */
  if($('detail').open&&$('detailBody')._html===html)return;
  $('detailBody').innerHTML=$('detailBody')._html=html;
  swipeSpecs();
  $('detailBody').parentElement.scrollTop=0;
  if(!$('detail').open)openWindow($('detail'));
  clipWhy();
  /* Focus goes to the window, not its close button: some phone browsers would draw the keyboard ring around the button. */
  $('detailBody').parentElement.focus();
}
/* On phones the specs are a row of cards to swipe. A tap on a card that is partly out of view brings it in. */
function swipeSpecs(){
  const row=$('detailBody').querySelector('.specs'),cards=[...row.children];
  row.onclick=e=>{
    const c=e.target.closest('.specs>div');
    if(c&&row.scrollWidth>row.clientWidth)row.scrollTo({left:c.offsetLeft-cards[0].offsetLeft,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
  };
}
/* On phones a long description is cut to two lines (site.css). Only then does it act as a button that shows the rest and folds it again. */
function clipWhy(){
  const d=$('detailWhy');
  if(!d||d.classList.contains('full'))return;
  if(d.scrollHeight>d.clientHeight+1){d.setAttribute('role','button');d.tabIndex=0;d.setAttribute('aria-expanded','false')}
  else ['role','tabindex','aria-expanded'].forEach(a=>d.removeAttribute(a));
}
function toggleWhy(e){
  const d=e.target.closest('#detailWhy[role=button]');
  if(d)d.setAttribute('aria-expanded',d.classList.toggle('full'));
  return !!d;
}
/* The braces matter: a click handler that returns false cancels the click, and the Buy link would do nothing. */
$('detailBody').onclick=e=>{toggleWhy(e)};
$('detailBody').onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&toggleWhy(e))e.preventDefault()};
addEventListener('resize',clipWhy);
$('detailX').onclick=()=>$('detail').close();
/* However the window closes (the ×, Escape, a click outside, or Back), the address goes back to the page behind it.
   If a click added the book's address, Back is pressed for the visitor, so a later Back doesn't reopen it. Otherwise the address is swapped. */
$('detail').addEventListener('close',()=>{
  document.title=SITE_TITLE;
  if(!slugFromPath(location.pathname))return;
  if(history.state?.book)history.back();
  else try{history.replaceState(null,'',page==='browse'?'/#browse':'/')}catch(e){}
});
/* A click on the dimmed area outside the window closes it too. */
$('detail').onclick=e=>{if(e.target===$('detail'))$('detail').close()};
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b){cat=b.dataset.cat;draw()}};
$('q').oninput=draw;
$('searchX').onclick=()=>{closeSearch();$('openSearch').focus()};
/* Newsletter sign-up, saved by api/subscribe.js. */
const SIGNED={subscribed:"Thank you. You're on the list.",unsubscribed:"This address unsubscribed earlier, so it wasn't added again."};
$('form').onsubmit=async e=>{
  e.preventDefault();
  const button=$('form').querySelector('button');
  if(button.disabled)return;
  button.disabled=true;$('msg').textContent='Saving…';
  let text="Something went wrong, so your email wasn't saved. Please try again later.";
  try{
    const r=await fetch('/api/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('email').value,website:$('website').value})});
    const d=await r.json();
    text=(r.ok?SIGNED[d.status]:d.error)||text;
    if(r.ok)$('email').value='';
  }catch(err){}
  $('msg').textContent=text;button.disabled=false;
};
/* The strip above the footer, spelled out with the products. Redrawn only when the width changes. */
let stripWidth=0;
function dissolve(){const c=$('dissolve');stripWidth=c.clientWidth;drawDissolve(c,spelled())}
const spelled=()=>P.flatMap(p=>[p.name,p.kind]);
addEventListener('resize',()=>{if($('dissolve').clientWidth!==stripWidth)dissolve()});
const navLinks=[...document.querySelectorAll('header nav a')];
function mark(){
  const sub=$('subscribe').getBoundingClientRect().top<innerHeight*.75;
  const i=sub?2:page==='browse'?1:0;
  navLinks.forEach((a,n)=>n===i?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
}
addEventListener('scroll',mark,{passive:true});
const header=document.querySelector('header');
/* Hides the header on the way down and shows it on the way up. A turn counts only after 8px, so a shaky finger doesn't
   make it flicker. The position is kept within the page, so the bounce at either end on iOS isn't read as a turn. */
let turn=scrollY;
addEventListener('scroll',()=>{
  const y=Math.max(0,Math.min(scrollY,document.documentElement.scrollHeight-innerHeight)),away=header.classList.contains('away');
  if(y<=header.offsetHeight){header.classList.remove('away');turn=y}
  else if(away?y>turn:y<turn)turn=y;
  else if(Math.abs(y-turn)>=8){header.classList.toggle('away',!away);turn=y}
},{passive:true});
/* The featured pick folds away while search is open. */
function showFeature(on){
  const s=$('feature');
  s.getAnimations().forEach(a=>a.cancel());
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){s.hidden=!on;return}
  s.hidden=false;
  const full={height:s.offsetHeight+'px',paddingTop:'32px',paddingBottom:'80px',opacity:1},none={height:'0px',paddingTop:'0px',paddingBottom:'0px',opacity:0};
  s.style.overflow='hidden';
  s.animate(on?[none,full]:[full,none],{duration:300,easing:'ease'}).onfinish=()=>{s.hidden=!on;s.style.overflow=''};
}
/* The page title and tabs fold at the same pace, so the grid glides instead of jumping. */
function fold(el,on,display){
  el.getAnimations().forEach(a=>a.cancel());
  el.style.display=el.style.overflow='';
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  el.style.display=display;
  const c=getComputedStyle(el);
  const full={height:el.offsetHeight+'px',paddingTop:c.paddingTop,paddingBottom:c.paddingBottom,borderBottomWidth:c.borderBottomWidth,opacity:1};
  const none={height:'0px',paddingTop:'0px',paddingBottom:'0px',borderBottomWidth:'0px',opacity:0};
  el.style.overflow='hidden';
  el.animate(on?[none,full]:[full,none],{duration:300,easing:'ease'}).onfinish=()=>{el.style.display=el.style.overflow=''};
}
/* While search is open and empty, its hint runs through real product names, so every suggestion finds something.
   Each time search opens it carries on to the next name. With reduced motion on, it stays on that one. */
let hintTimer=0,hintAt=0;
function hint(on){
  const w=$('hintWord');
  clearInterval(hintTimer);
  w.getAnimations().forEach(a=>a.cancel());
  if(!on)return;
  const name=()=>`“${P[hintAt++%P.length].name}”`;
  if(P.length)w.textContent=name();
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  hintTimer=setInterval(()=>{
    if($('q').value||!P.length||document.hidden)return;
    const next=name();
    w.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-10px)'}],{duration:200,easing:'ease-in',fill:'forwards'}).onfinish=e=>{
      w.textContent=next;
      e.target.cancel();
      w.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)'});
    };
  },2500);
}
function setSearch(on){
  const changed=header.classList.contains('searching')!==on;
  header.classList.toggle('searching',on);$('openSearch').setAttribute('aria-expanded',on);
  if(changed){
    hint(on);
    showFeature(!on);
    /* Only the catalogue has tabs to fold; the home page shows sections instead. */
    if(page==='browse')fold(document.querySelector('#products .bar'),!on,'flex');
  }
}
document.querySelectorAll('a[href="#top"]').forEach(a=>a.addEventListener('click',()=>{if(header.classList.contains('searching'))closeSearch()}));
function closeSearch(){setSearch(false);$('q').value='';draw()}
$('openSearch').onclick=()=>{if(header.classList.contains('searching'))return closeSearch();cat='All';setSearch(true);draw();scrollTo({top:0,behavior:'smooth'});$('q').focus({preventScroll:true})};
$('q').onkeydown=e=>{if(e.key==='Escape'){closeSearch();$('openSearch').focus()}};
/* Welcome window: shown once, on a first visit, after the products have loaded.
   If the browser can't remember that it was seen, it isn't shown, so it never repeats. */
function welcome(){
  /* Adding ?welcome to the address always shows it, for checking how it looks. */
  const preview=new URLSearchParams(location.search).has('welcome');
  if(!preview){
    let seen=true;try{seen=localStorage.getItem('welcomed')==='1'}catch(e){}
    if(seen)return;
    try{localStorage.setItem('welcomed','1')}catch(e){return}
  }
  openWindow($('welcome'));
  $('welcomeGo').focus({focusVisible:false,preventScroll:true});
  $('welcome').scrollTop=0;
  drawVeil();
}
const drawVeil=()=>drawDissolve($('welcomeVeil'),spelled(),true);
addEventListener('resize',()=>{if($('welcome').open&&!leaving)drawVeil()});
/* Closing: the window fades quickly while the page forms through the overlay in patches (see clearDissolve). Once the window is gone the dialog
   closes, and the overlay finishes on top of the page, which can already be scrolled and clicked. */
let leaving=false;
function leaveWelcome(){
  const d=$('welcome'),veil=$('welcomeVeil');
  if(leaving)return;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return d.close();
  leaving=true;
  /* Keeps its size when the scrollbar comes back. */
  veil.style.width=veil.clientWidth+'px';veil.style.height=veil.clientHeight+'px';
  d.classList.add('leaving');
  const out=d.querySelector('.welcome').animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.98)'}],{duration:280,easing:'ease-in-out',fill:'forwards'});
  const closed=out.finished.then(()=>{document.body.append(veil);d.close();out.cancel()});
  clearDissolve(veil,()=>closed.then(()=>{
    d.prepend(veil);veil.style.width=veil.style.height='';
    d.classList.remove('leaving');leaving=false;
  }));
}
$('welcomeX').onclick=$('welcomeGo').onclick=leaveWelcome;
/* Escape. Browsers don't always let a page hold the dialog open; then the overlay moves onto the page at once, so it doesn't blink. */
$('welcome').oncancel=e=>{e.preventDefault();leaveWelcome();if(leaving&&!e.defaultPrevented)document.body.append($('welcomeVeil'))};
/* A click outside the window closes it too. */
$('welcome').onclick=e=>{if(!e.target.closest('.welcome'))leaveWelcome()};
/* On a book's own address (/books/...), its details open over the home page, and the welcome window waits for another visit.
   For a book that isn't listed (any more), the home page shows, at the home page's address. */
function openBookOrWelcome(){
  const slug=slugFromPath(location.pathname);
  if(!slug)return welcome();
  const p=P.find(p=>p.slug===slug);
  if(p)openProduct(p,false);
  else try{history.replaceState(null,'','/')}catch(e){}
}
async function start(){
  /* Usually the server has already drawn the products into the page. The browser takes them from
     there, notes what is on screen, and redraws only what differs (for example on #browse). */
  const inPage=$('products-data');
  if(inPage){
    priming=true;
    try{showProducts(JSON.parse(inPage.textContent).map(fromApi))}finally{priming=false}
    setPage(pageFromHash());
    openBookOrWelcome();
    return;
  }
  setPage(pageFromHash());
  try{
    const res=await fetch('/api/products');
    if(!res.ok)throw new Error(res.status);
    showProducts((await res.json()).map(fromApi));
    openBookOrWelcome();
  }catch(e){
    loaded=true;draw();
    $('empty').textContent="Products couldn't load. Please refresh the page.";
  }
}
start();
markOwner();
