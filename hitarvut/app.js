{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const math=s=>esc(s).replace(/⟦([^⟧]*)⟧/g,'<span class="m" dir="ltr">$1</span>');
const pct=x=>Math.round(x*100);
const cl=p=>p<55?'lo':p<75?'md':'hi';
let M=null,BANK={tests:[]},TEST=null;
const BASE='bank/';
fetch(BASE+'index.json',{cache:'no-store'}).then(r=>r.json()).then(b=>{BANK=b;if(M){pickTest();draw()}}).catch(()=>{});

function err(m){$('err').hidden=!m;$('err').textContent=m||''}
function load(m,demo){
  M=m;M.demo=demo;
  const g=(m.title.match(/כית[הת]\s*([זחט])/)||m.title.match(/(?:^|[\s\-–|])([זחט])\s*['׳]/)||[])[1];
  if(g)$('grade').value=g+"'";
  pickTest();
  $('app').hidden=false;err('');draw();$('app').scrollIntoView({behavior:'smooth'});
}
async function readFile(f){
  err('');
  try{const wb=XLSX.read(await f.arrayBuffer(),{type:'array'});load(parseWorkbook(wb,XLSX),false)}
  catch(e){err(e.message||'לא הצלחתי לקרוא את הקובץ')}
}
$('file').onchange=e=>e.target.files[0]&&readFile(e.target.files[0]);
const dr=$('drop');
dr.ondragover=e=>{e.preventDefault();dr.classList.add('over')};
dr.ondragleave=()=>dr.classList.remove('over');
dr.ondrop=e=>{e.preventDefault();dr.classList.remove('over');const f=e.dataTransfer.files[0];f&&readFile(f)};
$('th').oninput=()=>M&&draw();

/* sample data: invented names */
$('demo').onclick=()=>{
  const items=[['זוויות',8,'ידע וזיהוי','סיווג זוויות: חדה, ישרה, קהה, שטוחה'],['מספרים מכוונים',3,'ידע וזיהוי','מספר חיובי או שלילי למצב מחיי היום־יום'],['מערכת צירים',5,'ידע וזיהוי','קריאת שיעורי נקודה מהמפה'],['מערכת צירים',5,'אלגוריתמי','ספירת משבצות בין שתי נקודות'],['מספרים מכוונים',7,'אלגוריתמי','סידור מספרים מכוונים מהקטן לגדול'],['מספרים מכוונים',6,'חשיבה תהליכית','הקרוב ביותר ל־0 בעזרת ערך מוחלט'],['מערכת צירים',12,'אלגוריתמי','קריאת שיעורי 3 נקודות ממערכת צירים'],['מספרים מכוונים',9,'ידע וזיהוי','קריאת מספרים מציר המספרים'],['זוויות',10,'אלגוריתמי','שיום זווית בשלוש אותיות'],['מספרים מכוונים',8,'חשיבה תהליכית','השוואת מספרים מכוונים וערכים מוחלטים'],['מערכת צירים',7,'חשיבה תהליכית','השלמת קודקוד חסר של מלבן'],['זוויות',4,'חשיבה תהליכית','התאמת אות יוונית לשם זווית'],['מספרים מכוונים',16,'חשיבה תהליכית','מספר נגדי וערך מוחלט']];
  const names=['אביב נוי','אדלר תמר','ביטון עומר','גולן מיה','דהן איתי','הלוי שירה','ונטורה רון','זכאי נגה','חדד יואב','טל אלה','יוסף עדי','כץ ליאם','לוי הדר','מזרחי אורי','נחום יעל','סעדה בן','עמר רוני','פרץ אגם','צור דניאל','קליין מאיה','רוזן ניר','שושן גיל'];
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const rows=[['מיפוי – מבחן 1 – מתמטיקה כיתה ז\' – קבוצת דוגמה'],['שאלה',...items.map((_,i)=>i+1)],['נושא',...items.map(x=>x[0])],['רמת חשיבה',...items.map(x=>x[2])],['תיאור',...items.map(x=>x[3])],['ניקוד מרבי',...items.map(x=>x[1])]];
  rows.forEach(r=>r.splice(1,0,''));
  names.forEach((n,i)=>{const ab=.25+rnd()*.75;rows.push([i+1,n,...items.map(x=>{const t=x[0]==='מספרים מכוונים'?ab-.15:ab;return rnd()<t?x[1]:rnd()<.4?Math.floor(x[1]/2):0})])});
  load(parseMapping(rows),true);
};

const ikey=k=>String(k.q||'').trim()+(k.part||'');
function unitMatch(sh,k){if(sh.items&&sh.items.length)return sh.items.map(x=>norm(x)).includes(norm(ikey(k)));const t=norm(k.topic);return norm(sh.topic)===t||(sh.aliases||[]).some(a=>norm(a)===t)}
function stats(){
  const th=+$('th').value||55,{cols,topics,students}=M;
  const tp=(s,f)=>{let a=0,b=0;cols.forEach((k,i)=>{if(f(k)){a+=s.scores[i];b+=k.max}});return b?a/b:0};
  // units = what a student can receive: the test's sheets from the bank, or the mapping topics when no bank test
  const units=TEST?(TEST.sheets||[]).map(sh=>({t:sh.title||sh.topic,sh,f:k=>unitMatch(sh,k)})).filter(u=>cols.some(u.f)):topics.map(t=>({t,sh:null,f:k=>k.topic===t}));
  students.forEach(s=>{s.tp={};topics.forEach(t=>s.tp[t]=pct(tp(s,k=>k.topic===t)));s.up={};units.forEach(u=>s.up[u.t]=pct(tp(s,u.f)));s.weak=units.filter(u=>s.up[u.t]<th).map(u=>u.t)});
  const avg=f=>{const v=students.map(s=>tp(s,f));return v.reduce((a,b)=>a+b,0)/v.length};
  const byT=topics.map(t=>({t,p:pct(avg(k=>k.topic===t))}));
  const byU=units.map(u=>({t:u.t,sh:u.sh,p:pct(avg(u.f)),who:students.filter(s=>s.weak.includes(u.t)).sort((a,b)=>a.up[u.t]-b.up[u.t])}));
  const byL=M.levels.map(l=>({t:l,p:pct(avg(k=>k.level===l))}));
  const itemP=cols.map((k,i)=>students.reduce((a,s)=>a+s.scores[i],0)/students.length/k.max);
  return {th,byT,byU,units,byL,itemP};
}
const bars=a=>a.map(x=>`<div class="bar ${cl(x.p)}"><span>${esc(x.t)}</span><i><s style="width:${Math.max(0,Math.min(100,x.p))}%"></s></i><em>${x.p}%</em></div>`).join('');

function draw(){
  if(!M)return;
  const st=stats(),ss=M.students,n=ss.length,g=ss.map(s=>s.grade),av=g.reduce((a,b)=>a+b,0)/n;
  M.st=st;
  $('ttl').textContent=M.title.replace(/^מיפוי\s*[–-]\s*/,'')||'מבחן';
  $('meta').innerHTML=`${M.cols.length} סעיפים · ${M.topics.length} נושאים`+(M.demo?' · <span class="tag">נתוני דוגמה, שמות בדויים</span>':'');
  $('kp').innerHTML=[[n,'נבחנו','mint'],[av.toFixed(1),'ממוצע','lav'],[g.filter(x=>x<55).length,'מתחת ל־55','peach','r'],[g.filter(x=>x>=80).length,'80 ומעלה','sand']].map(([v,l,c,r])=>`<div class="${r||''}" style="background:var(--${c})"><b class="n">${v}</b><span>${l}</span></div>`).join('');
  $('byTopic').innerHTML=bars(st.byT);
  $('byLevel').innerHTML=bars(st.byL);
  const D=[['0–54',0,54],['55–69',55,69],['70–79',70,79],['80–89',80,89],['90–100',90,100]].map(([t,a,b])=>({t,c:g.filter(x=>x>=a&&x<=b).length}));
  $('dist').innerHTML=D.map(d=>`<div class="bar ${d.t==='0–54'?'lo':''}"><span><bdi dir="ltr">${d.t}</bdi></span><i><s style="width:${d.c/n*100}%"></s></i><em>${d.c}</em></div>`).join('');
  let sn=0;st.byU.forEach(x=>{if(x.sh&&x.who.length)x.n=++sn;else x.n=0});
  $('topics').innerHTML=st.byU.map((x,i)=>{
    const c=x.p<55?'var(--coral)':x.p<75?'var(--amber)':'var(--teal)';
    const btn=!x.who.length?'':x.sh?`<a class="dl" href="${esc(BASE+x.sh.file)}" download>דף התערבות ${x.n} ב־Word</a>`:`<span class="st">אין במאגר דף לנושא הזה. בוחרים מבחן למעלה, או מוסיפים דפים למאגר.</span>`;
    return `<div class="card tc"><div class="hd"><div><h4>${esc(x.t)}</h4><div class="cnt">${x.who.length?`<b>${x.who.length}</b> תלמידים מקבלים את הדף`:'כל הכיתה מעל הסף'}</div></div><div class="ring" style="--p:${x.p};--c:${c}" title="הצלחה כיתתית"><span>${x.p}%</span></div></div>
    <div class="chips">${x.who.map(s=>`<span>${esc(s.name)}<small>${s.up[x.t]}%</small></span>`).join('')||'<span class="none">אין תלמידים מתחת לסף</span>'}</div>
    <div class="row">${btn}</div></div>`}).join('');
  $('zipAll').disabled=!st.byU.some(x=>x.who.length&&x.sh);
  const T=st.units.map(u=>u.t),hasC=ss.some(s=>s.cls);
  $('stu').className='stack';
  $('stu').innerHTML=`<thead><tr><th>תלמיד/ה</th>${hasC?'<th>כיתה</th>':''}<th>ציון</th>${T.map(t=>`<th>${esc(t)}</th>`).join('')}<th>דפי התערבות</th></tr></thead><tbody>`+
    [...ss].sort((a,b)=>a.grade-b.grade).map(s=>`<tr><td class="nm">${esc(s.name)}</td>${hasC?`<td>${esc(s.cls)}</td>`:''}<td class="g ${s.grade<55?'lo':''}">${s.grade}</td>${T.map(t=>`<td class="p"><span class="pill ${cl(s.up[t])}">${s.up[t]}%</span></td>`).join('')}<td class="dp">${s.weak.map(esc).join(' · ')||'—'}</td></tr>`).join('')+'</tbody>';
}


const norm=t=>String(t||'').replace(/[׳']/g,"'").replace(/[״"]/g,'"').replace(/\s+/g,' ').trim();
function sheetFor(t){if(!TEST)return null;const k=norm(t);return (TEST.sheets||[]).find(s=>norm(s.topic)===k||(s.aliases||[]).some(a=>norm(a)===k))||null}
function pickTest(){
  const sel=$('test'),g=$('grade').value,tests=BANK.tests||[];
  let t=M&&M.code?tests.find(x=>x.code===M.code):null;
  const score=x=>M?M.cols.filter(k=>(x.sheets||[]).some(sh=>unitMatch(sh,k)&&norm(sh.topic)===norm(k.topic))).length:0;
  const pool=tests.filter(x=>!x.grade||norm(x.grade)===norm(g));
  if(!t){const best=[...pool].sort((a,b)=>score(b)-score(a))[0];if(best&&score(best))t=best}
  TEST=t||null;
  sel.innerHTML='<option value="">— בלי דפים מהמאגר —</option>'+tests.map(x=>`<option value="${esc(x.code)}" ${t&&x.code===t.code?'selected':''}>${esc(x.title)}</option>`).join('');
}
$('grade').onchange=()=>{pickTest();draw()};
$('test').onchange=e=>{TEST=(BANK.tests||[]).find(x=>x.code===e.target.value)||null;draw()};

const safe=s=>String(s).replace(/[^\p{L}\p{N} .\-']/gu,'').replace(/\s+/g,' ').trim().slice(0,70);
function saveBlob(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove()},2000)}
function planData(){
  const st=M.st,g=M.students.map(s=>s.grade);
  const topics=st.byU.map(x=>({t:x.t,p:x.p,n:x.n,who:x.who}));
  const sheets=st.byU.filter(x=>x.n&&x.sh).map(x=>({n:x.n,t:x.t,answers:x.sh.answers||[]})).filter(x=>x.answers.length);
  return {title:$('ttl').textContent||'מבחן',students:M.students.map(s=>({...s,tp:s.up})),topics,topicNames:st.units.map(u=>u.t),th:st.th,avg:(g.reduce((a,b)=>a+b,0)/g.length).toFixed(1),sheets};
}
const say=m=>{$('actSt').textContent=m||''};
$('wPlan').onclick=async()=>{
  say('מכין את הקובץ…');
  try{saveBlob(await WordX.plan(planData()),`0 - למורה - מי מקבל כל דף - ${safe($('ttl').textContent)}.docx`);say('')}catch(e){console.error(e);say('יצירת הקובץ לא הצליחה.')}
};
$('zipAll').onclick=async()=>{
  const b=$('zipAll');b.disabled=true;say('אוסף את הדפים…');
  try{
    const z=new JSZip(),miss=[];
    z.file(`0 - למורה - מי מקבל כל דף - ${safe($('ttl').textContent)}.docx`,await WordX.plan(planData()));
    for(const x of M.st.byU){if(!x.who.length)continue;if(!x.sh){miss.push(x.t);continue}
      const r=await fetch(BASE+x.sh.file);if(!r.ok){miss.push(x.t);continue}
      z.file(`דף התערבות ${x.n} - ${safe(x.t)}.docx`,await r.blob())}
    saveBlob(await z.generateAsync({type:'blob'}),`דפי התערבות - ${safe($('ttl').textContent)}.zip`);
    say(miss.length?'חסרים במאגר דפים לנושאים: '+miss.join(', '):'');
  }catch(e){console.error(e);say('ההורדה לא הצליחה.')}
  b.disabled=false;
};
function planRows(){
  const U=M.st.units.map(u=>u.t);const h=['תלמיד/ה','ציון',...U.map(t=>t+' (%)'),'דפי התערבות'];
  const r=[...M.students].sort((a,b)=>a.grade-b.grade).map(s=>[s.name,s.grade,...U.map(t=>s.up[t]),s.weak.join(', ')]);
  return {h,r};
}
$('cpPlan').onclick=async()=>{
  const {h,r}=planRows();const txt=[h,...r].map(x=>x.join('\t')).join('\n');
  try{await navigator.clipboard.writeText(txt);$('cpPlan').textContent='הועתק ✓';setTimeout(()=>$('cpPlan').textContent='העתקת הטבלה',2000)}catch(e){say('ההעתקה נחסמה בדפדפן.')}
};
}
