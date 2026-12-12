/*! Kanakku (கணக்கு) © 2026 Luxcima L. All rights reserved. */
const NUMW={both:2,zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,hundred:100,thousand:1000,
onnu:1,oru:1,onru:1,rendu:2,irandu:2,randu:2,moonu:3,munu:3,moondru:3,naalu:4,nalu:4,anju:5,ainthu:5,aaru:6,ezhu:7,elu:7,ettu:8,onbadhu:9,onbathu:9,pathu:10,padhu:10,irupathu:20,irubadhu:20,muppadhu:30,muppathu:30,naappadhu:40,narpadhu:40,ambadhu:50,aimbadhu:50,ambathu:50,arubadhu:60,arupathu:60,ezhubadhu:70,enbadhu:80,thonnooru:90,nooru:100,noothi:'H',irunooru:200,erunooru:200,munnooru:300,naanooru:400,nanooru:400,ainooru:500,arunooru:600,ezhunooru:700,ennooru:800,aayiram:1000,ayiram:1000,
'ஒன்று':1,'ஒன்னு':1,'ஒரு':1,'இரண்டு':2,'ரெண்டு':2,'இரெண்டு':2,'மூன்று':3,'மூணு':3,'நான்கு':4,'நாலு':4,'ஐந்து':5,'அஞ்சு':5,'ஆறு':6,'ஏழு':7,'எட்டு':8,'ஒன்பது':9,'பத்து':10,'இருபது':20,'முப்பது':30,'நாற்பது':40,'நாப்பது':40,'ஐம்பது':50,'அம்பது':50,'அறுபது':60,'எழுபது':70,'எண்பது':80,'தொண்ணூறு':90,'நூறு':100,'நூத்தி':'H','இருநூறு':200,'முன்னூறு':300,'நானூறு':400,'நாநூறு':400,'ஐநூறு':500,'ஆயிரம்':1000,
'ஒன்':1,'டூ':2,'த்ரீ':3,'திரீ':3,'போர்':4,'பைவ்':5,'சிக்ஸ்':6,'செவன்':7,'எய்ட்':8,'எயிட்':8,'நைன்':9,'டென்':10,'லெவன்':11,'ட்வெல்வ்':12,'பிப்டீன்':15,'ட்வென்டி':20,'டுவென்டி':20,'தர்ட்டி':30,'தர்டி':30,'போர்ட்டி':40,'பார்ட்டி':40,'போர்டி':40,'பிப்டி':50,'பிஃப்டி':50,'சிக்ஸ்டி':60,'செவன்டி':70,'எய்ட்டி':80,'நைன்டி':90,'ஹண்ட்ரட்':100,'அண்ட்ரட்':100,'தவுசண்ட்':1000,'தௌசண்ட்':1000};
const KW={
 sale:['வாங்குனாங்க','வாங்கினாங்க','vaangunaanga','vanguna','purchase','பர்சேஸ்','வாங்கிட்டு','வாங்கிட்டுப்','vaangittu','vangittu','vaangitu','vangitu','வாங்கிச்சு','வாங்கினாங்க','vanginanga','vaanginaanga','vith','vitt','sold','sell','sale','kuduth','koduth','order','வித்','விற்ற','குடுத்','கொடுத்','விற்பனை','ஆர்டர்','சேல்','சேல்ஸ்','செல்'],
 exp:['selav','spent','spend','expens','vaangin','vangin','bought','kattin','paid','செலவ','வாங்கினே','கட்டின'],
 ret:['return','ritan','rto','ரிட்டர்ன்','ரிடர்ன்','ரிட்டன்','திரும்ப'],
 each:['ovvon','ovon','ovoru','each','per','ஒவ்வொ'],
 courier:['courier','curier','kuriyar','koriyar','shipping','delivery','கொரியர்','கூரியர்','குரியர்','கொரியர்','டெலிவரி','ஷிப்பிங்','கூரியர்'],
 packing:['packing','packag','cover','பேக்கிங்','கவர்'],
 rupee:['rupee','rupa','rs','ரூபா','ரூபாய்','ரூ','ருபீ','ருப்பீ','ருபாய்'],
 cost:['cost','vaangina','vangina','வாங்கின','அடக்க','காஸ்ட்','கோஸ்ட்'],
 price:['vikkura','vikira','vikkara','selling','vikkum','விக்கிற','விக்கும்','விற்கும்','விக்கற','செல்லிங்','ப்ரைஸ்','பிரைஸ்'],
 vilai:['vilai','விலை','price','cost','காஸ்ட்','ப்ரைஸ்','பிரைஸ்'],
 comm:['commission','kamishan','கமிஷன்'],
 total:['total','mottham','motham','மொத்தம்'],
 yes:['sari','சரி','ok','okay','yes','aama','ஆமா','save'],
 no:['illa','இல்ல','no','venam','வேண்டாம்','வேணாம்']};
const FILL=['பார்த்தேன்னா','பார்த்தீங்கன்னா','பாத்தீங்கன்னா','paathenna','paatheenganna','partheenganna','அந்த','ஆனா','rate','ரேட்','shop','கடை','innaikku','inniki','inneki','innaiku','innaikki','today','so','vandhu','vanthu','naan','na','i','ku','ka','for','and','um','the','a','sir','then','also','apram','hi','hello','am','is','are','my','today','இன்னைக்கு','இன்று','நான்','வந்து','சோ','ஸோ','அப்புறம்','ஒரு','பண்ணேன்','பண்ணினேன்','பண்ணது','அது','இது'];
// Which language to reply in: Tamil (Tamil script or Tanglish words) or plain English
const TANGLISH=/\b(vithen|vitten|vithom|pannen|pannom|panninen|vaangi|vaangin|vaangina|vangina|vangitu|vaangitu|ponanga|vandhu|vanthu|naan|enna|evlo|evvalavu|evlavu|innaiku|inniki|innaikku|nethu|rendu|moonu|naalu|anju|pathu|ovvonnum|ovvoru|rendum|serthu|ku|kku|la|um|aachu|achu|irukku|sari|illa|venum|kuduthen|koduthen|vikkura|vilai|selavu|laabam|labam|nashtam|kanakku|vaaram|maasam|masam|ponen|vandhuchu|ellam|indha|antha|andha)\b/i;
const EN_WORDS=/\b(sold|sell|sale|bought|buy|cost|price|each|profit|loss|today|week|month|how much|which|returned|return|courier|packing|total|for|and|the|i|we|items?|pieces?)\b/i;
// Reply in the language the seller spoke: any Tamil (script or Tanglish) -> Tamil, plain English -> English.
// When it's unclear (just a number, a tap), use the language chosen at the top.
function detectLang(text){const t=String(text||''),dflt=globalThis.KLANG||'ta';
  if(/[\u0B80-\u0BFF]/.test(t))return 'ta';
  if(TANGLISH.test(t))return 'ta';
  return EN_WORDS.test(t)?'en':dflt}
const GENERIC=/^(things|thing|items|item|stuff|saaman|samaan|பொருட்கள்|பொருள்|பொருளு|சாமான்|ஐட்டம்|ஐட்டம்ஸ்)$/;
const has=(tok,list)=>list.some(k=>k.length<=3?tok===k:tok.startsWith(k));
function tokenize(text){
  let t=String(text).toLowerCase().replace(/₹/g,' rupees ')
   .replace(/(\d),(\d)/g,'$1$2').replace(/(\d)([^\d\s.])/g,'$1 $2').replace(/([^\d\s.])(\d)/g,'$1 $2')
   .replace(/ஃப/g,'ப').replace(/ஃ/g,'').replace(/(நூத்தி|நூற்றி|நூற்று)/g,' நூத்தி ').replace(/noothi/g,' noothi ')
   .replace(/[,!?;:()"'“”‘’\-–—\/]/g,' ').replace(/\.(?!\d)/g,' ');
  return t.split(/\s+/).filter(Boolean);
}
const SUF=/(க்கு|கு|ஓட|ோட|உம்|ும்|ஆ|ா)$/;
function numVal(tok){
  if(/^\d+(\.\d+)?$/.test(tok))return {d:+tok};
  if(tok in NUMW)return {w:NUMW[tok]};
  const s=tok.replace(SUF,'');if(s!==tok&&s in NUMW)return {w:NUMW[s]};
  return null;
}
function parseNums(toks){
  const out=[];let i=0;
  while(i<toks.length){
    const n=numVal(toks[i]);
    if(!n){i++;continue}
    if(n.d!==undefined){out.push({v:n.d,i,j:i});i++;continue}
    let cur=0,tot=0,start=i,j=i;
    while(j<toks.length){
      const m=numVal(toks[j]);if(!m||m.d!==undefined)break;
      const w=m.w;
      if(w==='H'){if(cur%100!==0||cur>=1000)break;cur+=100}
      else if(w===100){cur=(cur||1)*100}
      else if(w===1000){tot+=(cur||1)*1000;cur=0}
      else if(w>=200&&w<1000){if(cur%1000!==0&&cur!==0)break;cur+=w}
      else if(j===start||(cur===0&&tot>0)){cur=w}
      else if(cur>=100&&cur%100===0){cur+=w}
      else if(cur>0&&cur<10&&w>=10&&w<100){cur=cur*100+w}
      else if(cur%10===0&&cur%100>=20&&w<10){cur+=w}
      else break;
      j++;
    }
    out.push({v:tot+cur,i:start,j:j-1});i=j;
  }
  return out;
}
const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
function findProduct(toks,products){
  let best=null;
  for(const p of products){
    const al=[p.name.toLowerCase(),...(p.aliases||[])];
    for(const a of al){
      const aw=a.split(' ');
      for(let i=0;i<toks.length;i++){
        if(toks[i].startsWith(aw[0])&&(aw.length===1||(toks[i+1]||'').startsWith(aw[1]))){
          if(!best||aw.length>best.len)best={p,i,len:aw.length};
        }
      }
    }
  }
  return best;
}
function parse(text,products){
  const raw=String(text||'').trim();if(!raw)return null;
  const toks=tokenize(raw),nums=parseNums(toks),used=new Set();
  const idx=list=>toks.findIndex(t=>has(t,list));
  const free=n=>!used.has(n);
  const near=(k,after=3,before=2)=>{if(k<0)return null;
    let c=nums.filter(n=>free(n)&&n.i>k&&n.i<=k+after).sort((a,b)=>a.i-b.i)[0];
    if(!c)c=nums.filter(n=>free(n)&&n.j<k&&n.j>=k-before).sort((a,b)=>b.j-a.j)[0];
    if(c)used.add(c);return c?c.v:null};
  const rupeeTagged=n=>has(toks[n.j+1]||'',KW.rupee)||has(toks[n.i-1]||'',KW.rupee);
  const isKw=t=>Object.values(KW).some(l=>has(t,l))||FILL.includes(t)||numVal(t)||/^\d/.test(t);
  const found=findProduct(toks,products);
  const ci=idx(KW.cost),pi=idx(KW.price),vil=toks.some(t=>has(t,KW.vilai));
  const d={note:raw};
  // product setup
  if((ci>=0||pi>=0)&&vil&&idx(KW.sale)<0){
    d.type='product';
    d.cost=near(ci,4,0);d.price=near(pi,4,0);
    const mi=idx(KW.comm);if(mi>=0)d.comm=near(mi,3,2);
    if(found){d.product=found.p.name}
    else{const stop=Math.min(...[ci,pi].filter(x=>x>=0));const w=toks.slice(0,stop).filter(t=>!isKw(t)).slice(-2);d.product=cap(w.join(' '))||''}
    if(d.cost==null||d.price==null){const rest=nums.filter(free).map(n=>n.v);if(d.cost==null&&rest.length)d.cost=rest.shift();if(d.price==null&&rest.length)d.price=rest.shift()}
    if(!d.product)d.need='product';
    return d;
  }
  const si=idx(KW.sale),ei=idx(KW.exp),ri=idx(KW.ret);
  d.type=ri>=0?'return':(ei>=0&&si<0)?'expense':'sale';
  const cI=idx(KW.courier),kI=idx(KW.packing);
  let courier=near(cI,3,2),packing=near(kI,3,2);
  if(d.type==='expense'&&!found){
    const rn=nums.filter(free);
    if(courier!=null&&!rn.length){d.label='Courier';d.amount=courier;return d}
    if(packing!=null&&!rn.length){d.label='Packing';d.amount=packing;return d}
    // "50 diary vaanginen 5 rupees each" -> 50 x 5 = 250, label "Diary stock"
    const ea=idx(KW.each);if(ea>=0){const each=near(ea,5,2),q=nums.find(n=>free(n)&&!rupeeTagged(n)&&toks[n.j+1]&&!isKw(toks[n.j+1]));
      if(each!=null&&q){d.amount=each*q.v;d.label=cap(toks[q.j+1])+' stock';return d}}
    const tag=rn.find(rupeeTagged)||rn.sort((a,b)=>b.v-a.v)[0];
    d.amount=tag?tag.v:(courier??packing??null);
    const words=toks.filter(t=>!isKw(t)).map(t=>t.replace(/(க்கு|ku)$/,''));
    d.label=cap(words.slice(0,2).join(' '))||(courier!=null?'Courier':packing!=null?'Packing':'Expense');
    if(d.amount==null)d.need='amount';
    return d;
  }
  const eaI=idx(KW.each);
  if(d.type==='expense'&&found){
    const q=nums.filter(n=>free(n)&&n.j<found.i&&n.j>=found.i-2&&!rupeeTagged(n))[0];if(q)used.add(q);
    const each=eaI>=0?near(eaI,5,1):null,rest=nums.filter(free),tag=rest.find(rupeeTagged)||rest.sort((a,b)=>b.v-a.v)[0];
    d.label=found.p.name+' stock';d.amount=each!=null?each*(q?q.v:1):tag?tag.v*(q&&tag.v<q.v?q.v:1):null;
    if(d.amount==null)d.need='amount';return d;
  }
  // "800 each" or "800 rupees each": the number right before 'each' is the price. Only look after it ("each 800") when there is none,
  // or "800 each, bought at 550" would take 550 as the selling price.
  const eachBefore=eaI>=0?nums.find(n=>free(n)&&(n.j===eaI-1||(n.j===eaI-2&&has(toks[eaI-1]||'',KW.rupee)))):null;
  if(eachBefore)used.add(eachBefore);
  let price=eachBefore?eachBefore.v:eaI>=0?near(eaI,5,2):null;   // "150 each", "each 150" or "150 rupees each"
  // 'bought for X' inside a sale sentence -> update cost price
  if(si>=0&&ci>=0&&d.newCost==null){const rt=nums.find(n=>free(n)&&rupeeTagged(n)&&n.i>ci&&n.i<=ci+7);if(rt){used.add(rt);d.newCost=rt.v}else{const cv=near(ci,6,1);if(cv!=null)d.newCost=cv}}
  if(si>=0&&ei>=0&&d.newCost==null){const cv=near(ei,3,4);if(cv!=null)d.newCost=cv}
  let qty=null,pname=null;
  if(found){
    pname=found.p.name;
    const before=nums.filter(n=>free(n)&&n.j<found.i&&n.j>=found.i-2&&!rupeeTagged(n)).sort((a,b)=>b.j-a.j)[0];
    const after=nums.filter(n=>free(n)&&n.i===found.i+found.len&&!rupeeTagged(n))[0];
    const q=before||after;if(q){qty=q.v;used.add(q)}
  }else{
    const PEOPLE=/^(person|persons|people|peru|per$|பேர்|பேரு|customer|customers|kasttamar|aal|ஆள்|ஆளு|நபர்)/;
    const pc=nums.find(n=>free(n)&&!rupeeTagged(n)&&n.v<=100&&PEOPLE.test(toks[n.j+1]||''));
    if(pc){const vi=toks.findIndex((t,i)=>i>pc.j&&has(t,KW.sale));const w=vi>0?toks.slice(pc.j+2,vi).filter(t=>!isKw(t)&&!PEOPLE.test(t)&&!/^(உமே|உம்|ம்|வந்து|நிறைய|niraya|lots|many)$/.test(t)).pop():null;if(w){qty=pc.v;used.add(pc);pname=GENERIC.test(w)?'Items':cap(w)}}
    const SHOP=/^(shop|kadai|kada|கடை|store|business|பிசினஸ்|ஷாப்|market|மார்க்கெட்|mart|supermarket)/;
    if(!pname)for(const n of nums){if(!free(n)||rupeeTagged(n)||n.v>100)continue;const w=toks[n.j+1];if(w&&!isKw(w)&&!SHOP.test(toks[n.j+2]||'')&&!PEOPLE.test(w)&&!SHOP.test(w)&&!/^(super)$/.test(w)){qty=n.v;used.add(n);pname=cap(w);break}}
    if(!pname){const w=toks.filter(t=>!isKw(t));if(w.length)pname=cap(w[0])}
  }
  if(price==null){const saleAt=toks.map((t,i)=>has(t,KW.sale)?i:-1).filter(i=>i>=0);
    const c=nums.filter(n=>free(n)&&rupeeTagged(n)&&saleAt.some(k=>k>n.j&&k-n.j<=3))[0];if(c){used.add(c);price=c.v}}
  const ti=idx(KW.total);let total=ti>=0?near(ti,3,1):null;
  if(found)for(const n of nums)if(free(n)&&n.v===qty&&findProduct(toks.slice(n.j+1,n.j+3),products))used.add(n);
  if(price==null){const rest=nums.filter(free);const tag=rest.find(rupeeTagged)||rest.sort((a,b)=>b.v-a.v)[0];if(tag){used.add(tag);if(ti<0)price=tag.v;else if(total==null)total=tag.v}}
  if(qty==null)qty=1;
  if(total!=null&&price==null)price=total/qty;
  if(price==null&&found)price=d.type==='return'?found.p.price:found.p.price;
  if(price==null&&found==null&&d.type==='return')price=0;
  d.product=pname||'';d.qty=qty;d.price=price;
  if(d.type==='return'){d.charge=courier??packing??0}
  else{d.courier=courier||0;d.packing=packing||0}
  if(!d.product&&!nums.length)return null;
  if(d.price==null)d.need='price';
  if(!d.product)d.need='product';
  return d;
}
function parseYesNo(text){const t=tokenize(text);if(t.some(x=>has(x,KW.no)))return 'no';if(t.some(x=>has(x,KW.yes)))return 'yes';return null}
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const IC={
  replay:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
  close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
  undo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  spark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>',

  spk:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  warn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/></svg>',
  ask:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17v.5"/></svg>',
  up:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 17 6-6 4 4 8-8M15 7h6v6"/></svg>',
  down:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 7 6 6 4-4 8 8M15 17h6v-6"/></svg>',
  tick:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'};
const rs=n=>(n<0?'−':'')+'₹'+Math.abs(Math.round(n)).toLocaleString('en-IN');
const rsSigned=n=>(n>0?'+':'')+rs(n);
const num=(x,min=0,max=1e7)=>{if(x===null||x===undefined||x==='')return null;x=Number(x);return Number.isFinite(x)?Math.min(max,Math.max(min,x)):null};
const str=(x,n=60)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f<>]/g,'').trim().slice(0,n):'';
const KEY='kanakku-voice-v2',MAX_SEC=55;

/* ---------- local data (this device only) ---------- */
const DEFAULT_PRODUCTS=[];
function load(){try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&Array.isArray(v.products)&&Array.isArray(v.entries)){
  return {products:v.products.slice(0,200).filter(p=>p&&str(p.name)).map(p=>({name:str(p.name,40),ta:str(p.ta,40),aliases:Array.isArray(p.aliases)?p.aliases.slice(0,10).map(a=>str(a,40)):[],cost:num(p.cost)||0,price:num(p.price)||0,mrp:num(p.mrp)||0,cat:str(p.cat,30),comm:num(p.comm,0,100)||0})),
    entries:v.entries.slice(-5000).filter(e=>e&&Number.isFinite(+e.ts)).map(e=>({ts:+e.ts,net:num(e.net,-1e7,1e7)||0,text:str(e.text,120),
      k:['sale','expense','return'].includes(e.k)?e.k:'',p:str(e.p,40),ta:str(e.ta,40),q:num(e.q,0,100000)||0,r:num(e.r)||0,d:num(e.d)||0,
      ...(e.s==='shop'?{s:'shop'}:{}),...(e.nc?{nc:1}:{})}))}}}catch(e){}
  return {products:DEFAULT_PRODUCTS.map(p=>({...p})),entries:[]}}
let S=load();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const findProd=(name,ta)=>{const n=String(name||'').toLowerCase(),t=String(ta||'');
  return S.products.find(p=>p.name.toLowerCase()===n||(n&&(n.startsWith(p.name.toLowerCase())||p.name.toLowerCase().startsWith(n)))||(t&&(p.ta===t||p.aliases.includes(t))))};

/* ---------- Tamil numbers for the voice reply ---------- */
const U=['','ஒன்னு','ரெண்டு','மூணு','நாலு','அஞ்சு','ஆறு','ஏழு','எட்டு','ஒம்பது'];
const TEEN=['பத்து','பதினொன்னு','பன்னெண்டு','பதிமூணு','பதினாலு','பதினஞ்சு','பதினாறு','பதினேழு','பதினெட்டு','பத்தொம்பது'];
const TT=['','','இருபது','முப்பது','நாப்பது','அம்பது','அறுபது','எழுபது','எம்பது','தொண்ணூறு'];
const TP=['','','இருபத்தி','முப்பத்தி','நாப்பத்தி','அம்பத்தி','அறுபத்தி','எழுபத்தி','எம்பத்தி','தொண்ணூத்தி'];
const HH=['','நூறு','இருநூறு','முன்னூறு','நானூறு','ஐநூறு','அறுநூறு','எழுநூறு','எண்ணூறு','தொள்ளாயிரம்'];
const HP=['','நூத்தி','இருநூத்தி','முன்னூத்தி','நானூத்தி','ஐநூத்தி','அறுநூத்தி','எழுநூத்தி','எண்ணூத்தி','தொள்ளாயிரத்தி'];
const t99=n=>n<10?U[n]:n<20?TEEN[n-10]:(n%10?TP[Math.floor(n/10)]+' '+U[n%10]:TT[n/10]);
const t999=n=>{const h=Math.floor(n/100),r=n%100;return !h?t99(r):(r?HP[h]+' '+t99(r):HH[h])};
function taNum(x){let n=Math.round(Math.abs(x));if(!n)return 'பூஜ்ஜியம்';const o=[];const l=Math.floor(n/1e5);n%=1e5;const k=Math.floor(n/1e3);n%=1e3;
  if(l)o.push((l===1?'ஒரு':t999(l))+(k||n?' லட்சத்தி':' லட்சம்'));if(k)o.push((k===1?'':t999(k)+' ')+(n?'ஆயிரத்தி':'ஆயிரம்'));if(n)o.push(t999(n));return o.join(' ').trim()}
const taRs=n=>taNum(n)+' ரூபா';const taQty=n=>Math.round(n)===1?'ஒரு':taNum(n);

/* ---------- server calls (our own secure endpoints) ---------- */
async function post(path,body,isForm){
  const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),30000);
  try{const r=await fetch(path,{method:'POST',body:isForm?body:JSON.stringify(body),headers:isForm?{}:{'content-type':'application/json'},signal:ctrl.signal,credentials:'same-origin'});
    let d=null;try{d=await r.json()}catch(e){}
    if(r.status===401&&path!=='/api/login'&&globalThis.kShowLogin)globalThis.kShowLogin();
    if(!r.ok){const er=new Error((d&&typeof d.error==='string'?d.error:'Server error').slice(0,120));er.data=d;er.status=r.status;throw er}return d}
  finally{clearTimeout(t)}
}

/* ---------- UI helpers ---------- */
let voiceOff=false;
const status=(m,err,kind)=>{const s=$('#status');s.textContent=m||'';s.classList.toggle('err',!!err);s.classList.toggle('keywarn',kind==='key');s.classList.toggle('work',kind==='work');s.classList.toggle('ok',kind==='ok')};
const dbg={};const showDbg=()=>{$('#debug').textContent=JSON.stringify(dbg,null,2)};
function renderToday(){const t0=new Date();t0.setHours(0,0,0,0);const v=S.entries.filter(e=>e.ts>=t0.getTime()).reduce((a,e)=>a+e.net,0);
  const t=$('#today');if(!S.entries.length){t.hidden=true;return}t.hidden=false;
  t.innerHTML=`<span class="${v<0?'neg':'pos'}">${v<0?IC.down:IC.up}</span><span>${v<0?'இன்னைக்கு நஷ்டம் · Today\'s loss':'இன்னைக்கு லாபம் · Today\'s profit'}</span><span class="amt num ${v<0?'neg':'pos'}">${esc(rsSigned(v))}</span>`}
renderToday();

/* ---------- one language at a time: தமிழ் or English (switch at the top) ---------- */
let UI_LANG='en',UI_SHOW='en';try{const v=localStorage.getItem('kanakku-lang');if(v==='en'||v==='ta'||v==='hi'){UI_SHOW=v;UI_LANG=v==='hi'?'en':v}}catch(e){}   // English by default; Hindi shows the English text, translated by hindi.js
const TA=/[\u0B80-\u0BFF]/,LAT=/[A-Za-z]/;
const isTa=t=>TA.test(t),isEn=t=>LAT.test(t)&&!TA.test(t);
const ORIG=new WeakMap();let langBusy=false;
function pickText(node){                       // "தமிழ் · English" in one piece of text -> keep one side
  const o=ORIG.has(node)?ORIG.get(node):node.nodeValue;if(!o||o.indexOf(' · ')<0)return;
  const i=o.indexOf(' · '),a=o.slice(0,i),b=o.slice(i+3);let keep=null;
  if(isTa(a)&&isEn(b))keep=UI_LANG==='ta'?a:b;else if(isEn(a)&&isTa(b))keep=UI_LANG==='ta'?b:a;
  if(keep===null)return;ORIG.set(node,o);if(node.nodeValue!==keep)node.nodeValue=keep}
function pickPair(el){if(el.querySelector(':scope>[data-l]'))return;                         // <b>தமிழ்</b><span>English</span> side by side -> hide one
  const kids=[...el.childNodes].filter(n=>n.nodeType===1?!/^(svg|button|input)$/i.test(n.tagName):n.nodeValue.trim());
  if(kids.length!==2||kids.some(n=>n.nodeType===1&&n.matches('[data-keep],[data-keep] *')))return;const [x,y]=kids,tx=(ORIG.get(x)??x.textContent).trim(),ty=(ORIG.get(y)??y.textContent).trim();
  if(!(isTa(tx)&&(isEn(ty)||(/[\u0900-\u097F]/.test(ty)&&!isTa(ty))))){kids.forEach(n=>n.nodeType===1&&n.classList.remove('lx'));return}
  for(const [n,lang] of [[x,'ta'],[y,'en']]){const show=UI_LANG===lang;
    if(n.nodeType===1){n.classList.toggle('lx',!show)}else{ORIG.has(n)||ORIG.set(n,n.nodeValue);const v=show?ORIG.get(n):'';if(n.nodeValue!==v)n.nodeValue=v}}}
function applyLang(root=document.body){if(langBusy)return;langBusy=true;
  try{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const ts=[];while(w.nextNode())ts.push(w.currentNode);ts.forEach(pickText);
    root.querySelectorAll('b,span,small,h2,p,button,label,div').forEach(el=>{if(el.childNodes.length<=4)pickPair(el)})}
  finally{langBusy=false}}
function setLang(l){if(!['en','ta','hi'].includes(l))l='en';UI_SHOW=l;UI_LANG=l==='hi'?'en':l;globalThis.KLANG=UI_LANG;globalThis.KUI=l;try{localStorage.setItem('kanakku-lang',l)}catch(e){}document.documentElement.lang=l;
  document.querySelectorAll('#langSw .seg').forEach(b=>{const on=b.dataset.lang===l;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  
  $('#typeIn').placeholder=l==='ta'?'டைப் பண்ணுங்க':l==='hi'?'यहाँ लिखें':'Type here';applyLang()}
new MutationObserver(()=>applyLang()).observe(document.body,{childList:true,subtree:true,characterData:true});
globalThis.setKLang=setLang;setLang(UI_SHOW);

/* ---------- recording ---------- */
let rec=null,chunks=[],stream=null,tick=null,startAt=0,busy=false;
const recHint=()=>holdMode?'<b data-l="ta">கேட்கிறேன்…</b><b data-l="en">Listening…</b><span data-l="ta">பேசி முடித்ததும் விரலை எடுங்கள்</span><span data-l="en">Let go when you finish</span>'
  :'<b data-l="ta">கேட்கிறேன்…</b><b data-l="en">Listening…</b><span data-l="ta">முடித்ததும் மீண்டும் தட்டுங்கள்</span><span data-l="en">Tap again when you finish</span>';
function setRecHint(){if(rec&&rec.state==='recording')$('#lab').innerHTML=recHint()}
function setRec(on){$('#app').classList.toggle('is-rec',on);$('#mic').setAttribute('aria-label',on?'Listening. Tap to finish now':'Tap to start speaking');
  $('#lab').innerHTML=on?recHint():'<b data-l="ta">தட்டிப் பேசுங்கள்</b><b data-l="en">Tap to speak</b><span data-l="ta">விற்பனையைச் சொல்லுங்கள் அல்லது லாபத்தைக் கேளுங்கள். அழுத்திப் பிடித்தும் பேசலாம்.</span><span data-l="en">Record a sale or ask about your profit. You can also press and hold.</span>'}
// Sarvam's quick speech-to-text takes at most 30 s per file, so a long recording is
// cut into pieces of SEG_SEC seconds (each a complete audio file) and the texts are joined.
let SEG_SEC=28;let segs=[],mime='',stopping=false;
function newRecorder(){
  const r=new MediaRecorder(stream,mime?{mimeType:mime,audioBitsPerSecond:32000}:{});const parts=[];
  r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
  r.onstop=()=>{const blob=new Blob(parts,{type:r.mimeType||mime||'audio/webm'});if(blob.size>=1500)segs.push(blob);
    if(stopping){stopVad();stream.getTracks().forEach(t=>t.stop());clearInterval(tick);$('#timer').textContent='';setRec(false);
      if(canceled){canceled=false;status('மைக் நிறுத்திட்டேன் · Mic off. Tap the mic to talk again.');return}
      if(!segs.length){status('கேட்கவில்லை · Too short. Please try again.',true);return}handleAudio(segs)}
    else{rec=newRecorder();rec.start()}};          // next piece starts straight away
  return r}
const NO=/^(தப்பு|தப்பா|இல்ல|இல்லை|வேண்டாம்|அது தப்பு|thappu|illa|venam|vendam|no|nope|wrong|undo|cancel|delete( it)?|remove( it)?)[\s.!,]*(போச்சு|it|that)?[\s.!]*$/i;
let lastSavedAt=0;
function undoLast(lang,o={}){const e=S.entries.pop();if(!e)return;save();renderToday();lastSavedAt=0;
  $('#result').innerHTML=`<article class="card"><span class="tag">எடுத்துட்டேன் · REMOVED</span><div class="box note">${esc(e.p||'')} · ${esc(rsSigned(e.net))} — removed. Say the sale again.</div></article>`;
  if(!o.quiet)speak(lang==='en'?'Okay, I removed it. Say it again.':'சரி, அதை எடுத்துட்டேன். திரும்ப சொல்லுங்க.',lang)}
const YES=/^(சரி|சரிதான்|ஆமா|ஆமாம்|ஓகே|ok|okay|yes|yeah|correct|save|sari|seri|aama|aamaa|crct|சேவ் பண்ணு|save pannu)[\s.!,]*(சரி|பண்ணு|pannu|it)?[\s.!]*$/i;
/* ---------- hands-free: stops by itself when you pause, and listens again after each answer ---------- */
let handsFree=false,vad=null,holdMode=false;
const NOSPEECH_MS=15000;   // mic switches off only if nothing at all is said for 15 s
function startVad(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  const ctx=new AC(),src=ctx.createMediaStreamSource(stream),an=ctx.createAnalyser();an.fftSize=1024;src.connect(an);
  const buf=new Float32Array(an.fftSize),t0=Date.now();let floor=0.005,heard=false,voiceAt=0,firstAt=0,loud=0;
  const iv=setInterval(()=>{if(stopping){stopVad();return}an.getFloatTimeDomainData(buf);let sum=0;for(const v of buf)sum+=v*v;const rms=Math.sqrt(sum/buf.length),now=Date.now();
    floor=rms<floor?rms:Math.min(0.05,floor*1.01+0.00005);   // background noise level, follows the quietest moments
    const thr=Math.max(0.02,floor*3.5);
    if(rms>thr){loud+=1;if(loud>=4){if(!heard)firstAt=now;heard=true;voiceAt=now}}else loud=0;
    // people pause to think: wait longer while the sentence is still short
    if(holdMode)return;   // holding the mic: only letting go stops it
    // Thinking pauses are fine: once the seller has spoken, ONLY a tap (or the 55 s limit) ends the recording.
    if(!heard&&now-t0>NOSPEECH_MS)cancelRec()},80);
  vad={ctx,iv}}catch(e){vad=null}}
function stopVad(){if(!vad)return;clearInterval(vad.iv);try{vad.ctx.close()}catch(e){}vad=null}
function cancelRec(){stopVad();segs=[];stopping=true;canceled=true;if(rec&&rec.state==='recording')rec.stop()}
let canceled=false;
const saveable=d=>d&&!d.amb&&!(d.type==='need_price'||(d.type==='sale'&&!d.costKnown)||(d.type==='remove_product'&&d.missing));
// After Kanakku finishes speaking: a finished entry is saved by itself. The mic only starts when you tap it.
function listenAgain(){}   // nothing starts by itself: the seller taps the mic, or says / taps சரி to save
async function startRec(){stopVoice();
  if(!navigator.mediaDevices||!window.MediaRecorder){status('This browser cannot record. Please use Chrome, or type below.',true);return}
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}})}
  catch(e){status('மைக் அனுமதி தேவை · Please allow the microphone.',true);return}
  mime=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t))||'';
  segs=[];stopping=false;canceled=false;rec=newRecorder();rec.start();startVad();startAt=Date.now();let segAt=startAt;setRec(true);status('');
  tick=setInterval(()=>{const now=Date.now(),s=Math.floor((now-startAt)/1000);$('#timer').textContent=`0:${String(s).padStart(2,'0')}`;
    if(s>=MAX_SEC){stopRec();return}
    if(now-segAt>=SEG_SEC*1000&&rec&&rec.state==='recording'){segAt=now;rec.stop()}},250);
}
function stopRec(){stopping=true;if(rec&&rec.state==='recording')rec.stop()}

/* ---------- pipeline ---------- */
// Tap to talk: a card that shows Gemini is working (step 1 writing, step 2 finding the sale). The answer card replaces it.
function workCard(step){const en=(globalThis.KLANG||'ta')==='en';const st=(n,ta,e)=>`<li class="${n<step?'done':n===step?'now':''}">${n<step?'✓':n===step?'<span class="spin" aria-hidden="true"></span>':'•'} ${esc(en?e:ta)}</li>`;
  $('#result').innerHTML=`<article class="card workcard" role="status" aria-live="polite"><b>${esc(en?'Gemini is working…':'Gemini வேலை செய்கிறது…')}</b><ol class="worksteps">${st(1,'நீங்க சொன்னதை எழுதுது','Writing what you said')}${st(2,'விற்பனையைக் கண்டுபிடிக்குது','Finding the sale')}</ol></article>`;
  requestAnimationFrame(()=>{const c=$('#result .workcard');if(c)c.scrollIntoView({behavior:'smooth',block:'center'})})}
function clearWork(){const w=$('#result .workcard');if(w)w.remove()}
async function handleAudio(blobs){
  blobs=Array.isArray(blobs)?blobs:[blobs];
  busy=true;$('#mic').disabled=true;status('கேட்டதை எழுதுறேன்… · Writing what you said…',false,'work');workCard(1);
  const t0=performance.now();const texts=[];
  let pre=null;
  try{for(const blob of blobs){const fd=new FormData();fd.append('file',blob,blob.type.includes('mp4')?'a.m4a':'a.webm');fd.append('products',JSON.stringify(S.products.map(p=>p.name).slice(0,30)));
      try{const d=await post('/api/stt',fd,true);if(d&&d.text){texts.push(d.text);if(d.by)dbg.stt_by=d.by;if(d.ai)pre=d.ai}}catch(e){if(!texts.length&&blob===blobs[blobs.length-1])throw e;dbg.stt_piece_error=e.message}}
    dbg.stt_ms=Math.round(performance.now()-t0);dbg.stt_pieces=blobs.length;dbg.transcript=texts.join(' ');
    if(!texts.length)throw new Error('Could not hear clearly');
    const said=texts.join(' ');
    // a stray noise turned into one or two unclear words: ignore it instead of answering
    if(blobs.length===1&&pre&&pre.type==='unknown'&&said.trim().split(/\s+/).length<=2&&!YES.test(said.trim())&&!NO.test(said.trim())&&!/\d/.test(said)){
      dbg.ignored=said;showDbg();status('சரியா கேட்கல, திரும்ப சொல்லுங்க · Didn\'t catch that, please say it again',true);return}
    // An unfinished sentence (Kanakku couldn't find a sale or question in it) + this recording = one sentence.
    const pp=globalThis.kPending;if(pp&&Date.now()-pp.at<180000){const joined=pp.text+' '+said;globalThis.kPending=null;dbg.joined=joined;showDbg();await handleText(joined,null);return}
    await handleText(said,blobs.length===1?pre:null)}
  catch(e){status(`${e.message} · கொஞ்சம் திரும்ப சொல்லுங்க`,true);dbg.stt_error=e.message;dbg.stt_detail=e.data||null;dbg.stt_http=e.status||null;showDbg()}
  finally{busy=false;$('#mic').disabled=false;clearWork()}
}
async function handleText(text,pre=null){try{return await handleText0(text,pre)}finally{clearWork()}}
async function handleText0(text,pre=null){
  text=str(text,1500);if(!text){status('கொஞ்சம் திரும்ப சொல்லுங்க · Please say it again',true);return}
  lastQ=text;
  if(current&&current.type!=='need_price'&&!(current.type==='sale'&&!current.costKnown)&&YES.test(text.trim())){commit();return}
  if(!current&&NO.test(text.trim())&&lastSavedAt&&Date.now()-lastSavedAt<180000){undoLast(detectLang(text));return}
  // answering "how much each?" with just a number completes the pending sale
  // a follow-up answer is just a number; a sentence with a sale/expense/return word is a NEW entry
  const isNew=tokenize(text).some(t=>has(t,KW.sale)||has(t,KW.exp)||has(t,KW.ret));
  if(!isNew&&current&&current.type==='sale'&&!current.costKnown){const n=parseNums(tokenize(text));if(n.length&&!findProduct(tokenize(text),S.products)){
    const p=current;const allTogether=p.qty>1&&TOGETHER.test(text),cv=allTogether?Math.max(...n.map(z=>z.v))/p.qty:n[n.length-1].v;const d=toDraft({noAmb:true,type:'sale',product:p.name,product_ta:p.ta,qty:p.qty,price_each:p.price,cost_each:cv,courier:p.courier||null,packing:p.packing||null},p.text+' · '+text);if(d){d.lang=p.lang||'ta';$('#said').textContent=d.text;status('');showResult(d);return}}}
  if(!isNew&&current&&current.type==='need_price'){const n=parseNums(tokenize(text));if(n.length&&!findProduct(tokenize(text),S.products)){
    const p=current;const d=toDraft({noAmb:true,type:'sale',product:p.name,product_ta:p.ta,qty:p.qty,price_each:n[n.length-1].v},p.text+' · '+text);if(d){d.lang=p.lang||'ta';$('#said').textContent=d.text;status('');showResult(d);return}}}
  $('#saidBox').hidden=false;$('#said').textContent=text;$('#fixBox').hidden=true;
  if(askAdvice(text)&&!/\d/.test(text)){status('');dbg.engine='advice (on device)';showDbg();showAdvice('today',detectLang(text));return}
  {const per=askPeriod(text);if(per){const f=askFocus(text);status('');dbg.engine='summary (on device)';dbg.ai={type:'summary',period:per,focus:f};showDbg();showSummary(per,f,detectLang(text));return}}
  status('கணக்கு போடுறேன்… · Calculating…',false,'work');workCard(2);
  const t0=performance.now();let x=null;
  try{x=pre||await post('/api/understand',{text,products:S.products.map(p=>({name:p.name}))});dbg.ai_ms=pre?0:Math.round(performance.now()-t0);dbg.ai=x;dbg.engine='AI '+((x&&x.by)||'')+(pre?' (with hearing)':'')}
  catch(e){dbg.ai_error=e.message;x=fromLocal(text);dbg.engine='local backup parser';dbg.ai=x}
  showDbg();
  if(x&&x.type==='summary'){status('');showSummary(['today','yesterday','week','month'].includes(x.period)?x.period:'today',['profit','loss'].includes(x.focus)?x.focus:askFocus(text),detectLang(text));return}
  let d=toDraft(x,text);if(d)d.lang=detectLang(text);
  if(!d&&/^AI /.test(dbg.engine||'')){const y=fromLocal(text);const d2=(x&&x.type!=='unknown')||(y&&(y.price_each||y.total||y.expense_amount))?toDraft(y,text):null;if(d2){d=d2;d.lang=detectLang(text);dbg.engine=dbg.engine+' → local backup parser';dbg.local=y;showDbg()}}
  if(!d&&!voiceOff&&x&&x.type==='unknown'&&!/backup/.test(dbg.engine)){status('');globalThis.kPending={text,at:Date.now()};showAsk(text,true);return}
  if(!d){status('புரியவில்லை · I could not find a sale in that. Please say it again, or fix the text.',true);showFix(text);$('#result').innerHTML='';return}
  status('');showResult(d);
}

/* ---------- profit summary: "இன்னைக்கு / இந்த வாரம் / இந்த மாசம் லாபம் எவ்வளவு?" ---------- */
const PERIODS={today:['இன்னைக்கு','Today'],yesterday:['நேத்து','Yesterday'],week:['இந்த வாரம்','This week'],month:['இந்த மாசம்','This month']};
function periodStart(per){const d=new Date();d.setHours(0,0,0,0);
  if(per==='yesterday'){d.setDate(d.getDate()-1)}
  else if(per==='week'){const wd=(d.getDay()+6)%7;d.setDate(d.getDate()-wd)}   // week starts Monday
  else if(per==='month'){d.setDate(1)}
  return d.getTime()}
function summarize(per){
  const from=periodStart(per),to=per==='yesterday'?periodStart('today'):Infinity;
  const es=S.entries.filter(e=>e.ts>=from&&e.ts<to);
  const by=new Map();let total=0,sales=0,pieces=0,expense=0,discount=0;
  for(const e of es){total+=e.net;
    if(e.k==='expense'){expense+=-e.net;continue}
    if(e.k==='sale'){sales++;pieces+=e.q||0;discount+=e.d||0}
    const key=(e.p||'').toLowerCase()||'—';const g=by.get(key)||{name:e.p||'Other',ta:e.ta||e.p||'',net:0,q:0};
    g.net+=e.net;if(e.k==='sale')g.q+=e.q||0;by.set(key,g)}
  const prods=[...by.values()].sort((a,b)=>b.net-a.net);
  return {per,count:es.length,total,sales,pieces,expense,discount,prods,losers:prods.filter(g=>g.net<0).sort((a,b)=>a.net-b.net)}}
const nm=g=>g.ta||g.name;
const listSay=gs=>gs.slice(0,3).map(g=>`${nm(g)} ${taRs(g.net)}`).join(', ')+(gs.length>3?`. இன்னும் ${taNum(gs.length-3)} பொருள்`:'');
function summaryReplyEn(m,focus){const pe={today:'Today',yesterday:'Yesterday',week:'This week',month:'This month'}[m.per];
  const say=gs=>gs.slice(0,3).map(g=>`${g.name} ${enRs(g.net)}`).join(', ')+(gs.length>3?`, and ${gs.length-3} more`:'');
  if(!m.count)return `${pe}, nothing is saved yet. Tell me a sale.`;
  const winners=m.prods.filter(g=>g.net>0).sort((a,b)=>b.net-a.net);let t;
  if(focus==='profit'){t=winners.length?`${pe}, profit came from: ${say(winners)}.`:`${pe}, no product made a profit.`;
    if(m.losers.length)t+=` But ${m.losers[0].name} lost ${enRs(m.losers[0].net)}.`;t+=` Overall ${m.total<0?'loss':'profit'} ${enRs(m.total)}.`}
  else if(focus==='loss'){t=m.losers.length?`${pe}, loss came from: ${say(m.losers)}.`:`${pe}, no product made a loss. Good!`;t+=` Overall ${m.total<0?'loss':'profit'} ${enRs(m.total)}.`}
  else{t=`${pe} ${m.total<0?'loss':'profit'} ${enRs(m.total)}. ${m.sales} sale${m.sales===1?'':'s'}.`;
    if(m.losers.length)t+=` Careful, ${m.losers[0].name} lost ${enRs(m.losers[0].net)}.`;else if(winners.length)t+=` Best product: ${winners[0].name}.`}
  return t.replace(/\s+/g,' ').trim()}
function summaryReply(m,focus,lang){if(lang==='en')return summaryReplyEn(m,focus);const pt=PERIODS[m.per][0];
  if(!m.count)return `${pt} இன்னும் எதுவும் சேமிக்கல. ஒரு விற்பனை சொல்லுங்க.`;
  const winners=m.prods.filter(g=>g.net>0).sort((a,b)=>b.net-a.net);let t;
  if(focus==='profit'){
    t=winners.length?`${pt} லாபம் வந்த பொருள்: ${listSay(winners)}.`:`${pt} எந்த பொருள்லயும் லாபம் இல்ல.`;
    if(m.losers.length)t+=` ஆனா ${nm(m.losers[0])}-ல நஷ்டம் ${taRs(m.losers[0].net)}.`;
    t+=` மொத்தம் ${m.total<0?'நஷ்டம்':'லாபம்'} ${taRs(m.total)}.`}
  else if(focus==='loss'){
    t=m.losers.length?`${pt} நஷ்டம் வந்த பொருள்: ${listSay(m.losers)}.`:`${pt} எந்த பொருள்லயும் நஷ்டம் இல்ல. நல்லது!`;
    t+=` மொத்தம் ${m.total<0?'நஷ்டம்':'லாபம்'} ${taRs(m.total)}.`}
  else{
    t=`${pt} ${m.total<0?'நஷ்டம்':'லாபம்'} ${taRs(m.total)}. ${m.sales?`${taNum(m.sales)} விற்பனை.`:''}`;
    if(m.losers.length){t+=` கவனம், ${nm(m.losers[0])}-ல நஷ்டம் ${taRs(m.losers[0].net)}.`;if(m.losers.length>1)t+=` இன்னும் ${taNum(m.losers.length-1)} பொருள்ல நஷ்டம்.`}
    else if(winners.length)t+=` அதிக லாபம் ${nm(winners[0])}.`}
  return t.replace(/\s+/g,' ').trim()}
let sumFocus=null,sumLang='ta';
function showSummary(per,focus=null,lang=sumLang,o={}){globalThis.kPending=null;
  sumFocus=focus;sumLang=lang||globalThis.KLANG||'ta';current=null;$('#fixBox').hidden=true;
  const m=summarize(per);const pt=PERIODS[per][0],pe=PERIODS[per][1];
  document.querySelectorAll('[data-sum]').forEach(b=>{const on=b.dataset.sum===per;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});   // the period tabs are shown once, in the bar above
  let body;
  if(!m.count)body=`<div class="box note">இன்னும் எதுவும் சேமிக்கல · Nothing saved for ${pe.toLowerCase()} yet. Speak a sale to start.</div>`;
  else body=`${totalBox(m.total,m.total<0?`${pt} நஷ்டம்`:`${pt} லாபம்`,`${pe} · ${m.sales} sale${m.sales===1?'':'s'}${m.pieces?` · ${m.pieces} pcs`:''}`)}
    ${m.losers.map(l=>`<div class="warn" role="note">${IC.warn}<div><b>${esc(l.name)}: ${esc(rs(l.net))} ${esc(pe.toLowerCase())}</b>${esc(l.ta||l.name)}-ல நஷ்டம். விலையை அல்லது courier-ஐ பாருங்க · Check its price or courier.</div></div>`).join('')}
    ${focus&&!(focus==='loss'&&!m.losers.length)?`<div class="tag" style="background:${focus==='loss'?'var(--bad-box)':'var(--ok-box)'};color:${focus==='loss'?'var(--on-bad-box)':'var(--on-ok-box)'}">${focus==='loss'?'நஷ்டம் வந்த பொருள் · Products in loss':'லாபம் வந்த பொருள் · Products in profit'}</div>`:''}
    <div class="rows">${(focus==='loss'?[...m.prods].sort((a,b)=>a.net-b.net):m.prods).slice(0,8).map(g=>`<div class="row"><span>${esc(g.name)}${g.q?` <small class="num">· ${g.q} pcs</small>`:''}</span><b class="num ${g.net<0?'neg':'pos'}">${esc(rsSigned(g.net))}</b></div>`).join('')}
    ${m.expense?row('செலவு','Expenses',`−${rs(m.expense)}`,'neg'):''}</div>`;
  const reply=summaryReply(m,focus,sumLang);
  $('#result').innerHTML=`<article class="card"><span class="tag">கணக்கு · SUMMARY</span>${body}
    <div class="box reply">${IC.spk}<div><span class="rt">${esc(reply)}</span><small class="rt2"></small></div></div>
    <div class="acts"><div class="two"><button class="btn tur" id="againBtn">${IC.replay}மீண்டும் கேள் · Hear again</button><button class="btn" id="closeBtn">${IC.close}மூடு · Close</button></div></div></article>`;
  requestAnimationFrame(()=>{const c=$('#result .card');if(c)c.scrollIntoView({behavior:'smooth',block:'start'})});
  if(!o.quiet)talk('summary',{...summFacts(m),focus},sumLang,reply,summaryReply(m,focus,globalThis.KLANG||'ta'));
}
/* ---------- "How did today go?": the app works out every number and picks the tip; the AI (in Live) only says it ---------- */
const saveOk=d=>!!d&&!(d.type==='need_price'||(d.type==='sale'&&!d.costKnown)||(d.type==='remove_product'&&d.missing));
function dayAdvice(per='today'){
  const m=summarize(per),y=per==='today'?summarize('yesterday'):null;
  const sold=m.prods.filter(g=>g.q>0&&g.net>0).map(g=>({...g,each:g.net/g.q}));
  const winners=m.prods.filter(g=>g.net>0).sort((a,b)=>b.net-a.net);
  const best=winners[0]||null,low=sold.length>=2?[...sold].sort((a,b)=>a.each-b.each)[0]:null;
  let tip;
  if(!m.count)tip={kind:'nothing_yet'};
  else if(m.losers.length)tip={kind:'loss',product:nm(m.losers[0]),product_en:m.losers[0].name,loss:R(-m.losers[0].net)};
  else if(m.discount>0&&(m.total<=0||m.discount>=0.2*m.total))tip={kind:'discounts',discount:R(m.discount)};
  else if(low&&best&&low!==best&&low.each<best.net/Math.max(1,best.q))tip={kind:'low_margin',product:nm(low),product_en:low.name,margin_each:R(low.each),raise_by:2,extra_per_day:R(2*low.q),pieces:low.q};
  else if(best)tip={kind:'good_day',product:nm(best),product_en:best.name};
  else tip={kind:'keep_going'};
  return {period:per,saved_entries:m.count,total_profit:R(m.total),sales:m.sales,pieces:m.pieces,expenses:R(m.expense),discounts_given:R(m.discount),
    vs_yesterday:y&&y.count?R(m.total-y.total):null,
    best_seller:best?{name:nm(best),name_en:best.name,profit:R(best.net),pieces:best.q}:null,
    lowest_margin:low?{name:nm(low),name_en:low.name,profit_each:R(low.each),pieces:low.q}:null,
    products_in_loss:m.losers.slice(0,3).map(g=>({name:nm(g),name_en:g.name,loss:R(-g.net)})),tip}}
function adviceText(a,lang){const en=lang==='en';const pt=PERIODS[a.period][0],pe=PERIODS[a.period][1];const t=a.tip;
  if(!a.saved_entries)return en?`${pe}, nothing is saved yet. Tell me a sale.`:`${pt} இன்னும் எதுவும் சேமிக்கல. ஒரு விற்பனை சொல்லுங்க.`;
  let s=en?`${pe} ${a.total_profit<0?'loss':'profit'} ${enRs(a.total_profit)}, ${a.sales} sale${a.sales===1?'':'s'}.`
          :`${pt} ${a.total_profit<0?'நஷ்டம்':'லாபம்'} ${taRs(a.total_profit)}. ${a.sales?`${taNum(a.sales)} விற்பனை.`:''}`;
  if(a.vs_yesterday)s+=en?` ${enRs(a.vs_yesterday)} ${a.vs_yesterday>0?'more':'less'} than yesterday.`:` நேத்தை விட ${taRs(a.vs_yesterday)} ${a.vs_yesterday>0?'அதிகம்':'குறைவு'}.`;
  if(t.kind==='loss')s+=en?` ${t.product_en} lost ${enRs(t.loss)}. Check its selling price and buying cost.`:` ${t.product}-ல நஷ்டம் ${taRs(t.loss)}. அதோட விக்கிற விலையையும் வாங்கின விலையையும் பாருங்க.`;
  else if(t.kind==='discounts')s+=en?` You gave ${enRs(t.discount)} in discounts. Giving a little less discount will raise your profit.`:` ${taRs(t.discount)} தள்ளுபடி குடுத்திருக்கீங்க. தள்ளுபடியை கொஞ்சம் குறைச்சா லாபம் கூடும்.`;
  else if(t.kind==='low_margin')s+=en?` ${t.product_en} earns only ${enRs(t.margin_each)} each. If you raise its price by 2 rupees and sell as many as today, you earn ${enRs(t.extra_per_day)} more a day.`:` ${t.product}-ல ஒன்னுக்கு ${taRs(t.margin_each)} தான் லாபம். ரெண்டு ரூபா விலை ஏத்தி, இன்னைக்கு மாதிரி வித்தா, ஒரு நாளைக்கு ${taRs(t.extra_per_day)} கூடுதலா வரும்.`;
  else if(t.kind==='good_day')s+=en?` Good day! ${t.product_en} earned the most.`:` நல்ல நாள்! அதிக லாபம் ${t.product}-ல.`;
  return s.replace(/\s+/g,' ').trim()}
function showAdvice(per='today',lang=globalThis.KLANG||'ta',o={}){
  showSummary(per,null,lang,{quiet:true});
  const a=dayAdvice(per),card=$('#result .card');if(!card)return a;
  const say=adviceText(a,lang),show=adviceText(a,globalThis.KLANG||'ta');
  card.querySelector('.tag').textContent='எப்படி போச்சு · HOW DID IT GO';
  if(a.saved_entries){const box=document.createElement('div');box.className='box note';box.setAttribute('role','note');box.setAttribute('data-keep','');   // keep product names like "laddu ₹40" visible in Tamil mode
    const lines=[];if(a.best_seller)lines.push(['அதிக லாபம்','Best seller',`${a.best_seller.name} ${rs(a.best_seller.profit)}`]);
    if(a.lowest_margin&&a.tip.kind==='low_margin')lines.push(['குறைந்த லாபம்','Lowest profit each',`${a.lowest_margin.name} ${rs(a.lowest_margin.profit_each)}`]);
    if(a.discounts_given)lines.push(['தள்ளுபடி','Discounts given',rs(a.discounts_given)]);
    box.innerHTML=lines.map(l=>row(l[0],l[1],esc(l[2]))).join('');if(lines.length)card.querySelector('.box.reply').before(box)}
  ++replySeq;setReply(say,lang,show);lastReply={t:say,lang};if(!o.quiet)speak(say,lang);return a}
function askAdvice(text){return /(எப்படி\s*போச்சு|எப்டி\s*போச்சு|eppadi\s*pochu|epdi\s*pochu|how\s*(did|was)\s*(today|the\s*day|it\s*go|business)|how('s| is)\s*business|advice|tip\b|ஆலோசனை|யோசனை)/i.test(text)}

/* ---------- "My price list": see, edit and delete saved items (this device only) ---------- */
let editIdx=-1;
function showPriceList(){current=null;$('#fixBox').hidden=true;$('#saidBox').hidden=true;
  const ps=S.products;
  const list=ps.length?ps.map((p,i)=>i===editIdx?`<div class="prow"><form class="pform full" data-pedit="${i}">
      <label class="full">பெயர் · Name<input name="name" value="${esc(p.name)}" maxlength="40" required></label>
      <label>வாங்கின விலை · Cost<input name="cost" inputmode="decimal" value="${p.cost||''}"></label>
      <label>விக்கிற விலை · Selling<input name="price" inputmode="decimal" value="${p.price||''}"></label>
      <label>MRP<input name="mrp" inputmode="decimal" value="${p.mrp||''}"></label>
      <label>வகை · Category<input name="cat" value="${esc(p.cat||'')}" maxlength="30"></label>
      <div class="two full"><button class="btn pri" type="submit">${IC.check}சேமி · Save</button><button class="btn" type="button" data-pcancel="1">${IC.close}ரத்து · Cancel</button></div></form></div>`
    :`<div class="prow"><div><div class="pname" data-keep>${esc(p.ta&&p.ta!==p.name?`${p.ta} · ${p.name}`:p.name)}${p.cat?` <span class="pcat">${esc(p.cat)}</span>`:''}</div>
      <div class="pgrid num"><span><small><span data-l="ta">வாங்கியது</span><span data-l="en">Cost</span></small><b>${p.cost?rs(p.cost):'—'}</b></span><span><small><span data-l="ta">விற்பது</span><span data-l="en">Selling</span></small><b class="pos">${p.price?rs(p.price):'—'}</b></span><span><small>MRP</small><b>${p.mrp?rs(p.mrp):'—'}</b></span></div></div>
      <div class="pacts"><button class="btn" data-pe="${i}" aria-label="Edit ${esc(p.name)}">${IC.edit}</button><button class="btn" data-pd="${i}" aria-label="Delete ${esc(p.name)}">${IC.trash}</button></div></div>`).join('')
    :`<div class="note"><span data-l="ta">இன்னும் பொருள் எதுவும் இல்லை. Kanakku-விடம் சொல்லுங்கள்: “லட்டு வாங்கினது 10, விக்கிறது 20”.</span><span data-l="en">No items yet. Tell Kanakku: “laddu bought at 10, sell at 20”.</span></div>`;
  $('#result').innerHTML=`<article class="card"><span class="tag">விலைப் பட்டியல் · PRICE LIST</span>
    <p class="note" style="margin:0"><span data-l="ta">ஒரு முறை விலையைச் சொன்னால் போதும். அப்புறம் “5 லட்டு” என்று சொன்னாலே போதும்.</span><span data-l="en">Say the prices once. After that, just say “5 laddu”.</span></p>
    ${editIdx<0||!S.products[editIdx]||!S.products[editIdx]._new?`<button class="btn pri" type="button" data-padd="1">${IC.check}<span data-l="ta">புதிய பொருள் சேர்</span><span data-l="en">Add product</span></button>`:''}
    <div class="plist">${list}</div>
    <div class="acts"><button class="btn" id="closeBtn">${IC.close}மூடு · Close</button></div></article>`;
  requestAnimationFrame(()=>{const f=$('#result form[data-pedit]');if(f){f.scrollIntoView({behavior:'smooth',block:'center'});const i=f.querySelector('input');if(i&&!i.value)i.focus();return}const c=$('#result .card');if(c)c.scrollIntoView({behavior:'smooth',block:'start'})})}
let delArm=-1,delTimer=null;
document.addEventListener('submit',e=>{const f=e.target.closest('form[data-pedit]');if(!f)return;e.preventDefault();
  const p=S.products[+f.dataset.pedit];if(!p)return;const v=k=>f.elements[k].value;
  const name=str(v('name'),40);if(p._new){if(!name){f.elements.name.focus();return}p.name=name;p.ta=/[஀-௿]/.test(name)?name:'';p.aliases=[];delete p._new}else if(name&&name!==p.name){p.aliases=[...new Set([p.name,...(p.aliases||[])])].slice(0,10);p.name=name;if(!/[஀-௿]/.test(p.ta||''))p.ta=name}
  p.cost=num(v('cost'))||0;p.price=num(v('price'))||0;p.mrp=num(v('mrp'))||0;p.cat=str(v('cat'),30);
  save();editIdx=-1;showPriceList();status('சேமிக்கப்பட்டது · Saved',false,'ok')});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='priceBtn'){editIdx=-1;showPriceList()}
  else if(b.id==='adviceBtn'){lastQ='';showAdvice('today',globalThis.KLANG||'ta')}
  else if(b.dataset.pe!==undefined){editIdx=+b.dataset.pe;showPriceList()}
  else if(b.dataset.pcancel){const q=S.products[editIdx];if(q&&q._new)S.products.splice(editIdx,1);editIdx=-1;showPriceList()}
  else if(b.dataset.padd){if(editIdx>=0){const q=S.products[editIdx];if(q&&q._new)S.products.splice(editIdx,1)}S.products.push({name:'',ta:'',aliases:[],cost:0,price:0,mrp:0,cat:'',comm:0,_new:1});editIdx=S.products.length-1;showPriceList()}
  else if(b.dataset.pd!==undefined){const i=+b.dataset.pd;
    if(delArm!==i){delArm=i;b.innerHTML=IC.warn+'உறுதியா? · Sure?';clearTimeout(delTimer);delTimer=setTimeout(()=>{delArm=-1;showPriceList()},4000);return}
    clearTimeout(delTimer);delArm=-1;S.products.splice(i,1);save();editIdx=-1;showPriceList();status('நீக்கப்பட்டது · Removed',false,'ok')}});

// Is this sentence a question about profit (not a new sale)? Works without the AI.
// "Which product made a profit / a loss?" -> 'profit' / 'loss'; a plain "how much?" -> null
function askFocus(text){const t=' '+text.toLowerCase()+' ';
  const which=/(எந்த|எது|எதுல|எதில|எந்தப்|endha|endhe|entha|edhu|edhula|ethula|ethu|which|what product|best|top|அதிக\s*லாபம்|athiga|adhiga)/i.test(t);
  if(!which)return null;
  return /(நஷ்டம்|நஷ்ட|loss|nashtam|nastam|nashta)/i.test(t)?'loss':'profit'}
function askPeriod(text){const t=' '+text.toLowerCase()+' ';
  const sold=/(vithen|vitten|vithom|sold|sell\s*pann|sale\s*pann|விற்றேன்|வித்தேன்|வித்தோம்|விற்பனை\s*செய்த|kuduthen|குடுத்தேன்|கொடுத்தேன்|vaanginen|வாங்கினேன்|return|ரிட்டர்ன்|திரும்ப\s*வந்)/i.test(t);
  if(sold||/\d/.test(t))return null;
  const ask=/(லாபம்|நஷ்டம்|கணக்கு|எவ்வளவு|எவ்ளோ|எவ்வளோ|எத்தனை|evlo|evvalavu|evlavu|ethana|laabam|labam|profit|loss|summary|report|kanakku|total|how much|sambath|சம்பாதி)/i.test(t);
  if(!ask)return null;
  if(/(நேத்து|நேற்று|nethu|nethiki|yesterday)/i.test(t))return 'yesterday';
  if(/(வாரம்|வாரத்து|vaaram|vaarathu|week)/i.test(t))return 'week';
  if(/(மாசம்|மாதம்|மாசத்து|maasam|masam|month)/i.test(t))return 'month';
  return 'today'}
/* backup: the on-device parser if the AI is unavailable */
function fromLocal(text){const p=parse(text,S.products);if(!p)return null;
  return {type:p.type==='product'?'product_price':p.type,product:p.product||p.label||null,qty:p.qty??null,price_each:p.price??null,cost_each:p.type==='product'?p.cost:(p.newCost??null),
    total:null,courier:p.courier??null,packing:p.packing??null,return_charge:p.charge??null,expense_amount:p.amount??null,expense_label:p.label??null}}

// "ரெண்டும் / bag-உமே / rendum / both / total" -> the price said is for all pieces together
const TOGETHER=/(ரெண்டும்|ரெண்டுமே|இரண்டும்|மூணும்|மூன்றும்|நாலும்|அஞ்சும்|எல்லாம்|எல்லாமே|சேர்த்து|சேத்து|மொத்தம்|[a-z஀-௿]-?உமே|\brendum|\brendume|\bmoonum|\bellam|\bellame|\bserthu|\bsethu|\bmotham|\bmottham|\btotal|\bboth|\btogether|\ball of them)/i;
function fixTotal(x,text){
  if(!x||x.type!=='sale'&&x.type!=='return')return x;
  const qty=num(x.qty,0,1e5)||1,pe=num(x.price_each);
  if(qty<2||pe==null||num(x.total)!=null||!TOGETHER.test(text)||tokenize(text).some(t=>has(t,KW.each)))return x;
  const said=(String(text).replace(/(\d),(\d)/g,'$1$2').match(/\d+(\.\d+)?/g)||[]).map(Number);
  if(said.includes(pe)&&!said.includes(qty*pe))return {...x,price_each:null,total:pe};   // the AI took the total as "each"
  return x}
// "Bought 5 laptops for 5,20,000, sold to 5 people for 6 lakh": amounts for a whole lot.
// Turn a total buying cost into a per-piece cost, and when it isn't said whether an amount is each or for all,
// pick the reading where selling and buying amounts are closest (a 5x margin is far less likely than a 15%).
function fixLot(x,text){
  if(!x||x.type!=='sale')return x;
  const qty=num(x.qty,0,1e5)||1;let ct=num(x.cost_total),ce=num(x.cost_each),pe=num(x.price_each),pt=num(x.total);
  if(ct!=null&&ce==null&&qty>0){ce=ct/qty;x={...x,cost_each:ce}}
  if(qty<2||tokenize(text).some(t=>has(t,KW.each))||TOGETHER.test(text))return x;
  const p=pe!=null?pe:pt,c=ce;if(p==null||c==null||!(p>0&&c>0))return x;
  const opts=[];for(const pEach of [true,false])for(const cEach of (ct!=null?[true]:[true,false])){
    const S=pEach?p*qty:p,C=cEach?c*qty:c;opts.push({pEach,cEach,score:Math.abs(Math.log(S/C))})}
  opts.sort((a,b)=>a.score-b.score);const best=opts[0];
  const aiOpt=opts.find(o=>o.pEach===(pe!=null)&&o.cEach===true)||best;   // how the AI read it
  if(!(aiOpt.score>Math.log(4)&&best.score<Math.log(2)))return x;          // only overrule a clearly unlikely reading (over 4x margin)
  return {...x,price_each:best.pEach?p:null,total:best.pEach?null:p,cost_each:best.cEach?c:c/qty}}
// Words right after a quantity ("2 கண்ணாடி", "3 diary") = the thing actually sold
function soldWords(text){const toks=tokenize(text),nums=parseNums(toks),out=[];
  const isKw=t=>Object.values(KW).some(l=>has(t,l))||FILL.includes(t)||numVal(t)||/^\d/.test(t);
  for(const n of nums){const w=toks[n.j+1],nx=toks[n.j+2]||'';if(n.v>100||!w||isKw(w))continue;
    if(has(toks[n.i-1]||'',KW.rupee)||has(w,KW.rupee))continue;
    if(/^(shop|kadai|kada|கடை|store|person|persons|people|பேர்|customer|super|market|mart)/.test(w)||/^(shop|kadai|கடை|store|market|மார்க்கெட்|mart|supermarket)/.test(nx))continue;
    out.push(w.replace(SUF,''))}
  return [...new Set(out)]}
function fixProduct(x,text){
  if(!x||(x.type!=='sale'&&x.type!=='return')||!x.product)return x;
  // amount words are never a product ("ஒரு லட்சத்துக்கு sale" -> not a product called "Lakh")
  const AMT=/^(lakh|lac|laksh|crore|thousand|hundred|rupee|rs$|amount|money|cash|லட்ச|கோடி|ஆயிர|ரூபா|பணம்|காசு)/i;
  if(AMT.test(String(x.product).trim())||AMT.test(String(x.product_ta||'').trim())){const sw0=soldWords(text).filter(w=>!GENERIC.test(w)&&!AMT.test(w));
    x=sw0.length===1?{...x,product:/[஀-௿]/.test(sw0[0])?sw0[0]:cap(sw0[0]),product_ta:/[஀-௿]/.test(sw0[0])?sw0[0]:null}:{...x,product:'Items',product_ta:'பொருட்கள்'};return x}
  const toks=tokenize(text),sw=soldWords(text).filter(w=>!GENERIC.test(w));
  const said=a=>{if(!a)return false;const f=String(a).toLowerCase().split(/\s+/)[0];return f.length>1&&toks.some(t=>{const r=t.replace(SUF,''),g=singular(t).toLowerCase();return t.startsWith(f)||g.startsWith(f)||(r.length>2&&f.startsWith(r))})};
  const pn=String(x.product).toLowerCase(),pt=String(x.product_ta||'').toLowerCase();
  const mentioned=said(pn)||said(pt);
  const use=w=>({...x,product:/[஀-௿]/.test(w)?w:cap(w),product_ta:/[஀-௿]/.test(w)?w:null});
  const generic=()=>({...x,product:'Items',product_ta:'பொருட்கள்'});
  if(!mentioned){                                  // the AI invented / remembered a name the seller never said
    if(sw.length===1)return use(sw[0]);
    return generic()}
  if(sw.length===1){const w=sw[0].toLowerCase();const same=a=>a&&(a.startsWith(w)||w.startsWith(a.split(' ')[0]));
    if(!same(pn)&&!same(pt))return use(sw[0])}    // a product mentioned only in passing
  return x}

const singular=w=>{if(!w||/[஀-௿]/.test(w)||w.length<4)return w;if(/ies$/i.test(w))return w.slice(0,-3)+'y';if(/(ss|us|is)$/i.test(w))return w;if(/(sh|ch|x|s)es$/i.test(w))return w.slice(0,-2);if(/s$/i.test(w))return w.slice(0,-1);return w};
function toDraft(x,text){
  if(!x||x.type==='unknown')return null;
  x=fixTotal(x,text);x=fixLot(x,text);x=fixProduct(x,text);if(x&&x.product&&!/^(items|sales)$/i.test(x.product))x={...x,product:singular(String(x.product))};
  // safety net: a sentence with a sale word is a sale, not just price setting
  // (not in Live mode, where the AI states the type itself: "laddu bought 10, sell 20" sets prices)
  if(x.type==='product_price'&&!x.noAmb&&tokenize(text).some(t=>has(t,KW.sale)))x={...x,type:'sale',qty:x.qty??1};
  const known=findProd(x.product,x.product_ta);
  const name=known?known.name:(str(x.product,40)||'');
  const ta=known?known.ta:(str(x.product_ta,40)||name);
  if(x.type==='expense'){const amt=num(x.expense_amount)??(num(x.qty)&&num(x.cost_each)?x.qty*x.cost_each:null);if(amt==null)return null;
    return {type:'expense',label:str(x.expense_label,40)||(name?name+' stock':'Expense'),amount:amt,text}}
  if(!name)return null;
  const qty=num(x.qty,0,1e5)||1;
  const price=num(x.price_each)??(num(x.total)!=null?x.total/qty:null)??(known?known.price:null);
  const priceFromMemory=num(x.price_each)==null&&num(x.total)==null&&!!(known&&known.price);
  if(x.type==='remove_product')return {type:'remove_product',name,ta,missing:!known,text};
  if(x.type==='product_price')return {type:'product_price',name,ta,cost:num(x.cost_each)??(known?known.cost:0),price:price??0,mrp:num(x.mrp)??(known?known.mrp:0),cat:str(x.category,30)||(known?known.cat:''),comm:known?known.comm:0,isNew:!known,text};
  if(price==null)return {type:'need_price',name,ta,qty,text};
  const cost=num(x.cost_each)??(known?known.cost:0);
  const comm=known?known.comm:0;
  if(x.type==='return'){const lost=qty*(price-cost-price*comm/100),charge=num(x.return_charge)??num(x.courier)??0;
    return {type:'return',name,ta,qty,price,charge,net:-(lost+charge),text}}
  const rev=qty*price,cogs=qty*cost,commission=rev*comm/100,courier=num(x.courier)||0,packing=num(x.packing)||0;
  // Discount: a price said today that is lower than the usual price in the price list (and how far below MRP)
  const usual=known&&known.price?known.price:null,mrp=known&&known.mrp?known.mrp:0,said=num(x.price_each)!=null||num(x.total)!=null;
  const discount=x.type==='sale'&&said&&usual&&price<usual?(usual-price)*qty:0,belowMrp=x.type==='sale'&&mrp&&price<mrp?(mrp-price)*qty:0;
  const eachWord=tokenize(text).some(t=>has(t,KW.each)),tog=TOGETHER.test(text);
  const amb=!x.noAmb&&x.type==='sale'&&qty>1&&!eachWord&&!tog?(num(x.price_each)!=null&&num(x.total)==null?'each':num(x.total)!=null&&num(x.price_each)==null?'total':null):null;
  return {type:'sale',amb,said:amb==='each'?price:amb==='total'?rev:null,src:x,name,ta,qty,price,cost,comm,rev,cogs,commission,courier,packing,net:rev-cogs-commission-courier-packing,
    costChanged:num(x.cost_each)!=null&&(!known||known.cost!==x.cost_each),costKnown:num(x.cost_each)!=null||!!(known&&known.cost),costFromMemory:num(x.cost_each)==null&&!!(known&&known.cost),priceFromMemory,usual,mrp,discount,belowMrp,isNew:!known,text};
}

let current=null,lastAudio=null;
const enRs=n=>`${Math.round(Math.abs(n)).toLocaleString('en-IN')} rupees`;
const sing=n=>String(n).replace(/([a-z]{2,})s$/i,'$1');
const plural=w=>{if(!w||/[஀-௿]/.test(w)||/s$/i.test(w))return w;if(/[^aeiou]y$/i.test(w))return w.slice(0,-1)+'ies';if(/(sh|ch|x)$/i.test(w))return w+'es';return w+'s'};
function replyTextEn(d){const q=d.qty||1,nm=q===1?sing(d.name||'item'):plural(d.name||'items'),one=sing(d.name||'item');
  if(d.type==='sale'&&!d.costKnown)return `${q} ${nm}. Total ${enRs(d.rev)}. How much did one ${one} cost you?`;
  if(d.type==='sale')return `${d.net<0?'Careful. ':''}${q} ${nm}. Total ${enRs(d.rev)}. ${d.net<0?'Loss':'Profit'} ${enRs(d.net)}.${d.discount?` That's ${enRs(d.discount)} below your usual price.`:''} Correct?`;
  if(d.type==='return')return `${q} ${nm} returned. Loss ${enRs(d.net)}. Correct?`;
  if(d.type==='expense')return `Expense ${enRs(d.amount)}. Correct?`;
  if(d.type==='product_price')return `${nm}. Cost ${enRs(d.cost)}.${d.mrp?` MRP ${enRs(d.mrp)}.`:''} Selling price ${enRs(d.price)}. Correct?`;
  if(d.type==='remove_product')return d.missing?`${one} is not in your price list.`:`Remove ${one} from your price list? Correct?`;
  if(d.type==='need_price')return `${q} ${nm}. How much for each one?`;
  return ''}
function replyText(d){
  if(d&&d.lang==='en')return replyTextEn(d);
  if(d.type==='sale'&&!d.costKnown)return `${taQty(d.qty)} ${d.ta}. மொத்தம் ${taRs(d.rev)}. ஒரு ${d.ta} வாங்கின விலை எவ்வளவு?`;
  if(d.type==='sale')return `${d.net<0?'கவனம். ':''}${taQty(d.qty)} ${d.ta}. மொத்தம் ${taRs(d.rev)}. ${d.net<0?'நஷ்டம்':'லாபம்'} ${taRs(d.net)}.${d.discount?` வழக்கமான விலையை விட ${taRs(d.discount)} குறைவு.`:''} சரியா?`;
  if(d.type==='return')return `${taQty(d.qty)} ${d.ta} ரிட்டர்ன். நஷ்டம் ${taRs(d.net)}. சரியா?`;
  if(d.type==='expense')return `செலவு ${taRs(d.amount)}. சரியா?`;
  if(d.type==='product_price')return `${d.ta}. வாங்கின விலை ${taRs(d.cost)}.${d.mrp?` MRP ${taRs(d.mrp)}.`:''} விக்கிற விலை ${taRs(d.price)}. சரியா?`;
  if(d.type==='remove_product')return d.missing?`${d.ta} உங்க விலைப் பட்டியல்ல இல்ல.`:`${d.ta}-ஐ விலைப் பட்டியல்ல இருந்து நீக்கவா? சரியா?`;
  if(d.type==='need_price')return `${taQty(d.qty)} ${d.ta}. ஒன்னுக்கு எவ்வளவு ரூபா?`;
  return '';
}

/* ---------- natural spoken replies: the AI picks the words, the app gives every number ---------- */
let lastQ='',replySeq=0,lastReply=null;
const num2=s=>+String(s).replace(/,/g,'');
function sayable(t,lang){if(lang==='en')return t;
  return t.replace(/₹\s?(\d[\d,]*)/g,(_,n)=>taRs(num2(n))).replace(/(\d[\d,]*)\s*(ரூபா(?:ய்)?|rupees?|rs\.?)/gi,(_,n)=>taRs(num2(n))).replace(/\d[\d,]*/g,n=>taNum(num2(n)))}
const R=n=>Math.round(n||0);
const summFacts=m=>({period:m.per,saved_entries:m.count,total_net:R(m.total),sales:m.sales,pieces:m.pieces,expenses:R(m.expense),
  products:m.prods.slice(0,8).map(g=>({name:g.name,ta:g.ta,net:R(g.net),pieces:g.q}))});
function entryFacts(d){const f={type:d.type,product:d.name||d.label||null,product_ta:d.ta||null,qty:d.qty||null};
  if(d.type==='sale'){Object.assign(f,{price_each:d.price,revenue:R(d.rev),cost_known:!!d.costKnown});
    if(d.costKnown)Object.assign(f,{cost_each:d.cost,cost_total:R(d.cogs),net:R(d.net)});
    if(d.commission)f.commission=R(d.commission);if(d.courier)f.courier=d.courier;if(d.packing)f.packing=d.packing;
    if(d.costKnown&&d.net<0)f.loss_reason=lossWhy(d)[1];
    if(d.priceFromMemory)f.price_from_price_list=true;if(d.usual)f.usual_price=d.usual;if(d.discount)f.discount_vs_usual=R(d.discount);if(d.mrp)f.mrp_each=d.mrp;if(d.belowMrp)f.below_mrp_total=R(d.belowMrp)}
  else if(d.type==='return')Object.assign(f,{return_courier:d.charge,net:R(d.net)});
  else if(d.type==='expense')Object.assign(f,{expense:R(d.amount)});
  else if(d.type==='product_price')Object.assign(f,{cost_each:d.cost,price_each:d.price,margin_each:R(d.price-d.cost),mrp_each:d.mrp||null,category:d.cat||null});
  else if(d.type==='remove_product')Object.assign(f,{in_price_list:!d.missing});
  return f}
// The reply is SPOKEN in the seller's language; the screen shows it in the language chosen at the top
// (and the spoken words underneath, smaller, when the two differ).
function setReply(say,lang,show){const el=$('#result .reply .rt'),el2=$('#result .reply .rt2');if(!el)return;
  const scr=globalThis.KLANG||'ta';el.classList.remove('wait');
  if(show&&lang!==scr){el.textContent=show;if(el2)el2.textContent=say}else{el.textContent=say;if(el2)el2.textContent=''}}
async function talk(kind,facts,lang,fallback,fallbackShow){
  const my=++replySeq;const el=$('#result .reply .rt');lastReply=null;const tR=performance.now();const screen=globalThis.KLANG||'ta';
  if(fallback)setReply(fallback,lang,fallbackShow);
  if(!voiceOff){if(el)el.classList.add('wait');
    try{const r=await Promise.race([post('/api/reply',{kind,question:lastQ,lang,screen,facts,voice:true}),new Promise((_,j)=>setTimeout(()=>j(new Error('slow')),20000))]);
      if(my!==replySeq)return;
      if(r&&r.text){dbg.reply_by=r.by;delete dbg.reply_error;setReply(r.text,lang,r.show);lastReply={t:sayable(r.text,lang),lang};
        if(r.audio){dbg.tts_by=r.tts_by+' (with reply)';dbg.reply_ms=Math.round(performance.now()-tR);showDbg();stopVoice();lastAudio=`data:${r.mime||'audio/wav'};base64,${r.audio}`;play()}else{showDbg();speak(lastReply.t,lang)}return}}
    catch(e){if(my!==replySeq)return;dbg.reply_error=e.message;showDbg()}
    if(el)el.classList.remove('wait')}
  if(!fallback){const sorry=l=>l==='en'?'Sorry, I could not answer that. Try asking about today, this week or this month.':'மன்னிக்கணும், அதுக்கு பதில் சொல்ல முடியல. இன்னைக்கு, இந்த வாரம், இந்த மாசம் லாபம் பத்தி கேளுங்க.';
    fallback=sorry(lang);setReply(fallback,lang,sorry(screen))}
  lastReply={t:fallback,lang};speak(fallback,lang)}
function showAsk(text,cut){const lang=detectLang(text);current=null;$('#fixBox').hidden=true;
  $('#result').innerHTML=`<article class="card"><span class="tag">கணக்கு · ANSWER</span>
    <div class="box reply">${IC.spk}<div><span class="rt">…</span><small class="rt2"></small></div></div>${cut?`<div class="note"><span data-l="ta">பாதியில் நின்றதா? மைக்கைத் தட்டி மீதியைச் சொல்லுங்கள், முதலில் சொன்னதோடு சேர்த்துக் கொள்கிறேன்.</span><span data-l="en">Cut off? Tap the mic and say the rest. I'll join it to what you said.</span></div>`:''}
    <div class="acts"><div class="two"><button class="btn tur" id="againBtn">${IC.replay}மீண்டும் கேள் · Hear again</button><button class="btn" id="closeBtn">${IC.close}மூடு · Close</button></div></div></article>`;
  requestAnimationFrame(()=>{const c=$('#result .card');if(c)c.scrollIntoView({behavior:'smooth',block:'start'})});
  talk('ask',{today:summFacts(summarize('today')),week:summFacts(summarize('week')),month:summFacts(summarize('month')),
    known_products:S.products.slice(0,10).map(p=>({name:p.name,cost_each:p.cost||null,price_each:p.price||null}))},lang,null)}
function lossWhy(d){
  // A plain reason for a loss, so the seller knows what to change.
  const margin=d.rev-(d.cogs||0)-(d.commission||0);const extra=(d.courier||0)+(d.packing||0);
  if(d.costKnown&&d.price<d.cost)return['விக்கிற விலை வாங்கின விலையை விட குறைவு.','Your selling price is lower than your buying cost.'];
  if(extra>0&&margin>=0&&extra>margin)return[`${(d.courier||0)>=(d.packing||0)?'கொரியர்':'பேக்கிங்'} செலவு லாபத்தை விட அதிகம்.`,`${(d.courier||0)>=(d.packing||0)?'Courier':'Packing'} costs more than your profit on this item.`];
  return['இந்த விற்பனையில் நஷ்டம்.','This sale lost money. Check your price.']}
const row=(ta,en,val,cls='')=>`<div class="row"><span>${ta} · ${en}</span><b class="num ${cls}">${val}</b></div>`;
const totalBox=(net,ta,en)=>`<div class="total ${net<0?'neg':'pos'}"><div><span>${ta}</span><small>${en}</small></div><b class="num">${esc(rsSigned(net))}</b></div>`;
function showResult(d,o={}){globalThis.kPending=null;document.querySelectorAll('[data-sum]').forEach(x=>{x.classList.remove('on');x.setAttribute('aria-pressed','false')});
  current=d;let body='',tag='';
  if(d.type==='sale'){tag='விற்பனை · SALE';
    body=`<div class="chead"><div><h2>${esc(d.name)}</h2><p class="num">${d.qty} × ${rs(d.price)}</p></div><span class="big num">${rs(d.rev)}</span></div>
    ${d.amb?`<div class="segs two" role="group" aria-label="Each or total"><button class="seg${d.amb==='each'?' on':''}" id="asEach" aria-pressed="${d.amb==='each'}">${rs(d.said)} ஒன்னுக்கு<small>each</small></button><button class="seg${d.amb==='total'?' on':''}" id="asTotal" aria-pressed="${d.amb==='total'}">${rs(d.said)} மொத்தம்<small>for all ${d.qty}</small></button></div>`:''}
    <div class="rows">${d.costKnown?row('வாங்கின விலை','Cost',`−${rs(d.cogs)}`):row('வாங்கின விலை','Cost','?','q')}
    ${d.commission?row('கமிஷன்',`Commission ${d.comm}%`,`−${rs(d.commission)}`):''}${d.courier?row('கொரியர்','Courier',`−${rs(d.courier)}`):''}${d.packing?row('பேக்கிங்','Packing',`−${rs(d.packing)}`):''}</div>
    ${d.costKnown?totalBox(d.net,d.net<0?'நஷ்டம்':'லாபம்',d.net<0?'Loss':'Profit'):''}
    ${d.costKnown&&d.net<0?(w=>`<div class="warn" role="note">${IC.warn}<div><b data-l="ta">${esc(w[0])}</b><b data-l="en">${esc(w[1])}</b></div></div>`)(lossWhy(d)):''}
    ${!d.costKnown?`<div class="ask">${IC.ask}<div><b data-l="ta">ஒரு ${esc(d.ta)} வாங்கின விலை எவ்வளவு?</b><b data-l="en">How much did one ${esc(d.name)} cost you?</b><span data-l="ta">மைக்கைத் தட்டி விலையை மட்டும் சொல்லுங்கள், அல்லது கீழே டைப் செய்யுங்கள்.</span><span data-l="en">Tap the mic and say just the number, or type it below.</span>${voiceOff?`<div class="sample"><small>உதாரண பதில் · Sample answer</small><button class="chip" data-try="50">₹50</button></div>`:''}</div></div>`:''}
    ${d.costChanged?`<div class="note"><span data-l="ta">ஒரு ${esc(d.ta||d.name)} வாங்கின விலை ${rs(d.cost)} என சேமிக்கப்படும்</span><span data-l="en">${esc(d.name)} cost will be saved as ${rs(d.cost)}</span></div>`:''}${d.discount?`<div class="warn" role="note">${IC.warn}<div><b data-l="ta">தள்ளுபடி ${esc(rs(d.discount))}</b><b data-l="en">Discount ${esc(rs(d.discount))}</b><span data-l="ta">வழக்கமான விலை ${esc(rs(d.usual))}${d.mrp?`, MRP ${esc(rs(d.mrp))}`:''}</span><span data-l="en">Usual price ${esc(rs(d.usual))}${d.mrp?`, MRP ${esc(rs(d.mrp))}`:''}</span></div></div>`:''}${d.priceFromMemory||d.costFromMemory?`<div class="note"><span data-l="ta">${[d.priceFromMemory?`விலை ${rs(d.price)}`:'',d.costFromMemory?`வாங்கின விலை ${rs(d.cost)}`:''].filter(Boolean).join(', ')}: முன்பு சேமித்தது</span><span data-l="en">${[d.priceFromMemory?`price ${rs(d.price)}`:'',d.costFromMemory?`cost ${rs(d.cost)}`:''].filter(Boolean).join(' and ')} = your saved ${esc(d.name)} prices</span></div>`:''}`}
  else if(d.type==='return'){tag='ரிட்டர்ன் · RETURN';
    body=`<div class="chead"><div><h2>${esc(d.name)}</h2><p class="num">${d.qty} returned</p></div></div><div class="rows">${row('ரிட்டர்ன் கொரியர்','Return courier',`−${rs(d.charge)}`)}</div>${totalBox(d.net,'நஷ்டம்','Loss')}`}
  else if(d.type==='expense'){tag='செலவு · EXPENSE';
    body=`<div class="chead"><div><h2>${esc(d.label)}</h2></div></div>${totalBox(-d.amount,'செலவு','Expense')}`}
  else if(d.type==='product_price'){tag='பொருள் விலை · PRICES';
    body=`<div class="chead"><div><h2>${esc(d.name)}</h2>${d.cat?`<p>${esc(d.cat)}</p>`:''}</div></div><div class="rows">${row('வாங்கின விலை','Cost price',rs(d.cost))}${d.mrp?row('MRP','MRP',rs(d.mrp)):''}${row('விக்கிற விலை','Selling price',rs(d.price))}</div>${totalBox(d.price-d.cost,'ஒன்னுக்கு லாபம்','Margin per piece')}`}
  else if(d.type==='remove_product'){tag='பட்டியலில் இருந்து நீக்கு · REMOVE';
    body=`<div class="chead"><div><h2>${esc(d.name)}</h2></div></div><div class="note">${d.missing?'<span data-l="ta">இந்தப் பொருள் உங்கள் விலைப் பட்டியலில் இல்லை.</span><span data-l="en">This item is not in your price list.</span>':'<span data-l="ta">விலைப் பட்டியலில் இருந்து நீக்கப்படும். பழைய விற்பனைகள் மாறாது.</span><span data-l="en">It will be removed from your price list. Past sales stay as they are.</span>'}</div>`}
  else if(d.type==='need_price'){tag='விலை தேவை · PRICE NEEDED';
    body=`<div class="chead"><div><h2>${esc(d.name)}</h2><p class="num">${d.qty} pieces</p></div></div><div class="ask">${IC.ask}<div><b data-l="ta">ஒன்னுக்கு எவ்வளவு ரூபா?</b><b data-l="en">How much for each ${esc(d.name)}?</b><span data-l="ta">மைக்கைத் தட்டி விலையைச் சொல்லுங்கள், அல்லது கீழே டைப் செய்யுங்கள்.</span><span data-l="en">Tap the mic and say the price, or type it below.</span></div></div>`}
  const reply=replyText(d);const canSave=saveOk(d);
  $('#result').innerHTML=`<article class="card"><span class="tag">${tag}</span>${body}
    <div class="box reply">${IC.spk}<div><span class="rt">${esc(reply)}</span><small class="rt2"></small></div></div>
    <div class="acts">${canSave?'<button class="btn pri" id="okBtn">'+IC.check+'சரி · Save</button>':''}<div class="two"><button class="btn" id="fixBtn">${IC.edit}திருத்து · Fix</button><button class="btn tur" id="againBtn">${IC.replay}மீண்டும் கேள் · Hear again</button></div></div></article>`;
  requestAnimationFrame(()=>{const c=$('#result .card');if(c)c.scrollIntoView({behavior:'smooth',block:'start'})});
  {// Speed: a sale gets Kanakku's own ready sentence straight away (no wait for AI wording).
    // Natural AI replies are kept for questions, where the wording matters more.
    const lg=d.lang||'ta';++replySeq;setReply(reply,lg,replyText({...d,lang:globalThis.KLANG||'ta'}));lastReply={t:reply,lang:lg};dbg.reply_by=o.quiet?'live mode':'fixed sentence (fast)';showDbg();if(!o.quiet)speak(reply,lg)}
}
const VOICE_CACHE=new Map();
async function speak(text,lang='ta'){
  if(!text)return;stopVoice();const mySpeak=++speakSeq;
  if(VOICE_CACHE.has(text)){lastAudio=VOICE_CACHE.get(text);dbg.tts_by='cache';showDbg();await play();return}lastAudio=null;const t0=performance.now();
  try{const d=await post('/api/tts',{text,lang:lang==='en'?'en':'ta'});dbg.tts_ms=Math.round(performance.now()-t0);if(d.by)dbg.tts_by=d.by;showDbg();if(mySpeak!==speakSeq)return;lastAudio=`data:${d.mime||'audio/mpeg'};base64,${d.audio}`;if(text.length<60&&VOICE_CACHE.size<20)VOICE_CACHE.set(text,lastAudio);await play()}
  catch(e){dbg.tts_error=e.message;showDbg();
    try{const v=speechSynthesis.getVoices().find(v=>(lang==='en'?/^en/i:/^ta/i).test(v.lang));if(v){const u=new SpeechSynthesisUtterance(text);u.voice=v;u.lang=v.lang;u.onend=listenAgain;speechSynthesis.speak(u)}else listenAgain()}catch(e2){}}
}
const RATE=1.1;   // voice speed: 1 = normal, 1.1 = a little quicker (user choice; pitch kept)
let curAudio=null,speakSeq=0;
function stopVoice(){try{if(curAudio){curAudio.onended=null;curAudio.pause()}}catch(e){}curAudio=null;try{speechSynthesis.cancel()}catch(e){}}
async function play(){if(!lastAudio)return;try{stopVoice();const a=new Audio(lastAudio);curAudio=a;a.playbackRate=RATE;a.preservesPitch=true;a.onended=listenAgain;await a.play()}catch(e){status('மீண்டும் கேள் பொத்தானைத் தட்டுங்கள் · Tap Hear again to play the voice.')}}
function showFix(text){$('#fixBox').hidden=false;$('#fixText').value=text||'';$('#fixText').focus()}
function commit(o={}){
  const d=current;if(!d)return;
  if(d.type==='product_price'||(d.type==='sale'&&(d.costChanged||d.isNew))){let p=findProd(d.name);
    if(!p){p={name:d.name,ta:d.ta,aliases:[d.ta].filter(Boolean),cost:0,price:0,comm:0};S.products.push(p)}
    if(d.type==='product_price'){p.cost=d.cost;p.price=d.price;p.mrp=d.mrp||0;if(d.cat)p.cat=d.cat}else{if(d.costChanged)p.cost=d.cost;if(!p.price)p.price=d.price}}
  if(d.type==='remove_product'){if(d.missing)return;const p=findProd(d.name,d.ta);if(p)S.products=S.products.filter(z=>z!==p)}
  if(d.type!=='product_price'&&d.type!=='remove_product')S.entries.push({ts:Date.now(),net:d.type==='expense'?-d.amount:d.net,text:str(d.text,120),
    k:d.type,p:str(d.type==='expense'?d.label:d.name,40),ta:str(d.ta||'',40),q:d.qty||0,r:d.type==='sale'?d.rev:0,d:d.type==='sale'?R(d.discount||0):0});
  save();renderToday();$('#saidBox').hidden=true;status('');current=null;lastSavedAt=Date.now();
  const t0=new Date();t0.setHours(0,0,0,0);const today=S.entries.filter(e=>e.ts>=t0.getTime()).reduce((a,e)=>a+e.net,0);
  const what=d.type==='sale'?`${esc(d.name)} (${d.qty} × ${rs(d.price)})`:d.type==='expense'?esc(d.label):esc(d.name||'');
  const amt=d.type==='product_price'||d.type==='remove_product'?null:d.type==='expense'?-d.amount:d.net;
  $('#result').innerHTML=`<article class="card saved"><div class="tick">${IC.tick}</div><h2>சேமிக்கப்பட்டது · Saved</h2>
    <div class="box" style="width:100%;text-align:left"><b>${what}</b>${amt===null?(d.type==='remove_product'?'<div class="note">விலைப் பட்டியலில் இருந்து நீக்கப்பட்டது · Removed from price list</div>':'<div class="note">விலைப் பட்டியலில் சேமிக்கப்பட்டது · Saved in price list</div>'):`<div class="row"><span>${amt<0?'நஷ்டம் · Loss':'லாபம் · Profit'}</span><b class="num ${amt<0?'neg':'pos'}">${esc(rsSigned(amt))}</b></div>`}
    <div class="row"><span>${today<0?'இன்னைக்கு நஷ்டம் · Today\'s loss':'இன்னைக்கு லாபம் · Today\'s profit'}</span><b class="num ${today<0?'neg':'pos'}">${esc(rsSigned(today))}</b></div></div>
    <div class="two"><button class="btn" id="undoBtn">${IC.undo}தப்பு · Undo</button><button class="btn pri" id="nextBtn">${IC.mic}அடுத்தது · Next</button></div>
    <p class="note" style="margin:0">தப்பா இருந்தா “தப்பு” சொல்லுங்க · Wrong? Just say “wrong”.</p></article>`;
  requestAnimationFrame(()=>{const c=$('#result .card');if(c)c.scrollIntoView({behavior:'smooth',block:'center'})});
  if(!voiceOff&&!o.quiet){const en=d.lang==='en';lastReply=null;speak(en?'Saved. Tell me the next one.':'சேவ் பண்ணிட்டேன். அடுத்தது சொல்லுங்க.',en?'en':'ta')}
}

/* ---------- start fresh: delete every sale and every remembered product ---------- */
let resetTimer=null;
function startFresh(b){
  if(!b.classList.contains('arm')){b.classList.add('arm');b.innerHTML=IC.warn+'உறுதியா? மறுபடி தட்டுங்க · Sure? Tap again to delete everything';
    clearTimeout(resetTimer);resetTimer=setTimeout(()=>{b.classList.remove('arm');b.innerHTML=IC.trash+'புதுசா தொடங்கு · Start fresh'},5000);return}
  clearTimeout(resetTimer);
  try{localStorage.removeItem(KEY)}catch(e){}
  S={products:[],entries:[]};current=null;lastAudio=null;sumFocus=null;
  $('#result').innerHTML='';$('#saidBox').hidden=true;$('#fixBox').hidden=true;$('#typeIn').value='';
  for(const k of Object.keys(dbg))delete dbg[k];$('#debug').textContent='No test yet.';
  renderToday();b.classList.remove('arm');b.innerHTML=IC.trash+'புதுசா தொடங்கு · Start fresh';
  status('எல்லாம் அழிக்கப்பட்டது. புதுசா தொடங்கலாம் · Everything cleared. Start fresh.',false,'ok');window.scrollTo({top:0,behavior:'smooth'})}

/* ---------- events ---------- */
// Tap: starts; tap again to finish (it also stops by itself after a long silence).
// Press and hold: talk as long as you hold, it sends when you let go (like a WhatsApp voice note). Never cuts you off.
{let downAt=0,holdT=null,wasRec=false;const mic=$('#mic');
  const blocked=()=>{if(busy||globalThis.kLiveOn)return true;if(voiceOff){status('குரல் இயங்கவில்லை. API key அமைக்கப்படவில்லை. · Voice is off. API key not set.',true,'key');$('#typeIn').focus();return true}return false};
  // Main flow: a tap starts (or ends) the live conversation. Tap-to-record is the backup when live can't connect.
  const liveFirst=()=>!!globalThis.kLive&&!voiceOff&&!busy&&!globalThis.kUseRecord&&!(rec&&rec.state==='recording');
  mic.addEventListener('pointerdown',e=>{if(liveFirst()||globalThis.kLiveOn){e.preventDefault();if(globalThis.kLive)globalThis.kLive.toggle();return}
    if(blocked())return;e.preventDefault();downAt=Date.now();wasRec=!!(rec&&rec.state==='recording');
    if(wasRec){stopRec();return}
    holdMode=false;startRec();holdT=setTimeout(()=>{holdMode=true;setRecHint()},450)});
  const up=()=>{clearTimeout(holdT);if(holdMode&&rec&&rec.state==='recording'){holdMode=false;stopRec()}};
  mic.addEventListener('pointerup',up);mic.addEventListener('pointercancel',up);mic.addEventListener('pointerleave',e=>{if(e.buttons)up()});
  mic.addEventListener('contextmenu',e=>e.preventDefault());
  mic.addEventListener('click',e=>{if(e.detail!==0)return;if(liveFirst()||globalThis.kLiveOn){if(globalThis.kLive)globalThis.kLive.toggle();return}if(blocked())return;if(rec&&rec.state==='recording')stopRec();else{holdMode=false;startRec()}})}   // keyboard
$('#typeForm').addEventListener('submit',e=>{e.preventDefault();const v=$('#typeIn').value;if(v.trim()){$('#typeIn').value='';handleText(v)}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='okBtn')commit();
  else if(b.id==='fixBtn')showFix($('#said').textContent);
  else if(b.id==='againBtn')lastAudio?play():lastReply?speak(lastReply.t,lastReply.lang):speak(current?replyText(current):'',current?current.lang:sumLang);
  else if(b.id==='fixGo'){const v=$('#fixText').value;if(v.trim())handleText(v)}
  else if(b.id==='fixCancel')$('#fixBox').hidden=true;
  else if((b.id==='asEach'||b.id==='asTotal')&&current&&current.amb){const c=current,want=b.id==='asEach'?'each':'total';
    if(want!==c.amb){const y={...c.src,price_each:want==='each'?c.said:null,total:want==='total'?c.said:null,cost_each:c.costKnown?c.cost:c.src.cost_each};
      const d=toDraft(y,c.text);if(d){d.amb=want;d.said=c.said;d.lang=c.lang;showResult(d)}}}
  else if(b.dataset.try){window.scrollTo({top:0,behavior:'smooth'});handleText(b.dataset.try)}
  else if(b.id==='resetBtn'){handsFree=false;startFresh(b)}
  else if(b.dataset.per){lastQ='';showSummary(b.dataset.per,sumFocus,sumLang)}
  else if(b.dataset.lang)globalThis.setKLang(b.dataset.lang);
  else if(b.dataset.sum){/* Home's Today / Week / Month only switch the profit card (nav.js); no popup, no voice */}
  else if(b.id==='undoBtn')undoLast(globalThis.KLANG||'ta');
  else if(b.id==='closeBtn'){handsFree=false;stopVoice();document.querySelectorAll('[data-sum]').forEach(x=>{x.classList.remove('on');x.setAttribute('aria-pressed','false')});$('#result').innerHTML='';$('#saidBox').hidden=true;window.scrollTo({top:0,behavior:'smooth'})}
  else if(b.id==='today'){$('#saidBox').hidden=true;lastQ='';showSummary('today',null,globalThis.KLANG||'ta')}
  else if(b.id==='nextBtn'){$('#result').innerHTML='';window.scrollTo({top:0,behavior:'smooth'});if(!globalThis.kLiveOn&&globalThis.kUseRecord)startRec()}});

/* ---------- is voice switched on? (no key = typing still works) ---------- */
/* ---------- login (only when the server has accounts set in APP_USERS) ---------- */
function showLogin(){$('#app').classList.add('locked');$('#login').hidden=false;$('#who').hidden=true;setTimeout(()=>{const u=$('#lgUser');if(u)u.focus()},50)}
function showUser(name){$('#app').classList.remove('locked');$('#login').hidden=true;if(name){$('#whoName').textContent=name;$('#who').hidden=false}}
globalThis.kShowLogin=showLogin;
$('#lgShow').addEventListener('click',()=>{const p=$('#lgPass'),b=$('#lgShow'),on=p.type==='password';p.type=on?'text':'password';b.setAttribute('aria-pressed',on?'true':'false');b.setAttribute('aria-label',on?'Hide password':'Show password');p.focus();});
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();const err=$('#lgErr'),go=$('#lgGo');err.textContent='';go.disabled=true;
  try{const d=await post('/api/login',{username:$('#lgUser').value.trim(),password:$('#lgPass').value});$('#lgPass').value='';$('#lgPass').type='password';$('#lgShow').setAttribute('aria-pressed','false');showUser(d&&d.user)}
  catch(x){err.textContent=x.status===401?($('#loginForm')&&$('#loginForm').dataset.mode==='phone'?(globalThis.KLANG==='en'?'Wrong mobile number or PIN.':'மொபைல் எண் அல்லது PIN தவறு.'):(globalThis.KLANG==='en'?'Wrong username or password.':'பயனர் பெயர் அல்லது கடவுச்சொல் தவறு.')):x.status===429?(globalThis.KLANG==='en'?'Too many tries. Please wait 15 minutes.':'அதிக முயற்சி. 15 நிமிடம் கழித்து முயலுங்கள்.'):x.message}
  finally{go.disabled=false}});
$('#logoutBtn').addEventListener('click',async()=>{try{await post('/api/logout',{})}catch(e){}showLogin()});

setTimeout(()=>$('#app').classList.remove('booting'),4000);   // never stay hidden if the check is slow
(async()=>{try{const r=await fetch('/api/status',{credentials:'same-origin'});const d=await r.json();
  if(d&&d.login){if(d.user)showUser(d.user);else showLogin()}
  if(d&&d.engine==='gemini')SEG_SEC=MAX_SEC+5;   // Gemini takes the whole recording in one piece
  if(d&&d.voice===false){voiceOff=true;$('#app').classList.add('demo');const tb=$('#tryBox');if(tb)tb.hidden=false;
    const l=$('#lab');if(l)l.innerHTML='<b data-l="ta">உதாரணத்தைத் தட்டிப் பாருங்கள்</b><b data-l="en">Tap an example to try</b><span data-l="ta">ஒரு விற்பனையையோ கேள்வியையோ தட்டுங்கள்</span><span data-l="en">Pick a sale or a question below</span>';status('குரல் இயங்கவில்லை. API key அமைக்கப்படவில்லை. · Voice is off. API key not set.',true,'key')}}catch(e){}finally{$('#app').classList.remove('booting')}})();

/* ---------- bridge for Live mode (beta, public/live.js): reuses the SAME maths, receipts and saving ---------- */
/* ---------- entries from Shop Mode and History (add, edit, delete) ---------- */
const costOf=p=>{const x=findProd(p);return x&&x.cost>0?x.cost:0};
function shapeEntry(e){const k=e.k==='expense'?'expense':'sale',q=num(e.q,0,100000)||0;
  if(k==='expense'){const amt=Math.abs(num(e.amount??-e.net,-1e7,1e7)||0);return {k,net:-amt,q:0,r:0}}
  const r=num(e.r,0,1e7)||0,c=e.cost!=null?num(e.cost,0,1e7)||0:costOf(e.p);return c>0?{k,q,r,net:R(r-c*q)}:{k,q,r,net:0,nc:1}}
function addEntries(list){const used=new Set(S.entries.map(e=>e.ts));let n=0;
  for(const e of (Array.isArray(list)?list:[]).slice(0,200)){let ts=Math.round(+e.ts)||Date.now();while(used.has(ts))ts++;used.add(ts);
    const sh=shapeEntry(e);S.entries.push({ts,text:str(e.text,120),p:str(e.p,40),ta:str(e.ta,40),d:0,...sh,...(e.s==='shop'?{s:'shop'}:{})});n++}
  S.entries.sort((a,b)=>a.ts-b.ts);save();renderToday();return n}
function updateEntry(ts,patch){const e=S.entries.find(x=>x.ts===ts);if(!e)return false;
  const p=patch||{};let name=e.p;const typed=p.p!=null?str(p.p,40):null;const renamed=typed!=null&&typed!==e.p&&typed!==e.ta;if(renamed)name=typed;
  let cost=null;if(e.k==='sale'&&!e.nc&&e.q>0)cost=(e.r-e.net)/e.q;
  const q=p.q!=null?num(p.q,0,100000)||0:e.q,each=p.price!=null?num(p.price,0,1e7)||0:(e.q?e.r/e.q:e.r);
  const sh=e.k==='expense'?shapeEntry({k:'expense',amount:p.amount!=null?p.amount:-e.net}):shapeEntry({k:'sale',p:name,q,r:R(q*each),cost:name!==e.p?null:cost});
  Object.assign(e,sh,{p:name});if(renamed)e.ta='';delete e.nc;if(sh.nc)e.nc=1;
  if(p.ts!=null&&Number.isFinite(+p.ts)){let t=Math.round(+p.ts);while(t!==ts&&S.entries.some(x=>x.ts===t))t++;e.ts=t}
  S.entries.sort((a,b)=>a.ts-b.ts);save();renderToday();return true}
function deleteEntry(ts){const n=S.entries.length;S.entries=S.entries.filter(x=>x.ts!==ts);if(S.entries.length===n)return false;save();renderToday();return true}
globalThis.kApp=Object.freeze({toDraft,showResult,commit,undoLast,showSummary,summarize,entryFacts,stopVoice,
  current:()=>current,voiceOff:()=>voiceOff,status,
  canSave:d=>!!d&&saveOk(d),dayAdvice,showAdvice,showPriceList,
  discard:()=>{current=null;$('#result').innerHTML=''},
  entries:()=>S.entries.map(e=>({...e})),products:()=>S.products.map(p=>({...p})),addEntries,updateEntry,deleteEntry,
  reloadData:()=>{S=load();renderToday()}});   // cloud sync wrote new data: read it again
}
