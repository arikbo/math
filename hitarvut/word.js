/* Word (.docx) export – RTL Hebrew with LTR math */
window.WordX=(function(){
const D=window.docx;
const LRM='‎',RLM='‏',NB=' ';
const HEB='Arial',MF='Cambria Math';
const LANG={value:'en-US',bidirectional:'he-IL'};
function mathRun(t,o={}){return [new D.TextRun({text:LRM+t.replace(/ /g,NB)+LRM,rightToLeft:false,noProof:true,language:LANG,font:o.font||'Times New Roman',size:o.size,bold:o.bold,color:o.color}),new D.TextRun({text:RLM,rightToLeft:true,size:o.size})]}
function hebRun(t,o={}){return new D.TextRun({text:t,rightToLeft:true,font:HEB,size:o.size,bold:o.bold,color:o.color,language:{value:'he-IL',bidirectional:'he-IL'}})}
// split ⟦math⟧ and any Latin letters that slipped into Hebrew text
function runs(s,o={}){
  const out=[];String(s??'').split(/(⟦[^⟧]*⟧)/).forEach(p=>{
    if(!p)return;
    if(p.startsWith('⟦')){out.push(...mathRun(p.slice(1,-1),o));return}
    p.split(/([A-Za-z∢][A-Za-z0-9∢°=+\-−×÷()|.,:/ ]*[A-Za-z0-9)°|]|[A-Za-z])/).forEach((q,i)=>{if(!q)return;if(i%2)out.push(...mathRun(q,o));else out.push(hebRun(q,o))});
  });
  return out;
}
const P=(s,o={})=>new D.Paragraph({bidirectional:true,alignment:o.align||D.AlignmentType.START,spacing:{before:o.before??0,after:o.after??80,line:o.line},pageBreakBefore:o.pb,keepNext:o.keepNext,children:runs(s,o),border:o.border,shading:o.shading,indent:o.indent});
const H=(s,o={})=>P(s,{size:o.size||28,bold:true,color:o.color||'1F4E79',before:o.before??200,after:100,pb:o.pb,align:o.align,keepNext:true});
const BSD=()=>new D.Paragraph({bidirectional:true,alignment:D.AlignmentType.END,children:[hebRun('בס"ד',{size:18})]});
function cell(s,o={}){return new D.TableCell({children:String(s).split('\n').map(l=>P(l,{size:o.size||20,bold:o.bold,after:0,align:o.align||D.AlignmentType.START,color:o.color})),shading:o.fill?{type:D.ShadingType.CLEAR,fill:o.fill,color:'auto'}:undefined,width:o.w?{size:o.w,type:D.WidthType.DXA}:undefined,margins:{top:30,bottom:30,left:80,right:80},verticalAlign:D.VerticalAlign.CENTER})}
function table(head,rows,o={}){
  const bd={style:D.BorderStyle.SINGLE,size:4,color:'9FB3C8'};
  return new D.Table({visuallyRightToLeft:true,layout:o.widths?D.TableLayoutType.FIXED:undefined,columnWidths:o.widths,width:o.widths?{size:o.widths.reduce((a,b)=>a+b,0),type:D.WidthType.DXA}:{size:100,type:D.WidthType.PERCENTAGE},borders:{top:bd,bottom:bd,left:bd,right:bd,insideHorizontal:bd,insideVertical:bd},
    rows:[new D.TableRow({tableHeader:true,cantSplit:true,children:head.map((h,i)=>cell(h,{bold:true,fill:'DCE6F2',w:o.widths&&o.widths[i],align:o.center&&o.center.includes(i)?D.AlignmentType.CENTER:undefined}))}),
      ...rows.map(r=>new D.TableRow({cantSplit:true,children:r.map((c,i)=>{const x=typeof c==='object'&&c?c:{t:c};return cell(String(x.t??''),{bold:x.b,fill:x.fill,color:x.color,w:o.widths&&o.widths[i],align:o.center&&o.center.includes(i)?D.AlignmentType.CENTER:undefined})})}))]});
}
const footer=()=>new D.Footer({children:[new D.Paragraph({alignment:D.AlignmentType.CENTER,bidirectional:true,children:[hebRun('נבנה על ידי: אריק - ',{size:14,color:'999999'}),...mathRun('@mathfun.with.arik',{size:14,color:'999999',font:'Arial'})]})]});
function doc(children,o={}){
  return new D.Document({styles:{default:{document:{run:{font:HEB,size:24,rightToLeft:true}}}},
    sections:[{properties:{page:{size:o.landscape?{orientation:D.PageOrientation.LANDSCAPE,width:11906,height:16838}:{width:11906,height:16838},margin:{top:900,bottom:900,left:1000,right:1000}},bidi:true},footers:{default:footer()},children}]});
}
function answersRows(sheets){return sheets.map(x=>[String(x.n),x.t,(x.answers||[]).map((a,k)=>`${k+1})${RLM} ${a}`).join('\n')])}
async function blob(d){return await D.Packer.toBlob(d)}
return {
  // plan: {title, topics:[{t,p,who:[{name,tp}]}], students:[{name,cls,grade,tp,weak}], topicNames, th, sheets:[[t,j]]}
  plan:async(m)=>{
    const C=[];const fillP=p=>p<55?'FBE3DA':p<75?'F6EAD7':'DCEFEA';
    C.push(BSD());
    C.push(H('תוכנית התערבות – '+m.title,{size:34,before:0}));
    C.push(P(`למורה בלבד · נבחנו ${m.students.length} · ממוצע ${m.avg} · נושא חלש: מתחת ל־${m.th}%`,{size:22,color:'555A70',after:200}));
    C.push(H('מי מקבל כל דף התערבות'));
    const withS=m.topics.filter(x=>x.who.length);
    C.push(table(['דף','נושא','הצלחה בכיתה','תלמידים שמקבלים את הדף','עותקים'],
      [...withS.map((x,i)=>[x.n?String(x.n):'אין',{t:x.t,b:true},{t:x.p+'%',fill:fillP(x.p)},x.who.map(s=>s.name).join(', '),{t:String(x.who.length),b:true}]),
       ['',{t:'סה"כ להדפסה',b:true},'','',{t:String(withS.reduce((a,x)=>a+x.who.length,0)),b:true,fill:'DCE6F2'}]],
      {widths:[800,3000,1500,8400,1100],center:[0,2,4]}));
    const none=m.topics.filter(x=>!x.who.length);
    if(none.length)C.push(P('כל הכיתה מעל הסף ב: '+none.map(x=>x.t).join(', '),{size:20,color:'555A70',before:80}));
    C.push(H('לפי תלמיד',{pb:true}));
    const hasC=m.students.some(s=>s.cls);
    const head=['תלמיד/ה',...(hasC?['כיתה']:[]),'ציון',...m.topicNames,'דפים'];
    const rows=[...m.students].sort((a,b)=>a.grade-b.grade).map(s=>[{t:s.name,b:true},...(hasC?[s.cls||'']:[]),{t:String(s.grade),b:true,color:s.grade<55?'B9533A':undefined},...m.topicNames.map(t=>({t:(s.weak.includes(t)?'✓ ':'')+s.tp[t]+'%',fill:fillP(s.tp[t]),b:s.weak.includes(t)})),{t:String(s.weak.length),b:true}]);
    rows.push([{t:'עותקים להדפסה',b:true},...(hasC?['']:[]),'',...m.topicNames.map(t=>({t:String(m.students.filter(s=>s.weak.includes(t)).length),b:true,fill:'DCE6F2'})),{t:String(m.students.reduce((a,s)=>a+s.weak.length,0)),b:true,fill:'DCE6F2'}]);
    const ci=[];head.forEach((_,i)=>{if(i>0)ci.push(i)});
    C.push(P('✓ = מקבל את הדף. אדום: מתחת ל־55%, צהוב: 55%–74%, ירוק: 75% ומעלה.',{size:18,color:'555A70',after:80}));
    C.push(table(head,rows,{center:ci}));
    if(m.sheets.length){C.push(H('תשובות לדפי ההתערבות',{pb:true}));C.push(table(['דף','נושא','תשובות'],answersRows(m.sheets),{widths:[800,3200,10800],center:[0]}))}
    return blob(doc(C,{landscape:true}));
  }
};
})();
