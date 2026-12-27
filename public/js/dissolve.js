/* The strip between the page and the footer: the page breaks up into the deeper grey footer in a grid of small letters, which spell
   out the products. The faint letters stay still. Over them, pieces of words keep turning black or grey and back, never the same
   ones for long, and small blocks come and go along the edge. It is only decoration (hidden from screen readers), moves only while
   it is on screen, and stays still for people who ask for less motion. The overlay behind the welcome window is the same picture,
   the size of the screen. */
const INK='#111',W=8,H=14,FRAME=1000/30;
/* "Random" numbers from 0 to 1 that depend only on what is passed in, so a redraw gives the same picture. */
const rand=(x,y,s)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
/* The same, but changing smoothly along x. */
const wave=(x,s)=>{const i=Math.floor(x),t=x-i,e=t*t*(3-2*t);return rand(i,0,s)*(1-e)+rand(i+1,0,s)*e};
const font=bold=>`${bold?700:400} 10px ui-monospace,"Cascadia Mono",Menlo,Consolas,monospace`;
/* What is drawn on each canvas, and the canvases that are on screen. */
const drawn=new Map(),seen=new Set();
let frame=0,last=0;

/* Where the edge runs, in rows from the top: its middle, how far it rolls, and how far above it letters still light up. */
const STRIP=rows=>({middle:rows*.42,roll:rows*.3,above:rows*.36});
const OVERLAY=rows=>({middle:rows*.13,roll:rows*.14,above:9});

/* Draws the still part once, and sorts the cells into the pieces that light up together. */
export function drawDissolve(canvas,words,overlay=false){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height||!words.length)return;
  const css=getComputedStyle(canvas),PAGE=css.getPropertyValue('--bg').trim(),FOOT=css.getPropertyValue('--foot').trim();
  const dpr=Math.min(devicePixelRatio||1,2),still=document.createElement('canvas'),g=still.getContext('2d'),blocks=[],pieces=[];
  canvas.width=still.width=Math.round(width*dpr);canvas.height=still.height=Math.round(height*dpr);
  g.scale(dpr,dpr);
  g.textBaseline='middle';g.textAlign='center';g.font=font(false);
  const cols=Math.ceil(width/W),rows=Math.ceil(height/H),text=[...(words.join(' · ')+' · ').toUpperCase()];
  const {middle,roll,above}=(overlay?OVERLAY:STRIP)(rows);
  for(let r=0;r<rows;r++){
    const shift=Math.floor(rand(r,1,2)*text.length);
    let piece=null,left=0,block=null,blockLeft=0,ragged=0,raggedLeft=0;
    for(let c=0;c<cols;c++){
      /* How many rows this cell is below the edge. The edge rolls up and down, and is ragged up close. */
      if(raggedLeft--<=0){ragged=(rand(c,r,5)-.5)*4.5;raggedLeft=2+Math.floor(rand(c,r,6)*5)}
      const d=r-(middle+(wave(c/26,3)-.5)*roll+(wave(c/9,4)-.5)*3)+ragged,foot=d>0;
      const x=c*W,y=r*H,ch=text[(c+shift)%text.length];
      if(foot){
        g.fillStyle=FOOT;g.fillRect(x,y,W+.5,H+.5);
        /* In the strip, the faint letters fade away over the last rows, so it runs into the footer without a line. */
        g.globalAlpha=.09*(overlay?1:Math.min(1,(rows-r)/4));g.fillStyle=INK;g.fillText(ch,x+W/2,y+H/2+.5);g.globalAlpha=1;
      }
      /* How likely a cell is to be lit: often near the edge, rarely far from it. */
      const chance=d>9?.03:d>3.5?.12:foot?.55:.5*Math.max(0,1+d/above)**2;
      if(blockLeft--<=0||block&&block.foot!==foot){block=make(c,r,1,Math.abs(d)<3.5?.16:0);block.foot=foot;block.fill=foot?PAGE:FOOT;blockLeft=1+Math.floor(rand(c,r,7)*4);if(block.chance)blocks.push(block)}
      block.cells.push({x,y,ch});
      if(left--<=0||piece&&piece.foot!==foot){piece=make(c,r,2,chance);piece.foot=foot;left=1+Math.floor(rand(c,r,8)*7);if(chance>.01)pieces.push(piece)}
      if(ch!==' ')piece.cells.push({x,y,ch});
    }
  }
  /* Letters in the same weight are drawn together, because changing the font is slow. */
  pieces.sort((a,b)=>a.foot-b.foot);
  const known=drawn.has(canvas),picture={canvas,still,blocks,pieces,dpr};
  drawn.set(canvas,picture);
  paint(picture,calm.matches?0:performance.now());
  if(!known)eye.observe(canvas);
}
/* A piece makes a new choice every 1.2 to 3.4 seconds: lit or not, and how dark. */
const make=(c,r,kind,chance)=>({c,r,chance,id:c*4096+r*8+kind,every:1200+2200*rand(c,r,kind+20),from:rand(c,r,kind+30)*9,cells:[]});

/* How dark a piece is after its nth choice. Busy patches drift slowly along the strip, so the activity travels. */
function choice(p,n){
  const busy=.35+1.3*(.5+.5*Math.sin(p.c*.075+p.r*.3-(n-p.from)*p.every*.0011));
  return rand(p.id,n,11)<p.chance*busy?[.4,.65,1,1][Math.floor(rand(p.id,n,12)*4)]:0;
}
/* It changes over a third of a second or so, then holds. */
function level(p,now){
  const t=now/p.every+p.from,n=Math.floor(t),k=Math.min(1,(t-n)*p.every/380),e=k*k*(3-2*k);
  return choice(p,n-1)*(1-e)+choice(p,n)*e;
}
/* glow, if given, says how much darker a piece is than it would be by itself. */
function paint({canvas,still,blocks,pieces,dpr},now,glow){
  const g=canvas.getContext('2d');
  g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;
  g.clearRect(0,0,canvas.width,canvas.height);g.drawImage(still,0,0);
  g.scale(dpr,dpr);g.textBaseline='middle';g.textAlign='center';g.font=font(false);
  for(const b of blocks){
    const a=Math.min(1,level(b,now)*1.5);
    if(a<.02)continue;
    const {x,y}=b.cells[0];
    g.globalAlpha=a;g.fillStyle=b.fill;g.fillRect(x,y,W*b.cells.length,H);
    g.globalAlpha=a*.55;g.fillStyle=INK;
    for(const q of b.cells)g.fillText(q.ch,q.x+W/2,q.y+H/2+.5);
  }
  let bold=false;
  g.fillStyle=INK;
  for(const p of pieces){
    const a=glow?Math.max(level(p,now),glow(p)):level(p,now);
    if(a<.02)continue;
    if(p.foot&&!bold){bold=true;g.font=font(true)}
    g.globalAlpha=p.foot?a*.9:a*.75;
    for(const q of p.cells)g.fillText(q.ch,q.x+W/2,q.y+H/2+.5);
  }
}

/* Takes the overlay away by carrying on with the same picture: the page forms in patches all over the screen at once, in no
   direction, and they grow until they meet. They are made of small squares, two letters wide. The squares near a patch's edge go
   in random order, so it has no line, and the letters stay alive and light up just before they go.
   GROW is how long the patches take to meet, SCATTER how loose their edges are, FADE how long one square takes, all in ms.
   Calls done() once nothing is left. */
const GROW=750,SCATTER=400,FADE=240;
/* Like wave(), but changing smoothly both ways: hills and dips with no direction. */
const hills=(x,y,s)=>{
  const i=Math.floor(x),j=Math.floor(y),t=x-i,u=y-j,e=t*t*(3-2*t),v=u*u*(3-2*u);
  return (rand(i,j,s)*(1-e)+rand(i+1,j,s)*e)*(1-v)+(rand(i,j+1,s)*(1-e)+rand(i+1,j+1,s)*e)*v;
};
export function clearDissolve(canvas,done){
  const picture=drawn.get(canvas);
  eye.unobserve(canvas);seen.delete(canvas);drawn.delete(canvas);
  if(!picture||calm.matches)return done();
  const {dpr}=picture,{width,height}=canvas,g=canvas.getContext('2d'),page=getComputedStyle(canvas).getPropertyValue('--bg').trim();
  const sx=W*2*dpr,sy=H*dpr,cols=Math.ceil(width/sx),rows=Math.ceil(height/sy);
  /* When each square starts to go: the lowest dips first, then outwards from them. Going by rank keeps the pace even.
     The patches are different every time, and smaller on small screens. */
  const at=new Float32Array(cols*rows),size=6+cols/16,seed=Math.floor(Math.random()*1e6);
  const land=at.map((_,i)=>{const x=i%cols/size,y=Math.floor(i/cols)/size;return hills(x,y,seed)+.35*hills(x*2.3,y*2.3,seed+1)});
  [...land.keys()].sort((a,b)=>land[a]-land[b]).forEach((i,n)=>{at[i]=n/at.length*GROW+(Math.random()+Math.random())/2*SCATTER});
  const end=at.reduce((a,b)=>Math.max(a,b),0)+FADE;
  /* What is left of the overlay, one pixel per square, stretched over it without smoothing. */
  const mask=document.createElement('canvas'),m=mask.getContext('2d'),left=m.createImageData(mask.width=cols,mask.height=rows);
  let from=0,t=0;
  /* About half of the pieces turn dark as a patch comes near. */
  const glow=p=>{
    if(!p.cells.length||rand(p.id,1,13)>.5)return 0;
    const {x,y}=p.cells[0],k=1-Math.abs(at[Math.floor(y/H)*cols+Math.floor(x/W/2)]-t)/260;
    return k>0?k*k*(3-2*k):0;
  };
  requestAnimationFrame(function step(now){
    from||=now;t=now-from;
    if(t>=end){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,width,height);return done()}
    paint(picture,now,glow);
    g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;
    /* The overlay is see-through above its edge, so the page colour goes in behind the letters first. */
    g.globalCompositeOperation='destination-over';g.fillStyle=page;g.fillRect(0,0,width,height);
    for(let i=0;i<at.length;i++){const k=Math.min(1,Math.max(0,(t-at[i])/FADE));left.data[i*4+3]=255*(1-k*k*(3-2*k))}
    m.putImageData(left,0,0);
    g.imageSmoothingEnabled=false;g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0,cols*sx,rows*sy);
    g.imageSmoothingEnabled=true;g.globalCompositeOperation='source-over';
    requestAnimationFrame(step);
  });
}

const calm=matchMedia('(prefers-reduced-motion:reduce)');
function tick(now){
  frame=0;
  if(!seen.size||calm.matches)return;
  if(now-last>=FRAME-4){last=now;for(const c of seen)paint(drawn.get(c),now)}
  frame=requestAnimationFrame(tick);
}
const start=()=>{if(!frame)frame=requestAnimationFrame(tick)};
const eye=new IntersectionObserver(list=>{for(const e of list)seen[e.isIntersecting&&drawn.has(e.target)?'add':'delete'](e.target);start()});
calm.addEventListener('change',start);
