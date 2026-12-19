'use strict';
const $=id=>document.getElementById(id);
const BIDI='\\u200e\\u200f\\u202a-\\u202e\\u2066-\\u2069';
const T=v=>(v==null?'':String(v)).replace(new RegExp('['+BIDI+']','g'),'').replace(/\s+/g,' ').trim();
const Q=s=>s.replace(/[״“”]/g,'"').replace(/[׳’‘`´]/g,"'");
const N=v=>Q(T(v));
const SUM=/ממוצע|אחוז|%|נבחנים|סה"כ|סך הכל|סך הכול|חציון|סטיית|מקסימום|מינימום|הערות|מקרא|נושא|ניקוד|שם התלמיד|^שם$|^שם (משפחה|פרטי|מלא)/;
let KEY=new Map(),NEXT=1,CUR=null,OUT=null;
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

function grid(wb,n){return XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''})}
// words that belong to a test mapping, never to a student's name
const TERM=/משווא|זווי|זוית|פונקצי|מספרים|מכוונים|מוחלט|נגדי|צירים|ציר ה|פיתגורס|דלתון|משולש|חפיפה|מקוצר|מילולית|יחס|פרופורצי|קנה מידה|אחוזים|גיאומטרי|אלגברה|אלגברי|היקף|שטח|נפח|פרבולה|גרף|גרפים|ביטוי|סדר פעולות|שברים|חזקות|שורש|הסתברות|סטטיסטיק|ידע וזיהוי|אלגוריתמי|חשיבה|תהליכי|חיפוש פתוח|^פתוח$|בונוס|שאלה|סעיף|תיאור|מועד|מבחן|מיפוי|קבוצ|הקבצה|כיתה|שכבה|ציון|ציונים|הצלחה|תלמידים|טווח|מתחת ל|חוזק|לחיזוק|מסקנ|המלצ|סיכום|השוואה|עברו|שינוי|שיפור|בדיקה|(^| )(ה?תלמיד(\/?ה|ים|ות)?|מלא|למלא|מחוק|למחוק|שורה|שורות|שם)( |$)/;
// a student's first or family name that stands alone in a note or a title
const STAFF=new Set('אריק בוריסי ורד הנפרד שמוליק שמואל מוסקל טלי נטליה ליברמן שירלי קנר יליאנה אילנה ליבשיץ אליעזר מאיר פזית פוקץ חנה בלו'.split(' '));
const SHORT=new Set('בן בר אל על של לא כל אם עם גם או דף בת לי מה כי יש אך רק הם הן זה זו עד כן אז'.split(' '));
const WORDS=new Set('אור שיר מלא חיים טוב יום שלום כיף שחר'.split(' '));
function loneReplacer(pairs,singles,keep){
  const m=new Map();
  for(const [n,c] of pairs)for(const t of n.split(' ')){if(t.replace(/[^א-ת]/g,'').length<2||SHORT.has(t)||STAFF.has(t)||WORDS.has(t))continue;m.set(t,m.has(t)&&m.get(t)!==c?'תלמיד':c)}
  const own=new Set(singles.map(x=>x[0]));singles.forEach(([n,c])=>m.set(n,c));
  if(!m.size)return s=>s;
  const re=new RegExp('(?<![א-ת])([והלבמשכ]?)('+[...m.keys()].sort((a,b)=>b.length-a.length).map(rx).join('|')+')(?![א-ת])','g');
  return s=>s.replace(re,(x,p,t)=>(p&&N(t).length<3)||(keep.has(N(x))&&!own.has(N(x)))?x:p+(m.get(N(t))||t));
}
const SURE=new Set();const odd=n=>TERM.test(n)&&!SURE.has(n);
// words of the mapping itself (headings, topics, instructions) stay as they are
const KEEP='שאלה שאלות מלבן מלבנים משולש ריבוע מעוין ישר זווית גובה צלע יתר ניצב סעיף נקודות ניקוד ציון ממוצע כיתה תלמיד'.split(' ');
function keepWords(wb){
  const k=new Set(KEEP);
  for(const n of wb.SheetNames){const rows=grid(wb,n),at=re=>{for(let r=0;r<Math.min(rows.length,40);r++)for(let c=0;c<3;c++)if(re.test(N(rows[r]&&rows[r][c])))return r;return -1};
    const t=at(/^נושא/),m=at(/^ניקוד/);if(t<0||m<0||t===m)continue;
    for(let r=1;r<=Math.max(t,m);r++)(rows[r]||[]).forEach(v=>N(v).split(/[^א-ת']+/).forEach(w=>{if(w.length>1)k.add(w)}))}
  return k}
function detect(wb){
  const sheets=wb.SheetNames.map(n=>grid(wb,n)),at=(rows,re)=>{for(let r=0;r<Math.min(rows.length,40);r++)for(let c=0;c<3;c++)if(re.test(N(rows[r]&&rows[r][c])))return r;return -1};
  // every text that the mapping itself uses as a heading (topics, levels, descriptions)
  const heads=new Set();
  const info=sheets.map(rows=>{const tR=at(rows,/^נושא/),mR=at(rows,/^ניקוד/),map=tR>=0&&mR>=0&&tR!==mR;
    if(map)for(let r=0;r<=Math.max(tR,mR);r++)(rows[r]||[]).forEach(v=>{const t=N(v);if(t)heads.add(t)});return {rows,tR,mR,map}});
  const anyMap=info.some(x=>x.map);let best=[];
  for(const {rows,tR,mR,map} of info){
    if(anyMap&&!map)continue;
    let from=-1,cols=[];
    if(map){
      from=Math.max(tR,mR)+1;let first=-1;const w=Math.max(rows[tR].length,rows[mR].length);
      for(let c=1;c<w;c++)if(N(rows[tR][c])&&Number(rows[mR][c])>0){first=c;break}
      for(let c=0;c<first;c++)cols.push(c);
    }
    for(let r=0;r<Math.min(rows.length,40)&&!cols.length;r++){const hit=[];(rows[r]||[]).forEach((v,c)=>{if(/^שם( |$)|^(ה)?תלמיד(\/?ה|ים)?$/.test(N(v)))hit.push(c)});if(hit.length){cols=hit;from=r+1}}
    if(!cols.length)continue;
    const text=v=>{const t=N(v);return t&&isNaN(Number(t))&&/[א-תa-z]/i.test(t)&&!/^[זחט]'? ?-?\d/.test(t)&&t.length<45&&!heads.has(t)?t:''};
    // students are one block: it ends at the averages row or after a few empty rows
    const sure=[],body=[],last=Math.max(...cols)+1;let gap=0;
    for(let r=from;r<rows.length;r++){const part=(rows[r]||[]).slice(0,last);
      if(part.some(v=>SUM.test(N(v)))){if(body.length)break;continue}
      if(!part.some(v=>text(v))){if(body.length&&++gap>3)break;continue}
      gap=0;body.push(rows[r]);if(map&&T(rows[r][0])&&!isNaN(Number(T(rows[r][0]))))sure.push(rows[r])}
    const cs=cols.filter(c=>{const v=body.map(r=>text(r[c])).filter(Boolean);return v.length&&(v.length<3||new Set(v).size/v.length>.5)}).slice(0,2);
    if(!cs.length)continue;
    const names=body.map(r=>cs.map(c=>text(r[c])).filter(Boolean).join(' ')).filter(x=>x.length>1);
    sure.forEach(r=>{const n=cs.map(c=>text(r[c])).filter(Boolean).join(' ');if(n)SURE.add(n)});
    if(names.length>best.length)best=names;
  }
  return best;
}
function rx(name){return name.split(' ').map(t=>esc(t).replace(/'/g,"['׳’‘`´]").replace(/"/g,'["״“”]')).join('[\\s\\-–_,./'+BIDI+']*')}
const K=x=>N(x).replace(/[\s\-–_,./]/g,'').toLowerCase();
function variants(name){const p=name.split(' ');const v=[name];for(let i=1;i<p.length;i++)v.push(p.slice(i).concat(p.slice(0,i)).join(' '));return v}
function nameReplacer(pairs){
  const m=new Map(),all=[];
  for(const [name,code] of pairs)for(const v of variants(name))if(!m.has(K(v))){m.set(K(v),code);all.push(v)}
  all.sort((a,b)=>b.length-a.length);
  const re=new RegExp('(?<![א-תa-z])([והלבמשכ]?)('+all.map(rx).join('|')+')(?![א-תa-z])','gi');
  return s=>s.replace(re,(x,p,t)=>m.get(K(x))||(m.get(K(t))?p+m.get(K(t)):x));
}
function codeReplacer(pairs){const m=new Map(pairs.map(([n,c])=>[c,n]));return s=>s.replace(/תלמיד \d+(?!\d)/g,x=>m.get(x)||x)}

const HOLD=new Set(['si','is','text','p']);
async function rewrite(buf,rep,lone){
  const zip=await JSZip.loadAsync(buf);let hits=0;
  for(const f of Object.values(zip.files)){
    if(f.dir||!/\.xml$/.test(f.name)||/\[Content_Types\]|styles|theme/.test(f.name))continue;
    const src=await f.async('string'),doc=new DOMParser().parseFromString(src,'application/xml');
    if(doc.getElementsByTagName('parsererror').length)throw new Error('חלק מהקובץ לא נקרא');
    let ch=0;
    // a name that is split between differently formatted parts of one cell
    for(const e of doc.getElementsByTagName('*')){
      if(!HOLD.has(e.localName))continue;
      const ts=[...e.getElementsByTagName('*')].filter(x=>x.localName==='t');if(ts.length<2)continue;
      const a=ts.map(x=>x.textContent).join(''),b=rep(a);if(a!==b){ts.forEach((x,i)=>x.textContent=i?'':b);ts[0].setAttribute('xml:space','preserve');ch++}
    }
    const tw=doc.createTreeWalker(doc,NodeFilter.SHOW_TEXT),nodes=[];while(tw.nextNode())nodes.push(tw.currentNode);
    nodes.forEach(n=>{const a=n.data;let b=rep(a);if(lone&&!/workbook\.xml$/.test(f.name)&&n.parentNode.localName!=='f')b=lone(b);if(a!==b){n.data=b;ch++}});
    for(const e of doc.getElementsByTagName('*'))for(const at of [...e.attributes]){if(at.name.startsWith('xmlns'))continue;const b=rep(at.value);if(b!==at.value){at.value=b;ch++}}
    if(ch){hits+=ch;let o=new XMLSerializer().serializeToString(doc);if(!o.startsWith('<?xml'))o='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+o;zip.file(f.name,o)}
  }
  return {zip,hits};
}
// two columns (family + first): the parts sit in separate cells, so both cells are handled here
async function splitCells(buf,names){
  const wb=XLSX.read(buf,{type:'array'}),pairs=[];
  for(const n of wb.SheetNames){const ws=wb.Sheets[n],ref=ws['!ref'];if(!ref)continue;const g=XLSX.utils.decode_range(ref);
    for(let r=g.s.r;r<=g.e.r;r++)for(let c=g.s.c;c<g.e.c;c++){const a=ws[XLSX.utils.encode_cell({r,c})],b=ws[XLSX.utils.encode_cell({r,c:c+1})];if(!a||!b||a.t!=='s'||b.t!=='s')continue;
      const k=N(a.v)+' '+N(b.v),code=names.get(k)||names.get(N(b.v)+' '+N(a.v));if(code)pairs.push([n,r,c,code])}}
  return pairs;
}
async function applySplit(zip,pairs){
  if(!pairs.length)return 0;
  const rd=async p=>new DOMParser().parseFromString(await zip.file(p).async('string'),'application/xml');
  const wb=await rd('xl/workbook.xml'),rel=await rd('xl/_rels/workbook.xml.rels');
  const path=n=>{const s=[...wb.getElementsByTagName('*')].find(e=>e.localName==='sheet'&&e.getAttribute('name')===n);const id=s&&[...s.attributes].find(a=>a.localName==='id'&&a.prefix).value;const t=[...rel.getElementsByTagName('*')].find(e=>e.getAttribute('Id')===id).getAttribute('Target');return t.startsWith('/')?t.slice(1):'xl/'+t};
  const by={};pairs.forEach(p=>(by[p[0]]=by[p[0]]||[]).push(p));
  for(const n in by){const p=path(n),d=await rd(p),cells=new Map([...d.getElementsByTagName('*')].filter(e=>e.localName==='c').map(e=>[e.getAttribute('r'),e]));
    const set=(ref,v)=>{const c=cells.get(ref);if(!c)return;while(c.firstChild)c.removeChild(c.firstChild);c.removeAttribute('t');if(!v)return;c.setAttribute('t','inlineStr');const is=d.createElementNS(c.namespaceURI,'is'),t=d.createElementNS(c.namespaceURI,'t');t.textContent=v;is.appendChild(t);c.appendChild(is)};
    by[n].forEach(([,r,c,code])=>{set(XLSX.utils.encode_cell({r,c}),code);set(XLSX.utils.encode_cell({r,c:c+1}),'')});
    zip.file(p,'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+new XMLSerializer().serializeToString(d).replace(/^<\?xml[^>]*\?>\s*/,''))}
  // strings no cell uses any more would still sit in the file: blank them
  const used=new Set();
  for(const f of Object.keys(zip.files).filter(x=>/^xl\/worksheets\/[^/]+\.xml$/.test(x))){const d=await rd(f);[...d.getElementsByTagName('*')].forEach(e=>{if(e.localName==='c'&&e.getAttribute('t')==='s'){const v=[...e.children].find(x=>x.localName==='v');if(v)used.add(+v.textContent)}})}
  if(zip.file('xl/sharedStrings.xml')){const d=await rd('xl/sharedStrings.xml');[...d.getElementsByTagName('*')].filter(e=>e.localName==='si').forEach((e,i)=>{if(!used.has(i))[...e.getElementsByTagName('*')].forEach(t=>{if(t.localName==='t')t.textContent=''})});zip.file('xl/sharedStrings.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+new XMLSerializer().serializeToString(d).replace(/^<\?xml[^>]*\?>\s*/,''))}
  return pairs.length;
}
async function leftovers(blobBuf,names,keep){
  const toks=new Set();names.forEach(n=>n.split(' ').forEach(t=>{if(!STAFF.has(t)&&!SHORT.has(t)&&t.replace(/[^א-תa-z]/gi,'').length>1)toks.add(t)}));
  const found=new Set(),wb=XLSX.read(blobBuf,{type:'array'});
  const chk=(s,where)=>{N(s).split(/[^א-תa-z']+/i).forEach(w=>{if(keep.has(w))return;for(const t of toks)if(w===t||(t.length>2&&w.length===t.length+1&&/^[הולבמשכ]/.test(w)&&w.slice(1)===t))found.add(w+' ('+where+')')})};
  wb.SheetNames.forEach(n=>{chk(n,'שם גיליון');const ws=wb.Sheets[n];for(const a in ws)if(a[0]!=='!'){const c=ws[a];if(c.t==='s')chk(c.v,n+' '+a);(c.c||[]).forEach(x=>chk(x.t,'הערה בתא '+a))}});
  const zip=await JSZip.loadAsync(blobBuf);
  return {found:[...found],img:Object.keys(zip.files).some(f=>/^xl\/media\//.test(f)),
    txt:await (async()=>{for(const f of Object.values(zip.files)){if(/\.xml$/.test(f.name)&&/drawings|charts|docProps/.test(f.name)){chk(new DOMParser().parseFromString(await f.async('string'),'application/xml').documentElement.textContent.replace(/\s+/g,' '),'תרשים או תיבת טקסט')}}return [...found]})()};
}

const show=(id,m,c)=>{const e=$(id);e.hidden=!m;e.textContent=m||'';if(c)e.className='msg '+c};
// the key file is encrypted here, in the browser (AES-GCM, key from the password by PBKDF2)
const ITER=600000,MAGIC='misparim-key-1',b64=u=>{let t='';new Uint8Array(u).forEach(x=>t+=String.fromCharCode(x));return btoa(t)},un64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
async function derive(pw,salt,iter){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw.normalize('NFC')),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function lock(obj,pw){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await derive(pw,salt,ITER);
  const d=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(obj)));return JSON.stringify({type:MAGIC,iter:ITER,salt:b64(salt),iv:b64(iv),data:b64(d)})}
async function unlock(o,pw){const k=await derive(pw,un64(o.salt),Math.min(+o.iter||ITER,5e6));let d;try{d=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(o.iv)},k,un64(o.data))}catch(e){throw new Error('הסיסמה לא נכונה.')}return JSON.parse(new TextDecoder().decode(d))}
let LOCKED=null;
function setKey(k,name){
  if(!k.size)throw new Error('לא מצאתי בקובץ הזה שמות ליד קודים. האם זה קובץ מפתח?');
  KEY=k;NEXT=Math.max(...[...k.values()].map(c=>+c.match(/\d+/)[0]))+1;LOCKED=null;$('unlock').hidden=true;$('pwIn').value='';
  $('keySt').textContent='המפתח נטען: '+k.size+' תלמידים';if(CUR)draw();
}
async function loadKey(f){
  const buf=await f.arrayBuffer(),head=new TextDecoder().decode(buf.slice(0,60));
  if(head.includes(MAGIC)){LOCKED=JSON.parse(new TextDecoder().decode(buf));$('unlock').hidden=false;$('keySt').textContent='המפתח נעול. כותבים את הסיסמה ולוחצים ״פתיחה״.';$('pwIn').focus();return}
  const wb=XLSX.read(buf,{type:'array'}),k=new Map();
  for(const n of wb.SheetNames)for(const r of grid(wb,n)){const i=r.findIndex(v=>/^תלמיד \d+$/.test(N(v)));const nm=i>=0?N(r[i+1]):'';if(nm&&!/^(אין שם במפתח|קוד לא נמצא)$/.test(nm)&&!k.has(nm))k.set(nm,N(r[i]))}
  setKey(k);
}
async function openKey(){if(!LOCKED)return;const pw=$('pwIn').value;if(!pw)throw new Error('צריך לכתוב סיסמה.');setKey(new Map(await unlock(LOCKED,pw)))}
const codeFor=(map,name,st)=>{for(const v of variants(name))if(map.has(v))return map.get(v);const c='תלמיד '+st.n++;map.set(name,c);return c};
// accepts one or more xlsx files, or a zip (for example a folder downloaded from Drive)
async function gather(files){
  const out=[],skip=[];
  const add=async(name,buf)=>{
    const base=name.split('/').pop();
    if(/^(~\$|\._)/.test(base)||/__MACOSX/.test(name))return;
    if(/\.zip$/i.test(base)){const z=await JSZip.loadAsync(buf);for(const f of Object.values(z.files))if(!f.dir)await add(f.name,await f.async('arraybuffer'));return}
    if(!/\.xlsx$/i.test(base)){if(/\.xls$/i.test(base))skip.push(base+' – קובץ xls ישן, לשמור כ־xlsx');return}
    if(/^סודי - /.test(base)){skip.push(base+' – קובץ סודי');return}
    if(/GroupPupilsList|ClassPupils/i.test(base)){skip.push(base+' – רשימת תלמידים, לא מיפוי');return}
    if(/^בונוס/.test(base)){skip.push(base+' – קובץ בונוס, לא מיפוי');return}
    let names;try{names=detect(XLSX.read(buf,{type:'array'}))}catch(e){skip.push(base+' – לא נקרא');return}
    if(!names.length){skip.push(base+' – לא נמצאו שמות');return}
    if(names.every(n=>/^תלמיד \d+$/.test(n))){skip.push(base+' – כבר עם מספרים');return}
    const cnt={};names.forEach(n=>cnt[n]=(cnt[n]||0)+1);const dup=Object.keys(cnt).filter(n=>cnt[n]>1);
    if(dup.length){skip.push(base+' – שני תלמידים עם אותו שם: '+dup.join(', '));return}
    out.push({path:name,base,buf,names});
  };
  for(const f of files)if(/\.(xlsx|xls|zip)$/i.test(f.name))await add(f.webkitRelativePath||f.name,await f.arrayBuffer());
  return {out,skip};
}
function hasId(buf){const wb=XLSX.read(buf,{type:'array'});return wb.SheetNames.some(n=>grid(wb,n).some(r=>r.some(v=>/^\d{8,9}$/.test(T(v)))))}
const multi=n=>n.includes(' ');
const has=(list,n)=>multi(n)?variants(n).some(v=>list.includes(v)):list.some(x=>x.split(' ').includes(n));
// the same class: at least half of one file's names also appear in the other
const same=(a,b)=>a.names.length>3&&a.names.filter(n=>has(b.names,n)).length/a.names.length>=.5;
function items(files){
  const seen=new Set(),out=[];
  files.forEach(f=>f.names.forEach(n=>{if(multi(n)&&!variants(n).some(v=>seen.has(v))){seen.add(n);out.push({n})}}));
  // a first name alone: look for the full name in the other mappings of the same class
  files.forEach(f=>f.names.forEach(n=>{if(multi(n))return;
    const full=new Set();files.forEach(g=>{if(g!==f&&!same(f,g)&&!same(g,f))return;g.names.forEach(x=>{if(multi(x)&&x.split(' ').includes(n)&&!has(f.names.filter(multi),x)){const k=out.find(o=>!o.f&&variants(x).includes(o.n));full.add(k?k.n:x)}})});
    out.push({n,f,full:full.size===1?[...full][0]:''})}));
  return out;
}
function assign(off){
  const map=new Map(KEY),st={n:NEXT};
  CUR.items.forEach((it,i)=>{if(off.has(i))return void(it.code='');it.code=it.f&&!it.full?codeFor(map,it.n+' ('+it.f.base.replace(/\.xlsx$/i,'').slice(0,60)+')',st):codeFor(map,it.full||it.n,st)});
  return {map,st};
}
async function open(files){
  $('res').hidden=true;OUT=null;CUR=null;$('list').hidden=true;
  const {out,skip}=await gather(files);
  if(!out.length)throw new Error('לא נמצא קובץ מיפוי עם שמות.'+(skip.length?'\n'+skip.join('\n'):''));
  CUR={files:out,skip,items:items(out)};CUR.names=[...new Set(out.flatMap(f=>f.names))];draw();
}
function draw(){
  const b=$('rows');b.textContent='';assign(new Set());
  CUR.items.forEach((it,i)=>{const n=it.n,tr=document.createElement('tr');const c=document.createElement('input');c.type='checkbox';const o=odd(n);c.checked=!o;c.dataset.i=i;c.setAttribute('aria-label',n);
    const a=document.createElement('td');a.append(c);const d=document.createElement('td');d.textContent=n+(o?' (נראה כמו נושא, לא יוחלף)':it.full?' ← '+it.full:it.f?' (רק שם אחד, ב־'+it.f.base.slice(0,40)+')':'');const e=document.createElement('td');e.textContent=it.code;tr.append(a,d,e);b.append(tr)});
  const many=CUR.files.length>1;
  $('listSt').textContent=(many?'נמצאו '+CUR.files.length+' מיפויים עם '+CUR.names.length+' תלמידים':'נמצאו '+CUR.names.length+' שמות')+'. אם משהו כאן הוא לא שם של תלמיד, מבטלים את הסימון. אם תלמיד לא מסומן, מסמנים אותו.';
  show('skip',CUR.skip.length?'קבצים שלא יוחלפו:\n'+CUR.skip.join('\n'):'');
  $('list').hidden=false;
}
async function run(){
  const offI=new Set([...document.querySelectorAll('#rows input')].filter(c=>!c.checked).map(c=>+c.dataset.i));
  const {map,st}=assign(offI),on=CUR.items.filter((_,i)=>!offI.has(i)),off=new Set(CUR.items.filter((_,i)=>offI.has(i)).map(x=>x.n));
  const pairs=on.filter(x=>!x.f).map(x=>[x.n,x.code]),every=[];
  const extra=$('extra').value.split('\n').map(N).filter(x=>x.length>1);
  extra.forEach(x=>{if(multi(x))pairs.push([x,codeFor(map,x,st)]);else every.push([x,map.get(x+' (שם שהוספת)')||codeFor(map,x+' (שם שהוספת)',st)])});
  if(!on.length&&!extra.length)throw new Error('לא נבחר אף שם.');
  const names=[...on,...extra],rep=pairs.length?nameReplacer(pairs):x=>x,pm=new Map(pairs);
  const words=new Map(),done=[],w=[],used=new Set();let total=0;
  for(const f of CUR.files){
    $('go').textContent='מחליף… '+(done.length+1)+' מתוך '+CUR.files.length;await new Promise(r=>setTimeout(r));
    const keep=keepWords(XLSX.read(f.buf,{type:'array'}));
    const split=await splitCells(f.buf,pm),{zip,hits}=await rewrite(f.buf,rep,loneReplacer(pairs.filter(([n])=>has(f.names,n)||!CUR.names.includes(n)),[...every,...on.filter(x=>x.f===f).map(x=>[x.n,x.code])],keep)),n2=await applySplit(zip,split);total+=hits+n2;
    const buf=await zip.generateAsync({type:'arraybuffer',compression:'DEFLATE'});
    const left=await leftovers(buf,f.names.filter(n=>!off.has(n)&&!odd(n)),keep);
    const fn=rep(f.base.replace(/\.xlsx$/i,''));
    const dir=f.path.includes('/')?f.path.split('/').slice(0,-1).map(rep).join('/')+'/':'';
    let name=dir+'לשלוח - '+fn+' - מספרים',k=2;while(used.has(name))name=dir+'לשלוח - '+fn+' - מספרים ('+k+++')';used.add(name);
    done.push({name:name+'.xlsx',base:fn,buf});
    left.txt.forEach(t=>{const k=t.split(' (')[0];if(!words.has(k))words.set(k,fn+' · '+t.slice(k.length+2,-1))});
    if(left.txt.length&&0)w.push((CUR.files.length>1?fn+':\n':'')+left.txt.slice(0,8).join('\n'));
    if(hasId(buf))w.push(fn+': יש מספרים של 8–9 ספרות, אולי תעודות זהות. למחוק אותם לפני ששולחים.');
    if(left.img)w.push(fn+': יש תמונות. הדף לא בודק אם יש בהן שמות.');
  }
  $('go').textContent='החלפה במספרים';
  if(done.length===1)OUT={buf:done[0].buf,name:done[0].name.split('/').pop(),base:done[0].base,map};
  else{const z=new JSZip();done.forEach(d=>z.file(d.name,d.buf));OUT={buf:await z.generateAsync({type:'arraybuffer'}),name:'לשלוח - כל המיפויים עם מספרים.zip',base:'כל התלמידים',map}}
  KEY=map;NEXT=st.n;
  show('resOk',(done.length>1?'הוחלפו '+done.length+' מיפויים: ':'הוחלפו ')+names.length+' שמות ('+total+' מקומות). הציונים והנוסחאות לא השתנו.'+(w.length||words.size?'':'\nהדף לא מצא שמות שנשארו. אפשר להוריד.')+(off.size?'\nלא הוחלפו, כי לא סומנו ברשימה: '+[...off].join(', '):''));
  show('resWarn',w.join('\n\n'));
  const lb=$('leftBtns');lb.textContent='';$('left').hidden=!words.size;
  words.forEach((where,k)=>{const b=document.createElement('button');b.className='o chip';b.type='button';b.textContent=k;b.title=where;b.setAttribute('aria-pressed','false');b.onclick=()=>{const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on)};lb.append(b)});
  $('res').hidden=false;$('res').scrollIntoView({behavior:'smooth'});
}
function save(buf,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf],{type:type||'application/octet-stream'}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
async function saveKey(){
  const a=$('pw1').value,b=$('pw2').value;
  if(a.length<8)throw new Error('צריך סיסמה של 8 תווים לפחות.');
  if(a!==b)throw new Error('שתי הסיסמאות לא זהות.');
  save(await lock([...OUT.map],a),'סודי - מפתח נעול - '+OUT.base+'.locked');$('pw1').value=$('pw2').value='';
  show('keyMsg','המפתח הנעול ירד. בלי הסיסמה אי אפשר לפתוח אותו, גם לא לשחזר.','ok');
}
function who(){
  if(!KEY.size)throw new Error('קודם טוענים את קובץ המפתח, בחלק 1.');
  const b=$('whoRows');b.textContent='';[...KEY].sort((x,y)=>x[1].match(/\d+/)[0]-y[1].match(/\d+/)[0]).forEach(([n,c])=>{const tr=document.createElement('tr');[c,n].forEach(v=>{const d=document.createElement('td');d.textContent=v;tr.append(d)});b.append(tr)});
  $('whoT').hidden=!$('whoT').hidden;$('who').textContent=$('whoT').hidden?'לראות מי זה מי':'להסתיר';
}
async function back(files){
  if(!KEY.size)throw new Error('קודם טוענים את קובץ המפתח, בחלק 1.');
  const rep=codeReplacer([...KEY]),out=[],clean=n=>n.replace(/^לשלוח - /,'').replace(/ - מספרים(?=( ?\(\d+\))?\.(xlsx|docx)$)/i,'');
  const add=async(name,buf)=>{
    if(/\.zip$/i.test(name)){const z=await JSZip.loadAsync(buf);for(const f of Object.values(z.files))if(!f.dir)await add(f.name,await f.async('arraybuffer'));return}
    if(!/\.(xlsx|docx)$/i.test(name)||/__MACOSX|(^|\/)(~\$|\._)/.test(name))return;
    const {zip,hits}=await rewrite(buf,rep);if(!hits)return;
    const p=name.split('/'),b=clean(p.pop());out.push({dir:p.length?p.join('/')+'/':'',name:'סודי - עם שמות - '+b,buf:await zip.generateAsync({type:'arraybuffer',compression:'DEFLATE'})})};
  for(const f of files)await add(f.name,await f.arrayBuffer());
  if(!out.length)throw new Error('לא מצאתי בקבצים ״תלמיד 1״, ״תלמיד 2״ וכו׳.');
  if(out.length===1)save(out[0].buf,out[0].name);
  else{const z=new JSZip();out.forEach(o=>z.file(o.dir+o.name,o.buf));save(await z.generateAsync({type:'arraybuffer'}),'סודי - עם שמות - '+out.length+' קבצים.zip')}
  show('backMsg',(out.length>1?out.length+' קבצים עם השמות ירדו. הם סודיים':'הקובץ עם השמות ירד. הוא סודי')+', כמו המפתח. לא שולחים לכלי AI.','ok');
}
const guard=(id,fn)=>async e=>{show(id,'');try{await fn(e)}catch(x){show(id,x.message||'משהו השתבש בקריאת הקובץ','err')}};
const pick=fn=>async e=>{const f=e.target.files[0];e.target.value='';if(f)await fn(f)};
$('dir').onchange=$('file').onchange=guard('err',async e=>{const f=[...e.target.files];e.target.value='';if(f.length)await open(f)});
$('key').onchange=guard('err',pick(loadKey));
$('back').onchange=guard('backMsg',async e=>{const f=[...e.target.files];e.target.value='';if(f.length)await back(f)});
$('go').onclick=guard('err',run);
$('fixLeft').onclick=guard('err',async()=>{const p=[...document.querySelectorAll('#leftBtns [aria-pressed=true]')].map(b=>b.textContent);if(!p.length){show('fixMsg','קודם לוחצים על המילים שהן שמות.','err');return}show('fixMsg','');const t=$('extra');t.value=(t.value.trim()?t.value.trim()+'\n':'')+p.join('\n');await run()});
$('dl').onclick=()=>save(OUT.buf,OUT.name);
$('dlKey').onclick=guard('keyMsg',saveKey);
$('open').onclick=guard('err',openKey);
$('pwIn').onkeydown=e=>{if(e.key==='Enter')$('open').click()};
$('who').onclick=guard('backMsg',who);
$('demo').onclick=guard('err',async()=>{
  const rows=[['מיפוי – מבחן לדוגמה'],['','שאלה',1,2,3],['','נושא','משוואות','זוויות','יחס'],['','ניקוד מרבי',30,30,40],[1,'אלמוני נועם',22,30,26],[2,'דוגמה מאיה',15,21,25],[3,'ישראלי דנה',30,27,37],[4,'פלוני עומר','','','']];
  const ws=XLSX.utils.aoa_to_sheet(rows),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'מיפוי');wb.Workbook={Views:[{RTL:true}]};
  await open([new File([XLSX.write(wb,{type:'array',bookType:'xlsx'})],'מיפוי לדוגמה.xlsx')])});

/* lock any files with a password, and open them again: everything stays in the browser */
const FMAGIC='misparim-files-1';
async function lockFiles(){
  const f=LF;if(!f.length)throw new Error('קודם בוחרים קבצים או תיקייה.');
  const a=$('lp1').value;if(a.length<8)throw new Error('צריך סיסמה של 8 תווים לפחות.');if(a!==$('lp2').value)throw new Error('שתי הסיסמאות לא זהות.');
  show('lockMsg','נועל…');const z=new JSZip(),used=new Set();
  for(const x of f){let n=x.webkitRelativePath||x.name,k=2;while(used.has(n))n=(x.webkitRelativePath||x.name).replace(/(\.[^.]*)?$/,' ('+k+++')$1');used.add(n);z.file(n,await x.arrayBuffer())}
  const zip=await z.generateAsync({type:'arraybuffer',compression:'DEFLATE'}),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const enc=await crypto.subtle.encrypt({name:'AES-GCM',iv},await derive(a,salt,ITER),zip),head=new TextEncoder().encode(JSON.stringify({type:FMAGIC,iter:ITER,salt:b64(salt),iv:b64(iv)})+'\n');
  const base=f.length===1?f[0].name.replace(/\.[^.]+$/,''):f[0].webkitRelativePath?f[0].webkitRelativePath.split('/')[0]:f.length+' קבצים';
  save(new Blob([head,enc]),'נעול - '+base+'.locked');$('lp1').value=$('lp2').value='';LF=[];$('lockSt').textContent='';
  show('lockMsg','הקובץ הנעול ירד. לפני שמוחקים את המקור, מנסים לפתוח אותו כאן למטה.','ok');
}
async function openFiles(){
  if(!UF)throw new Error('קודם בוחרים קובץ נעול.');const buf=new Uint8Array(await UF.arrayBuffer()),nl=buf.slice(0,600).indexOf(10);
  let h;try{h=JSON.parse(new TextDecoder().decode(buf.slice(0,nl)))}catch(e){}
  if(!h||h.type!==FMAGIC)throw new Error('זה לא קובץ שננעל כאן. את המפתח הסודי פותחים למעלה, ב״מפתח קיים״.');
  let d;try{d=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(h.iv)},await derive($('up').value,un64(h.salt),Math.min(+h.iter||ITER,5e6)),buf.slice(nl+1))}catch(e){throw new Error('הסיסמה לא נכונה.')}
  const z=await JSZip.loadAsync(d),l=Object.values(z.files).filter(x=>!x.dir);
  if(l.length===1)save(await l[0].async('arraybuffer'),l[0].name.split('/').pop());else save(d,UF.name.replace(/^נעול - /,'').replace(/\.locked$/,'')+'.zip');
  $('up').value='';show('openMsg','נפתח: '+l.length+' קבצים ירדו.','ok');
}
let LF=[],UF=null;
$('lf').onchange=$('ld').onchange=e=>{LF=[...e.target.files].filter(x=>!/^(\.|~\$)/.test(x.name));e.target.value='';$('lockSt').textContent='נבחרו '+LF.length+' קבצים';show('lockMsg','')};
$('lockBtn').onclick=guard('lockMsg',lockFiles);
$('uf').onchange=e=>{UF=e.target.files[0]||null;e.target.value='';$('openSt').textContent=UF?'נבחר: '+UF.name:'';show('openMsg','')};
$('openBtn').onclick=guard('openMsg',openFiles);
