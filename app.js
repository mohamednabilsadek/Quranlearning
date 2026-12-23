"use strict";
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const AR=n=>String(n).replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[d]);
const fmt=t=>{t=Math.max(0,t);return AR(String(Math.floor(t/60)).padStart(2,"0")+":"+String(Math.floor(t%60)).padStart(2,"0"))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const QF='"Amiri Quran","Amiri",serif',UF='"Cairo",sans-serif';
const DIM={"16:9":[1280,720],"9:16":[720,1280],"1:1":[1024,1024]};
const THEMES={paper:{bg:"#f6efdc",fg:"#2b2218",line:"#b08d3c"},green:{bg:"#e4efe7",fg:"#173b2d",line:"#3f8b6c"},night:{bg:"#0f171a",fg:"#f1e3b4",line:"#a98a3c"}};
const P={ayahs:[],per:4,notes:{},bg:null,bgBlob:null,bgDim:.15,ratio:"16:9",theme:"paper",multi:"one",events:[],segs:[],caps:[],buf:null,audioBlob:null,audioUrl:"",dur:0,peaks:[],voiceVol:1,musicVol:.35,musicBuf:null,musicBlob:null,musicName:"",duck:true,logo:null,logoBlob:null,logoPos:"br",logoSize:14,logoOp:.9,capStyle:"bottom",capSize:5,raw:"",pdfBlob:null,hl:"#f2c14e"};
const L={page:0,hl:[],strokes:[],cur:null,tool:"tap"};
const R={on:false,paused:false,t0:0,acc:0,stream:null,mr:null,chunks:[],ctx:null,an:null,rec:null};
const pv={playing:false,scrub:null,audio:new Audio(),ph:0};
let hits=[];

const MPG=Array.from({length:604},(_,i)=>({kind:"mushaf",n:i+1}));
function pages(){const t=[];for(let i=0;i<P.ayahs.length;i+=P.per){const ids=[];for(let j=i;j<Math.min(i+P.per,P.ayahs.length);j++)ids.push(j);t.push({kind:"text",ids})}
 return t.concat(MPG)}
function applyEv(S,e){
 if(e.k==="page"){S.page=e.p}else if(e.k==="hl"){S.hl=e.set}else if(e.k==="stroke"){S.strokes.push(e.s)}
 else if(e.k==="clear"){S.strokes=S.strokes.filter(s=>s.p!==e.p)}
 else if(e.k==="undo"){for(let i=S.strokes.length-1;i>=0;i--)if(S.strokes[i].p===e.p){S.strokes.splice(i,1);break}}}
function stateAt(ev,t){const S={page:0,hl:[],strokes:[]};for(const e of ev){if(e.t>t)break;applyEv(S,e)}return S}
function rclock(){return R.acc+(R.paused||!R.on?0:(performance.now()-R.t0)/1000)}
function act(e){if(R.on){e.t=rclock();P.events.push(e)}applyEv(L,e)}

function layout(ctx,ids,maxW,fs){const lines=[];let y=0;const lh=fs*1.85;
 for(const i of ids){const a=P.ayahs[i];const words=(a.t+" \uFD3F"+AR(a.n)+"\uFD3E").split(/\s+/).filter(Boolean);let cur="";
  const push=()=>{lines.push({i,txt:cur,w:ctx.measureText(cur).width,y});y+=lh;cur=""};
  for(const w of words){const test=cur?cur+" "+w:w;if(cur&&ctx.measureText(test).width>maxW){push();cur=w}else cur=test}
  if(cur)push();y+=fs*.3}
 return{lines,h:y}}
function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function drawText(ctx,W,H,pg,S,th,m,hs){
 const rb=capBand(W,H),maxW=W-m*5,maxH=H-m*5-rb;ctx.direction="rtl";ctx.textAlign="center";ctx.textBaseline="alphabetic";
 let fs=Math.min(H*.09,W*.065)*(W<H?1.15:1),lay;
 for(;fs>14;fs-=2){ctx.font=fs+"px "+QF;lay=layout(ctx,pg.ids,maxW,fs);if(lay.h<=maxH)break}
 const y0=(H-rb-lay.h)/2,lh=fs*1.85;
 for(const l of lay.lines){const top=y0+l.y;
  if(S.hl.includes(l.i)){ctx.globalAlpha=.55;ctx.fillStyle=P.hl;rr(ctx,(W-l.w)/2-14,top+lh*.06,l.w+28,lh*.9,12);ctx.fill();ctx.globalAlpha=1}
  ctx.fillStyle=th.fg;ctx.fillText(l.txt,W/2,top+fs*1.3);
  if(hs)hs.push({i:l.i,x:(W-l.w)/2-14,y:top,w:l.w+28,h:lh})}}
const capBand=(W,H)=>(P.capStyle==="bottom"||Object.keys(P.notes).length)?Math.round(H*(W>H?.22:.16)):0;
const STT={mode:"",pStart:null,live:"",stopping:false};
function liveText(){if(STT.live)return STT.live;const c=P.caps[P.caps.length-1];return c&&rclock()-c.e<1.2?c.x:""}
function drawCaps(ctx,W,H,t,m,live){if(P.capStyle==="none")return;const c=live?{x:live}:P.caps.find(c=>t>=c.s&&t<c.e&&c.x);if(!c)return;
 ctx.direction="rtl";ctx.textAlign="center";ctx.textBaseline="alphabetic";const bottom=P.capStyle==="bottom";
 let fs=Math.min(W,H)*P.capSize/100*1.15,lh=fs*1.55;const bh=bottom?capBand(W,H):1e9,maxW=W*(bottom?.92:.86);
 const wrap=()=>{ctx.font=(bottom?"700 ":"")+fs+"px "+(bottom?'"Amiri","Amiri Quran",serif':QF);const o=[];let cur="";for(const w of c.x.split(/\s+/)){const q=cur?cur+" "+w:w;if(cur&&ctx.measureText(q).width>maxW){o.push(cur);cur=w}else cur=q}if(cur)o.push(cur);return o};
 let lines=wrap();
 if(bottom){while(fs>16&&lines.length*lh>bh*.98){fs-=2;lh=fs*1.55;lines=wrap()}
  const y0=H-m*1.2-bh+(bh-lines.length*lh)/2;ctx.lineJoin="round";ctx.lineWidth=Math.max(3,fs*.2);ctx.strokeStyle="#000";ctx.fillStyle="#fff";
  lines.forEach((s,i)=>{const y=y0+lh*(i+.78);ctx.strokeText(s,W/2,y);ctx.fillText(s,W/2,y)});return}
 ctx.fillStyle="rgba(0,0,0,.68)";ctx.fillRect(0,0,W,lines.length*lh+fs*.5);ctx.fillStyle="#fff";lines.forEach((s,i)=>ctx.fillText(s,W/2,fs*.25+lh*(i+.82)))}
function draw(ctx,W,H,S,t,o){o=o||{};const th=THEMES[P.theme];ctx.save();ctx.globalAlpha=1;ctx.fillStyle=th.bg;ctx.fillRect(0,0,W,H);
 const m=Math.round(Math.min(W,H)*.035),pgs=pages(),pg=pgs[Math.min(S.page,pgs.length-1)],nm=!pg||pg.kind!=="mushaf";
 if(P.bg){const b=P.bg,k=Math.max(W/b.width,H/b.height),dw=b.width*k,dh=b.height*k;ctx.drawImage(b,(W-dw)/2,(H-dh)/2,dw,dh);if(P.bgDim>0){ctx.fillStyle="rgba(0,0,0,"+P.bgDim+")";ctx.fillRect(0,0,W,H)}
  if(nm){ctx.globalAlpha=.93;ctx.fillStyle=th.bg;rr(ctx,m,m,W-2*m,H-2*m,18);ctx.fill();ctx.globalAlpha=1}}
 if(!P.bg||nm){ctx.strokeStyle=th.line;ctx.lineWidth=2;ctx.strokeRect(m/2,m/2,W-m,H-m);ctx.lineWidth=1;ctx.strokeRect(m/2+6,m/2+6,W-m-12,H-m-12)}
 if(o.hits)o.hits.length=0;
 if(!pg){ctx.fillStyle=th.fg;ctx.font=Math.round(H*.05)+"px "+UF;ctx.direction="rtl";ctx.textAlign="center";ctx.fillText("الصق نصًا أو ارفع ملفًا لتبدأ",W/2,H/2)}
 else if(pg.kind==="text")drawText(ctx,W,H,pg,S,th,m,o.hits);else drawMushaf(ctx,W,H,pg,S,th,m,o.hits);
 ctx.lineCap="round";ctx.lineJoin="round";
 for(const s of S.strokes.concat(S.cur?[S.cur]:[])){if(s.p!==S.page||!s.pts.length)continue;ctx.globalAlpha=s.m?.4:1;ctx.strokeStyle=s.c;ctx.lineWidth=s.w*W;ctx.beginPath();
  s.pts.forEach((p,i)=>i?ctx.lineTo(p[0]*W,p[1]*H):ctx.moveTo(p[0]*W,p[1]*H));if(s.pts.length===1)ctx.lineTo(s.pts[0][0]*W+.1,s.pts[0][1]*H);ctx.stroke()}
 ctx.globalAlpha=1;
 if(P.logo){const lw=W*P.logoSize/100,lh=lw*P.logo.height/P.logo.width,pd=m*1.6,p=P.logoPos;
  const x=p[1]==="l"?pd:p[1]==="r"?W-lw-pd:(W-lw)/2,y=p[0]==="t"?pd:p[0]==="b"?H-lh-pd:(H-lh)/2;ctx.globalAlpha=P.logoOp;ctx.drawImage(P.logo,x,y,lw,lh);ctx.globalAlpha=1}
 const nt=noteFor(S);if(nt)drawNote(ctx,W,H,m,nt,th);else if(o.caps||o.live)drawCaps(ctx,W,H,t,m,o.live);ctx.restore()}

const cv=$("#stage"),cx=cv.getContext("2d");
function setRatio(r){P.ratio=r;[cv.width,cv.height]=DIM[r];$("#ratio").value=r}
function liveState(){return{page:L.page,hl:L.hl,strokes:L.strokes,cur:L.cur}}
function frame(){let S,t=0,caps=false,live="";
 if(pv.playing){t=pv.audio.currentTime;S=stateAt(P.events,t);caps=true}
 else if(pv.scrub!=null){t=pv.scrub;S=stateAt(P.events,t);caps=true}
 else{S=liveState();t=R.on?rclock():0;live=R.on?liveText():""}
 draw(cx,cv.width,cv.height,S,t,{hits,caps,live});requestAnimationFrame(frame)}
/* ---------- الواجهة والمحتوى ---------- */
const TABS=["mushaf","caps","record","edit","content","export"];
function tab(n){TABS.forEach(k=>{const p=$("#p-"+k),o=k===n;p.classList.toggle("closed",!o);p.querySelector("h2").setAttribute("aria-expanded",String(o))});
 if(n==="edit"){drawWave();renderSegs()}if(n==="caps"){renderCaps();initNotes()}if(n==="mushaf")initMushaf();if(n==="content"||n==="record")pv.scrub=null}
TABS.forEach(k=>{const h=$("#p-"+k+" h2");h.tabIndex=0;h.setAttribute("role","button");
 const go=()=>{const p=$("#p-"+k);if(p.classList.contains("closed"))tab(k);else{p.classList.add("closed");h.setAttribute("aria-expanded","false")}};
 h.onclick=go;h.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}}});
function setTheme(t){document.documentElement.dataset.theme=t;$("#themeBtn").textContent=t==="dark"?"الوضع الفاتح":"الوضع الداكن";try{localStorage.setItem("ilm-theme",t)}catch(e){}}
$("#themeBtn").onclick=()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
try{const t=localStorage.getItem("ilm-theme");if(t)setTheme(t);else if(matchMedia("(prefers-color-scheme:dark)").matches)setTheme("dark")}catch(e){}

function splitAyahs(raw){
 const t=raw.replace(/\r/g,"").replace(/(﴿\s*[٠-٩0-9]+\s*﴾|\(\s*[٠-٩0-9]+\s*\)|۝\s*[٠-٩0-9]*)/g,"$1\n");const out=[];let n=0;
 for(let line of t.split("\n")){line=line.trim();if(!line)continue;let num=null;const mm=line.match(/[﴿(۝]?\s*([٠-٩0-9]+)\s*[﴾)]?\s*$/);
  if(mm){num=+String(mm[1]).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));line=line.slice(0,mm.index).trim()}
  line=line.replace(/[﴿﴾۝]/g,"").trim();if(!line)continue;n=num||n+1;out.push({t:line,n})}
 return out}
function applyText(){P.raw=$("#src").value;P.ayahs=splitAyahs(P.raw);L.hl=[];L.page=0;refreshPages()}
$("#splitBtn").onclick=applyText;
$("#sampleBtn").onclick=()=>{$("#src").value="بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿١﴾\nالْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ﴿٢﴾\nالرَّحْمَٰنِ الرَّحِيمِ ﴿٣﴾\nمَالِكِ يَوْمِ الدِّينِ ﴿٤﴾\nإِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ﴿٥﴾\nاهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ﴿٦﴾\nصِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ ﴿٧﴾";applyText()};
$("#perPage").onchange=e=>{P.per=Math.max(1,Math.min(20,+e.target.value||4));refreshPages()};
$("#theme").onchange=e=>P.theme=e.target.value;
$("#multi").onchange=e=>P.multi=e.target.value;
$("#ratio").onchange=e=>setRatio(e.target.value);
$("#hlColor").oninput=e=>P.hl=e.target.value;

function refreshPages(){const n=pages().length;if(L.page>=n)L.page=Math.max(0,n-1);const pg=pages()[L.page];
 $("#pageInfo").textContent=!pg?"":pg.kind==="mushaf"?"مصحف · صفحة "+AR(pg.n):"آيات · شاشة "+AR(L.page+1)+" من "+AR(Math.ceil(P.ayahs.length/P.per))}
function goPage(i){const n=pages().length;if(!n)return;i=Math.max(0,Math.min(n-1,i));if(i===L.page)return;pv.scrub=null;act({k:"page",p:i});if(L.hl.length)act({k:"hl",set:[]});refreshPages()}
$("#prevBtn").onclick=$("#fPrev").onclick=()=>goPage(L.page-1);
$("#nextBtn").onclick=$("#fNext").onclick=()=>goPage(L.page+1);
addEventListener("keydown",e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==="ArrowLeft")goPage(L.page+1);if(e.key==="ArrowRight")goPage(L.page-1)});
/* أدوات التظليل والرسم */
function setTool(t){L.tool=t;$$("[data-tool]").forEach(b=>b.classList.toggle("on",b.dataset.tool===t))}
$$("[data-tool]").forEach(b=>b.onclick=()=>setTool(b.dataset.tool));setTool("tap");
function ptr(e){const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]}
cv.addEventListener("pointerdown",e=>{if(pv.playing)return;pv.scrub=null;const[nx,ny]=ptr(e);
 if(L.tool==="tap"){const x=nx*cv.width,y=ny*cv.height,h=hits.find(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h);if(h){const i=h.i;
   act({k:"hl",set:P.multi==="one"?(L.hl.length===1&&L.hl[0]===i?[]:[i]):(L.hl.includes(i)?L.hl.filter(v=>v!==i):L.hl.concat(i))});if(!$("#p-caps").classList.contains("closed"))nFromHl(true)}return}
 cv.setPointerCapture(e.pointerId);L.cur={p:L.page,pts:[[nx,ny]],c:P.hl,w:L.tool==="mark"?.03:.006,m:L.tool==="mark"};e.preventDefault()});
cv.addEventListener("pointermove",e=>{if(L.cur)L.cur.pts.push(ptr(e))});
const endStroke=()=>{if(L.cur){const s=L.cur;L.cur=null;act({k:"stroke",s})}};
cv.addEventListener("pointerup",endStroke);cv.addEventListener("pointercancel",endStroke);
$("#undoBtn").onclick=()=>act({k:"undo",p:L.page});$("#clearBtn").onclick=()=>act({k:"clear",p:L.page});

/* وضع المعاينة الكاملة */
function focus(on){document.body.classList.toggle("focus",on);if(!on)document.body.classList.remove("hidebar")}
$("#focusBtn").onclick=()=>focus(true);$("#fExit").onclick=()=>focus(false);
$("#fHide").onclick=()=>document.body.classList.toggle("hidebar");

/* صورة الخلفية */
async function setBg(b){P.bgBlob=b;try{P.bg=b?await createImageBitmap(b):null}catch(e){P.bg=null;P.bgBlob=null}}
$("#bgIn").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f)await setBg(f)};
$("#bgDel").onclick=()=>{P.bg=null;P.bgBlob=null};
$("#bgDim").oninput=e=>P.bgDim=+e.target.value;

/* المسودات: IndexedDB */
let curId=null;
function idb(mode,fn){return new Promise((res,rej)=>{const r=indexedDB.open("ilm-yuntafa",1);r.onupgradeneeded=()=>r.result.createObjectStore("d",{keyPath:"id"});
 r.onerror=()=>rej(r.error);r.onsuccess=()=>{const t=r.result.transaction("d",mode),q=fn(t.objectStore("d"));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}})}
async function listDrafts(){const box=$("#drafts");let rows=[];try{rows=await idb("readonly",s=>s.getAll())}catch(e){box.textContent="التخزين المحلي غير متاح في هذا المتصفح.";return}
 box.textContent="";if(!rows.length){box.textContent="لا توجد مسودات بعد.";return}
 rows.sort((a,b)=>b.saved-a.saved).forEach(d=>{const r=document.createElement("div");r.className="row";const n=document.createElement("span");n.style.flex="1";n.textContent=d.name+" · "+new Date(d.saved).toLocaleDateString("ar-EG");
  const o=document.createElement("button"),x=document.createElement("button");o.className=x.className="btn sm";o.type=x.type="button";o.textContent="فتح";x.textContent="حذف";
  o.onclick=()=>loadDraft(d);x.onclick=async()=>{try{await idb("readwrite",s=>s.delete(d.id))}catch(e){}listDrafts()};r.append(n,o,x);box.appendChild(r)})}
$("#saveDraft").onclick=async()=>{const name=$("#draftName").value.trim()||"مسودة بلا اسم";curId=curId||("d"+Date.now());
 const d={id:curId,name,saved:Date.now(),raw:$("#src").value,per:P.per,theme:P.theme,multi:P.multi,ratio:P.ratio,hl:P.hl,
  bg:P.bgBlob,bgDim:P.bgDim,
  ay:P.ayahs,notes:P.notes,events:P.events,segs:P.segs,caps:P.caps,audio:P.audioBlob,logo:P.logoBlob,logoPos:P.logoPos,logoSize:P.logoSize,logoOp:P.logoOp,capStyle:P.capStyle,capSize:P.capSize,voiceVol:P.voiceVol,musicVol:P.musicVol,duck:P.duck,music:P.musicBlob,musicName:P.musicName};
 try{await idb("readwrite",s=>s.put(d));$("#saveDraft").textContent="تم الحفظ";setTimeout(()=>$("#saveDraft").textContent="حفظ",1500)}catch(e){$("#saveDraft").textContent="تعذر الحفظ"}listDrafts()};
async function loadDraft(d){curId=d.id;$("#draftName").value=d.name;$("#src").value=d.raw||"";Object.assign(P,{per:d.per,theme:d.theme,multi:d.multi,hl:d.hl,notes:d.notes||{},bgDim:d.bgDim==null?.15:d.bgDim,events:d.events||[],segs:d.segs||[],caps:d.caps||[],logoPos:d.logoPos,logoSize:d.logoSize,logoOp:d.logoOp,capStyle:d.capStyle,capSize:d.capSize,voiceVol:d.voiceVol,musicVol:d.musicVol,duck:d.duck});
 P.ayahs=d.ay||splitAyahs(d.raw||"");
 L.hl=[];L.page=0;L.strokes=[];setRatio(d.ratio||"16:9");syncControls();refreshPages();
 if(d.bg)await setBg(d.bg);else{P.bg=null;P.bgBlob=null}if(d.logo)await setLogo(d.logo);else{P.logo=null;P.logoBlob=null}
 if(d.audio)await setAudio(d.audio,true);else clearAudio();if(d.music)await setMusic(d.music,d.musicName);refreshPages();renderCaps();renderSegs();drawWave();updateExportState()}
function syncControls(){$("#perPage").value=P.per;$("#bgDim").value=P.bgDim;$("#theme").value=P.theme;$("#multi").value=P.multi;$("#hlColor").value=P.hl;$("#voiceVol").value=P.voiceVol;$("#musicVol").value=P.musicVol;$("#duck").checked=P.duck;$("#logoSize").value=P.logoSize;$("#logoOp").value=P.logoOp;$("#capStyle").value=P.capStyle;$("#capSize").value=P.capSize}
/* ---------- الصوت والتسجيل ---------- */
const AC=window.AudioContext||window.webkitAudioContext;
const mime=window.MediaRecorder?["audio/webm;codecs=opus","audio/mp4","audio/webm","audio/ogg"].find(m=>MediaRecorder.isTypeSupported(m)):null;
let micStream=null,meterCtx=null,sr=null,confirmT=0;
const note=s=>$("#recNote").textContent=s||"";
function startMeter(){try{meterCtx=meterCtx||new AC();meterCtx.resume();const an=meterCtx.createAnalyser();an.fftSize=512;meterCtx.createMediaStreamSource(micStream).connect(an);const d=new Uint8Array(an.fftSize);
 (function tick(){an.getByteTimeDomainData(d);let m=0;for(const v of d)m=Math.max(m,Math.abs(v-128));$("#meterFill").style.width=Math.min(100,m/128*160)+"%";if(micStream&&micStream.active)requestAnimationFrame(tick)})()}catch(e){}}
async function getMic(){if(micStream&&micStream.active)return micStream;
 try{micStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}
 catch(e){$("#micState").textContent=e&&e.name==="NotFoundError"?"لا يوجد ميكروفون في هذا الجهاز":"الميكروفون مرفوض أو غير متاح هنا. فعّله من أذونات الصفحة ثم أعد المحاولة.";return null}
 $("#micState").textContent="الميكروفون يعمل";startMeter();return micStream}
$("#micBtn").onclick=getMic;
function wavBlob(buf){const n=buf.length,sr=buf.sampleRate,c0=buf.getChannelData(0),c1=buf.numberOfChannels>1?buf.getChannelData(1):null,ab=new ArrayBuffer(44+n*2),v=new DataView(ab);
 const ws=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));ws(0,"RIFF");v.setUint32(4,36+n*2,true);ws(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);ws(36,"data");v.setUint32(40,n*2,true);
 for(let i=0;i<n;i++){let x=c1?(c0[i]+c1[i])/2:c0[i];x=Math.max(-1,Math.min(1,x));v.setInt16(44+i*2,x<0?x*32768:x*32767,true)}return new Blob([ab],{type:"audio/wav"})}
async function decode(blob){const ac=new AC();try{return await ac.decodeAudioData(await blob.arrayBuffer())}finally{ac.close&&ac.close()}}
function clearAudio(){P.buf=null;P.audioBlob=null;P.segs=[];P.dur=0;P.peaks=[];if(P.audioUrl)URL.revokeObjectURL(P.audioUrl);P.audioUrl="";pv.audio.removeAttribute("src");updateExportState()}
async function setAudio(blob,keep){P.audioBlob=blob;try{P.buf=await decode(blob)}catch(e){P.buf=null;note("تعذر فك ترميز الصوت في هذا المتصفح.");return}
 if(P.audioUrl)URL.revokeObjectURL(P.audioUrl);P.audioUrl=URL.createObjectURL(wavBlob(P.buf));pv.audio.src=P.audioUrl;P.dur=P.buf.duration;
 if(!keep||!P.segs.length)P.segs=[{a:0,b:P.dur}];pv.ph=P.segs[0]?P.segs[0].a:0;
 const d=P.buf.getChannelData(0),N=800,step=Math.max(1,Math.floor(d.length/N));P.peaks=[];
 for(let i=0;i<N;i++){let m=0;const s=i*step,e=Math.min(d.length,s+step);for(let j=s;j<e;j+=8)m=Math.max(m,Math.abs(d[j]));P.peaks.push(m)}
 updateExportState();drawWave()}
let DICT=null;
const sttMsg=s=>{const e=$("#sttState");if(e)e.textContent=s};
function sttPartial(x){if(!R.on&&!STT.stopping)return;STT.live=x||"";if(x&&STT.pStart==null)STT.pStart=R.on?rclock():(R.lastDur||0)}
function sttFinal(x){if(!R.on&&!STT.stopping)return;x=(x||"").trim();STT.live="";
 if(x){const t=R.on?rclock():(R.lastDur||0),s=Math.max(0,STT.pStart!=null?STT.pStart:t-Math.max(1.5,x.length*.075)),pr=P.caps[P.caps.length-1];if(pr&&pr.e>s)pr.e=s;P.caps.push({s,e:t+.5,x})}STT.pStart=null}
function startWS(){const C=window.SpeechRecognition||window.webkitSpeechRecognition;if(!C){sttMsg("التفريغ غير مدعوم في هذا المتصفح. استخدم Chrome أو أضف الترجمة يدويًا.");return false}
 const r=new C();r.lang="ar-SA";r.continuous=true;r.interimResults=true;
 r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){const q=e.results[i];if(q.isFinal)sttFinal(q[0].transcript);else sttPartial(q[0].transcript)}};
 r.onstart=()=>sttMsg("التفريغ يعمل (المتصفح). تحدث بوضوح.");
 r.onerror=e=>{const m={"not-allowed":"المتصفح منع التفريغ الصوتي في هذه الصفحة.","service-not-allowed":"المتصفح منع خدمة التفريغ.","network":"التفريغ يحتاج اتصالًا بالإنترنت.","audio-capture":"تعذر التقاط الصوت للتفريغ."};if(e.error!=="no-speech"&&e.error!=="aborted")sttMsg(m[e.error]||("خطأ في التفريغ: "+e.error))};
 r.onend=()=>{if(R.on&&STT.mode==="ws"){try{r.start()}catch(x){}}};
 try{r.start()}catch(x){return false}sr=r;STT.mode="ws";return true}
function sttKick(){STT.mode="";STT.live="";STT.pStart=null;if(!$("#sttOn").checked){sttMsg("");return}
 if(DICT){STT.mode="dict";sttMsg("جارٍ تشغيل التفريغ...");
  DICT.start({language:"ar"}).then(()=>sttMsg("التفريغ يعمل (منصة Claude). تحدث بوضوح.")).catch(e=>{if(STT.mode!=="dict")return;STT.mode="";sttMsg("تعذر تفريغ المنصة ("+(e&&e.code||"خطأ")+"). جارٍ تجربة تفريغ المتصفح...");startWS()});return}
 startWS()}
function sttStop(){STT.mode="";if(sr){sr.onend=null;try{sr.stop()}catch(e){}sr=null}
 if(DICT&&DICT.active()){STT.stopping=true;DICT.stop().catch(()=>{}).then(()=>{STT.stopping=false})}}
function recUI(){const on=R.on;$("#recBtn").textContent=on?"إيقاف وحفظ":"ابدأ التسجيل";$("#fRec").textContent=on?"إيقاف":"بدء";$("#pauseBtn").disabled=!on;$("#muteBtn").disabled=!on;$("#redoBtn").disabled=on||!P.buf;$("#recBtn").classList.toggle("rec",!on);$("#recBtn").classList.toggle("primary",on)}
async function startRec(){if(!window.MediaRecorder){note("هذا المتصفح لا يدعم MediaRecorder.");sttStop();return}const s=await getMic();if(!s){sttStop();return}stopPreview();pv.scrub=null;
 P.events=[];P.caps=[];L.strokes=[];L.cur=null;R.chunks=[];R.acc=0;R.paused=false;
 R.mr=new MediaRecorder(s,mime?{mimeType:mime}:undefined);R.mr.ondataavailable=e=>{if(e.data.size)R.chunks.push(e.data)};R.mr.onstop=finishRec;
 P.events.push({k:"page",p:L.page,t:0},{k:"hl",set:[...L.hl],t:0});R.on=true;R.t0=performance.now();R.mr.start(1000);
 s.getAudioTracks().forEach(t=>t.enabled=true);$("#muteBtn").textContent="كتم";STT.pStart=null;
 recUI();note("جارٍ التسجيل. انتقل بين الآيات وظلّل وارسم كما تشرح.");if($("#focusRec").checked)focus(true)}
let cr=0;function confirmRedo(){if(performance.now()-cr<4000)return true;cr=performance.now();note("يوجد تسجيل سابق وسيُستبدل. اضغط ابدأ التسجيل مرة أخرى للتأكيد.");return false}
function stopRec(){if(!R.on)return;R.lastDur=rclock();R.mr.stop();R.on=false;R.paused=false;STT.stopping=true;sttStop();if(!DICT||!DICT.active())setTimeout(()=>STT.stopping=false,1500);recUI()}
async function finishRec(){const blob=new Blob(R.chunks,{type:R.mr.mimeType||mime||"audio/webm"});focus(false);note("جارٍ تجهيز التسجيل...");await setAudio(blob,false);
 if(P.buf){note("تم التسجيل ("+fmt(P.dur)+"). انتقل إلى المونتاج أو التصدير.");pv.ph=0}recUI()}
const startOrStop=()=>{if(R.on)return stopRec();if(P.buf&&!confirmRedo())return;sttKick();startRec()};$("#recBtn").onclick=$("#fRec").onclick=startOrStop;
$("#pauseBtn").onclick=()=>{if(!R.on)return;if(!R.paused){R.acc=rclock();R.paused=true;R.mr.pause();$("#pauseBtn").textContent="متابعة"}else{R.t0=performance.now();R.paused=false;R.mr.resume();$("#pauseBtn").textContent="إيقاف مؤقت"}};
$("#muteBtn").onclick=()=>{const t=micStream&&micStream.getAudioTracks()[0];if(!t)return;t.enabled=!t.enabled;$("#muteBtn").textContent=t.enabled?"كتم":"إلغاء الكتم"};
$("#redoBtn").onclick=()=>{const b=$("#redoBtn");if(performance.now()-confirmT<3000){clearAudio();P.events=[];P.caps=[];recUI();note("حُذف التسجيل السابق. يمكنك البدء من جديد.");b.textContent="إعادة التسجيل"}else{confirmT=performance.now();b.textContent="اضغط مرة أخرى للتأكيد";setTimeout(()=>b.textContent="إعادة التسجيل",3000)}};
setInterval(()=>{if(R.on)$("#timer").textContent=fmt(rclock())},200);

/* ---------- المونتاج ---------- */
const tot=()=>P.segs.reduce((n,s)=>n+s.b-s.a,0);
function outToSrc(t){let a=0;for(const s of P.segs){const l=s.b-s.a;if(t<a+l)return s.a+(t-a);a+=l}const s=P.segs[P.segs.length-1];return s?s.b:0}
function cutRange(a,b){const o=[];for(const s of P.segs){if(b<=s.a||a>=s.b){o.push(s);continue}if(a>s.a)o.push({a:s.a,b:a});if(b<s.b)o.push({a:b,b:s.b})}P.segs=o.filter(s=>s.b-s.a>.05);renderSegs();drawWave();updateExportState()}
function splitAt(t){P.segs=P.segs.flatMap(s=>t>s.a+.05&&t<s.b-.05?[{a:s.a,b:t},{a:t,b:s.b}]:[s]);renderSegs()}
$("#trimS").onclick=()=>cutRange(0,pv.ph);$("#trimE").onclick=()=>cutRange(pv.ph,P.dur);$("#splitAt").onclick=()=>splitAt(pv.ph);
function renderSegs(){const box=$("#segList");box.textContent="";
 P.segs.forEach((s,i)=>{const r=document.createElement("div");r.className="item";const n=document.createElement("span");n.textContent=AR(i+1);
  const mk=(k)=>{const x=document.createElement("input");x.type="number";x.step="0.1";x.min="0";x.max=String(P.dur.toFixed(1));x.value=s[k].toFixed(1);x.setAttribute("aria-label",k==="a"?"بداية":"نهاية");x.onchange=()=>{const v=Math.max(0,Math.min(P.dur,+x.value||0));if(k==="a"&&v<s.b-.05)s.a=v;if(k==="b"&&v>s.a+.05)s.b=v;x.value=s[k].toFixed(1);drawWave();updateExportState()};return x};
  const d=document.createElement("button");d.type="button";d.className="btn sm";d.textContent="حذف";d.onclick=()=>{P.segs.splice(i,1);renderSegs();drawWave();updateExportState()};r.append(n,mk("a"),mk("b"),d);box.appendChild(r)});
 if(P.buf){const b=document.createElement("button");b.type="button";b.className="btn sm";b.textContent="استعادة التسجيل كاملًا";b.onclick=()=>{P.segs=[{a:0,b:P.dur}];renderSegs();drawWave();updateExportState()};box.appendChild(b)}
 $("#phInfo").textContent=P.buf?"المؤشر "+fmt(pv.ph)+" · المدة بعد القص "+fmt(tot()):"لا يوجد تسجيل بعد"}
const wv=$("#wave"),wx=wv.getContext("2d");
function drawWave(){const W=wv.width,H=wv.height,cs=getComputedStyle(document.documentElement);wx.clearRect(0,0,W,H);if(!P.peaks.length||!P.dur)return;
 P.peaks.forEach((p,i)=>{const t=i/P.peaks.length*P.dur,kept=P.segs.some(s=>t>=s.a&&t<s.b);wx.fillStyle=kept?cs.getPropertyValue("--accent"):cs.getPropertyValue("--line");const h=Math.max(2,p*H*.95);wx.fillRect(i,(H-h)/2,1,h)});
 const x=pv.ph/P.dur*W;wx.fillStyle=cs.getPropertyValue("--gold");wx.fillRect(x-1,0,3,H)}
function seekFrom(e){if(!P.dur)return;const r=wv.getBoundingClientRect();pv.ph=Math.max(0,Math.min(P.dur,(e.clientX-r.left)/r.width*P.dur));if(pv.playing)pv.audio.currentTime=pv.ph;else pv.scrub=pv.ph;drawWave();renderPhInfo()}
const renderPhInfo=()=>{$("#phInfo").textContent="المؤشر "+fmt(pv.ph)+" · المدة بعد القص "+fmt(tot())};
let seeking=false;wv.onpointerdown=e=>{seeking=true;wv.setPointerCapture(e.pointerId);seekFrom(e)};wv.onpointermove=e=>{if(seeking)seekFrom(e)};wv.onpointerup=()=>seeking=false;
function playPreview(cb){if(!P.buf||!P.segs.length)return;pv.endCb=cb||null;pv.scrub=null;const a=pv.audio;a.volume=P.voiceVol;
 const inside=P.segs.some(s=>pv.ph>=s.a&&pv.ph<s.b-.05);a.currentTime=inside?pv.ph:P.segs[0].a;pv.playing=true;a.play().catch(()=>stopPreview());$("#playBtn").textContent="إيقاف المعاينة"}
function stopPreview(fin){if(!pv.playing)return;pv.audio.pause();pv.playing=false;$("#playBtn").textContent="تشغيل المعاينة";
 if(fin){pv.ph=P.segs[0]?P.segs[0].a:0;drawWave()}const cb=pv.endCb;pv.endCb=null;if(fin&&cb)cb()}
setInterval(()=>{if(!pv.playing)return;const a=pv.audio,t=a.currentTime;if(P.segs.some(s=>t>=s.a&&t<s.b-.03)){pv.ph=t;if(!seeking)drawWave();renderPhInfo();return}
 const nx=P.segs.find(s=>s.a>t);if(nx&&!a.ended)a.currentTime=nx.a;else stopPreview(true)},60);
pv.audio.onended=()=>stopPreview(true);
$("#playBtn").onclick=()=>pv.playing?stopPreview():playPreview();
$("#voiceVol").oninput=e=>{P.voiceVol=+e.target.value;pv.audio.volume=P.voiceVol};$("#musicVol").oninput=e=>P.musicVol=+e.target.value;$("#duck").onchange=e=>P.duck=e.target.checked;
async function setMusic(blob,name){try{P.musicBuf=await decode(blob);P.musicBlob=blob;P.musicName=name||"";$("#musicName").textContent=P.musicName}catch(e){P.musicBuf=null;$("#musicName").textContent="تعذر قراءة ملف الصوت"}}
$("#musicIn").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f)await setMusic(f,f.name.slice(0,24))};
async function setLogo(b){P.logoBlob=b;try{P.logo=await createImageBitmap(b)}catch(e){P.logo=null}}
$("#logoIn").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f)await setLogo(f)};
$("#logoDel").onclick=()=>{P.logo=null;P.logoBlob=null};
$("#logoSize").oninput=e=>P.logoSize=+e.target.value;$("#logoOp").oninput=e=>P.logoOp=+e.target.value;
(()=>{const box=$("#logoPos"),map={0:"tl",2:"tr",4:"c",6:"bl",8:"br"};for(let i=0;i<9;i++){if(map[i]){const b=document.createElement("button");b.type="button";b.className="btn sm";b.textContent=["◤","","◥","","●","","◣","","◢"][i];b.setAttribute("aria-label","موضع الشعار");b.onclick=()=>{P.logoPos=map[i];$$("#logoPos .btn").forEach(x=>x.classList.toggle("on",x===b))};if(map[i]==="br")b.classList.add("on");box.appendChild(b)}else box.appendChild(document.createElement("span"))}})();

/* ---------- الترجمة ---------- */
function renderCaps(){const box=$("#capList");box.textContent="";P.caps.sort((a,b)=>a.s-b.s);
 P.caps.forEach((c,i)=>{const r=document.createElement("div");r.className="cap";
  const num=k=>{const x=document.createElement("input");x.type="number";x.step="0.1";x.min="0";x.value=c[k].toFixed(1);x.setAttribute("aria-label",k==="s"?"بداية":"نهاية");x.oninput=()=>c[k]=+x.value||0;return x};
  const t=document.createElement("input");t.type="text";t.dir="rtl";t.value=c.x;t.setAttribute("aria-label","نص الترجمة");t.oninput=()=>c.x=t.value;
  const d=document.createElement("button");d.type="button";d.className="btn sm";d.textContent="حذف";d.onclick=()=>{P.caps.splice(i,1);renderCaps()};r.append(num("s"),num("e"),t,d);box.appendChild(r)})}
$("#capAdd").onclick=()=>{P.caps.push({s:pv.ph,e:pv.ph+3,x:""});renderCaps()};$("#capClear").onclick=()=>{P.caps=[];renderCaps()};
$("#capStyle").onchange=e=>P.capStyle=e.target.value;$("#capSize").oninput=e=>P.capSize=+e.target.value;
function updateExportState(){const ok=!!(P.buf&&P.segs.length);$("#expBtn").disabled=!ok;$("#playBtn").disabled=!ok;$("#redoBtn").disabled=R.on||!P.buf;
 $("#expNote").textContent=ok?"المدة بعد القص "+fmt(tot())+". جاهز للتصدير.":"سجّل شرحًا أولًا ليصبح التصدير متاحًا.";if(P.buf)renderPhInfo()}
/* ---------- المصحف المدمج ---------- */
const Q={d:null,flat:[],nt:null,sel:[],p:null};
const nrm=s=>s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,"").replace(/[ٱأإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/\s+/g," ").trim();
async function initMushaf(){if(Q.d)return;if(!Q.p)Q.p=fetch("quran.json").then(r=>{if(!r.ok)throw new Error("http");return r.json()});
 try{Q.d=await Q.p}catch(e){Q.p=null;$("#qState").textContent="تعذر تحميل بيانات المصحف. تأكد من الاتصال ثم أعد فتح التبويب.";return}
 Q.d.s.forEach((s,i)=>s[1].forEach((t,j)=>Q.flat.push({s:i,a:j+1,t,k:Q.flat.length})));
 $("#qSurah").innerHTML="";Q.d.s.forEach((s,i)=>{const o=document.createElement("option");o.value=i;o.textContent=AR(i+1)+". "+s[0];$("#qSurah").appendChild(o)});
 $("#qState").textContent="المصحف جاهز: "+AR(Q.d.s.length)+" سورة، "+AR(Q.flat.length)+" آية، "+AR(Q.d.p.length)+" صفحة.";qMode();qPick()}
function qMode(){const m=$("#qMode").value;$("#qSurahF").hidden=false;$("#qSurahF label").textContent=m==="page"?"اذهب إلى سورة":"السورة";$("#qRangeF").hidden=m!=="range";$("#qPageF").hidden=m!=="page"}
function qPick(){if(!Q.d)return;const m=$("#qMode").value;let items=[],lbl="";
 if(m==="page"){const p=Math.max(1,Math.min(604,+$("#qPage").value||1)),a=Q.d.p[p-1],b=(Q.d.p[p]||Q.flat.length+1)-1;items=Q.flat.slice(a-1,b);lbl="صفحة "+AR(p)+" · "+[...new Set(items.map(x=>x.s))].map(s=>"سورة "+Q.d.s[s][0]).join("، ")}
 else{const si=+$("#qSurah").value||0,n=Q.d.s[si][1].length;$("#qFrom").max=$("#qTo").max=n;let f=Math.max(1,Math.min(n,+$("#qFrom").value||1)),t=Math.max(1,Math.min(n,+$("#qTo").value||f));if(t<f)t=f;
  if(m==="surah"){f=1;t=n}items=Q.flat.filter(x=>x.s===si&&x.a>=f&&x.a<=t);lbl="سورة "+Q.d.s[si][0]+" "+AR(f)+"-"+AR(t)}
 Q.sel=items;const box=$("#qPrev");box.textContent="";
 items.slice(0,60).forEach(x=>{if(x.a===1){const h=document.createElement("div");h.className="qv";h.style.cssText="font-weight:700;color:var(--accent);text-align:center";h.textContent="سورة "+Q.d.s[x.s][0];box.appendChild(h)}const d=document.createElement("div");d.className="qv";d.dir="rtl";d.textContent=x.t+" \uFD3F"+AR(x.a)+"\uFD3E";box.appendChild(d)});
 $("#qMsg").textContent=items.length?lbl+" · "+AR(items.length)+" آية"+(items.length>60?" (المعاينة لأول ٦٠ آية، والإدراج يشمل الكل)":""):"لا توجد آيات"}
["qMode"].forEach(id=>$("#"+id).onchange=()=>{qMode();qPick()});
["qSurah","qFrom","qTo","qPage"].forEach(id=>$("#"+id).oninput=qPick);
$("#qSurah").onchange=()=>{$("#qFrom").value=1;$("#qTo").value=1;if($("#qMode").value==="page"){const id=Q.flat.findIndex(x=>x.s===+$("#qSurah").value&&x.a===1)+1;$("#qPage").value=bis(Q.d.p,id)+1}qPick()};
$("#qPrevPg").onclick=()=>{$("#qPage").value=Math.max(1,(+$("#qPage").value||1)-1);qPick()};
$("#qNextPg").onclick=()=>{$("#qPage").value=Math.min(604,(+$("#qPage").value||1)+1);qPick()};
function qShow(){if(!Q.sel.length)return;if(R.on){$("#qMsg").textContent="أوقف التسجيل أولًا لتغيير الآيات المعروضة.";return}
 P.ayahs=Q.sel.map(x=>({t:x.t,n:x.a,k:x.k}));L.hl=[];L.strokes=[];L.page=0;pv.scrub=null;refreshPages();$("#qMsg").textContent="تُعرض الآن "+AR(Q.sel.length)+" آية. المس آية لتظليلها."}
$("#qShow").onclick=qShow;
let qT=0;$("#qSearch").oninput=e=>{clearTimeout(qT);qT=setTimeout(()=>{const box=$("#qResults");box.textContent="";const q=nrm(e.target.value);if(!Q.d||q.length<2)return;
 if(!Q.nt)Q.nt=Q.flat.map(x=>nrm(x.t));let n=0;
 for(let i=0;i<Q.flat.length&&n<30;i++){if(!Q.nt[i].includes(q))continue;n++;const x=Q.flat[i],b=document.createElement("button");b.type="button";b.className="qr";b.dir="rtl";b.textContent="["+Q.d.s[x.s][0]+" "+AR(x.a)+"] "+x.t;
  b.onclick=()=>{$("#qMode").value="range";qMode();$("#qSurah").value=x.s;$("#qFrom").value=x.a;$("#qTo").value=x.a;qPick()};box.appendChild(b)}
 if(!n)box.textContent="لا نتائج."},250)};
/* ---------- عرض الصفحة كصفحة مصحف ---------- */
const MF='"KFGQPC Hafs","Amiri Quran",serif',MK=100000;
let MD=null,MDp=null,mfv=0;const mcache=new Map();
function bis(a,x){let lo=0,hi=a.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(a[m]<=x){r=m;lo=m+1}else hi=m-1}return r}
function loadMD(){if(MDp)return MDp;MDp=(async()=>{try{
 const[r,fr]=await Promise.all([fetch("mushaf.json"),fetch("UthmanicHafs.ttf")]);if(!r.ok)throw 0;const d=await r.json();
 try{if(fr.ok){const f=new FontFace("KFGQPC Hafs",await fr.arrayBuffer());await f.load();document.fonts.add(f)}}catch(e){}
 const nW=d.w.length,nA=d.ay.length;d.hzs=new Set(d.hz);d.wk=new Uint16Array(nW);d.last=new Int32Array(nA);d.isEnd=new Uint8Array(nW);d.an=new Uint16Array(nA);
 let ps=-1,c=0;for(let k=0;k<nA;k++){const s=d.ay[k],e=(k+1<nA?d.ay[k+1]:nW);for(let i=s;i<e;i++)d.wk[i]=k;d.last[k]=e-1;d.isEnd[e-1]=1;const su=bis(d.su,s);if(su!==ps){ps=su;c=0}d.an[k]=++c}
 MD=d;mfv++;mcache.clear();return true}catch(e){MDp=null;return false}})();return MDp}
function mtoks(d,a,e){const t=[];for(let i=a;i<e;i++){const k=d.wk[i];if(d.hzs.has(i))t.push({t:"۞",k});t.push({t:d.w[i],k});if(d.isEnd[i])t.push({t:"\u06DD"+AR(d.an[k]),k,end:1})}return t}
function mlayout(ctx,n,W,H,m){const key=n+"|"+W+"|"+H+"|"+mfv+"|"+capBand(W,H),hit=mcache.get(key);if(hit)return hit;
 const d=MD,a=d.pg[n-1],b=n<d.pg.length?d.pg[n]:d.w.length,slots=n<=2?8:15,items=[];
 let j=0;while(j<d.ln.length&&d.ln[j]<a)j++;
 for(;j<d.ln.length&&d.ln[j]<b;j++){const s=d.ln[j],e=Math.min(j+1<d.ln.length?d.ln[j+1]:d.w.length,b),si=bis(d.su,s);
  if(d.su[si]===s){items.push({t:"ban",s:si});if(d.bm[si]&&si!==0)items.push({t:"bsm"})}items.push({t:"line",toks:mtoks(d,s,e)})}
 const mm=m*1.2,ts=H*.045,top=mm+ts,hgt=H-2*mm-2*ts-capBand(W,H),bw=Math.min(W-2*mm,hgt*.72),bx=(W-bw)/2,pad=bw*.04,iw=bw-2*pad,rowH=hgt/Math.max(slots,items.length);
 ctx.direction="rtl";ctx.font="100px "+MF;let w100=1;
 for(const it of items)if(it.t==="line"){let s=0;for(const k of it.toks)s+=ctx.measureText(k.t).width;w100=Math.max(w100,s+(it.toks.length-1)*22)}
 const fs=Math.min(rowH*.6,100*iw/w100*.985);ctx.font=fs+"px "+MF;
 for(const it of items)if(it.t==="line"){let s=0;for(const k of it.toks){k.w=ctx.measureText(k.t).width;s+=k.w}const n2=it.toks.length,g0=fs*.22;
  const just=n2>1&&s+(n2-1)*g0>=iw*.72,gap=just?(iw-s)/(n2-1):g0,tw=s+(n2-1)*gap;let x=bx+pad+iw-(just?0:(iw-tw)/2);
  for(const k of it.toks){k.x=x;x-=k.w+gap}it.gap=gap}
 const o={items,top,hgt,bx,bw,pad,iw,rowH,fs,mm,ts,a};mcache.set(key,o);return o}
function drawMushaf(ctx,W,H,pg,S,th,m,hs){
 if(!MD){loadMD();ctx.fillStyle=th.fg;ctx.font=Math.round(H*.04)+"px "+UF;ctx.direction="rtl";ctx.textAlign="center";ctx.fillText("جارٍ تحميل صفحة المصحف...",W/2,H/2);return}
 const n=pg.n,L0=mlayout(ctx,n,W,H,m),{items,top,hgt,bx,bw,pad,rowH,fs,mm,ts,a}=L0;
 if(P.bg){ctx.fillStyle=th.bg;rr(ctx,bx-ts*.4,mm*.6,bw+ts*.8,top+hgt+ts+ts*.4-mm*.6,14);ctx.fill()}
 ctx.strokeStyle=th.line;ctx.lineWidth=2;ctx.strokeRect(bx,top,bw,hgt);ctx.lineWidth=1;ctx.strokeRect(bx+4,top+4,bw-8,hgt-8);
 const hf=Math.max(12,Math.min(ts*.7,bw*.05));ctx.font=hf+"px "+UF;ctx.fillStyle=th.fg;ctx.direction="rtl";ctx.textBaseline="alphabetic";
 ctx.textAlign="right";ctx.fillText("الجزء "+AR(bis(MD.jz,a)+1),bx+bw,mm+ts*.72);const s1=bis(MD.su,a),s2=bis(MD.su,Math.max(a,(n<MD.pg.length?MD.pg[n]:MD.w.length)-1));ctx.textAlign="left";ctx.fillText("سورة "+(s1===s2?MD.sn[s1]:MD.sn[s1]+" - "+MD.sn[s2]),bx,mm+ts*.72);
 ctx.textAlign="center";ctx.fillText(AR(n),W/2,top+hgt+ts*.8);
 items.forEach((it,r)=>{const y=top+r*rowH,cy=y+rowH/2+fs*.28;ctx.textAlign="center";ctx.direction="rtl";
  if(it.t==="ban"){ctx.fillStyle=th.line;ctx.globalAlpha=.16;rr(ctx,bx+pad*.4,y+rowH*.1,bw-pad*.8,rowH*.8,rowH*.18);ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=th.line;ctx.lineWidth=2;rr(ctx,bx+pad*.4,y+rowH*.1,bw-pad*.8,rowH*.8,rowH*.18);ctx.stroke();
   ctx.font=fs*1.05+"px "+MF;ctx.fillStyle=th.fg;ctx.fillText("سُورَةُ "+MD.sn[it.s],W/2,cy);return}
  if(it.t==="bsm"){ctx.font=fs+"px "+MF;ctx.fillStyle=th.fg;ctx.fillText("بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ",W/2,cy);return}
  ctx.font=fs+"px "+MF;const g=it.gap;let i=0;const T=it.toks;
  while(i<T.length){let j=i;while(j+1<T.length&&T[j+1].k===T[i].k)j++;const k=T[i].k,x1=T[i].x+g/2,x0=T[j].x-T[j].w-g/2;
   if(S.hl.includes(MK+k)){ctx.globalAlpha=.55;ctx.fillStyle=P.hl;rr(ctx,x0,y+rowH*.04,x1-x0,rowH*.92,10);ctx.fill();ctx.globalAlpha=1}
   if(hs)hs.push({i:MK+k,x:x0,y,w:x1-x0,h:rowH});i=j+1}
  ctx.textAlign="right";for(const k of T){ctx.fillStyle=k.end?th.line:th.fg;ctx.fillText(k.t,k.x,cy)}})}
function qMushaf(){if(!Q.d)return;let p;if($("#qMode").value==="page")p=Math.max(1,Math.min(604,+$("#qPage").value||1));else{if(!Q.sel.length)return;p=bis(Q.d.p,Q.sel[0].k+1)+1;$("#qPage").value=p}
 loadMD();if(!R.on)P.ayahs=[];const idx=(P.ayahs.length?Math.ceil(P.ayahs.length/P.per):0)+p-1;
 if(R.on)goPage(idx);else{L.hl=[];L.strokes=[];L.page=idx;pv.scrub=null;refreshPages()}
 $("#qMsg").textContent="تُعرض الآن صفحة "+AR(p)+" بتقسيم أسطر المصحف. المس آية لتظليلها."}
$("#qMp1").onclick=qMushaf;
function noteFor(S){if(!MD)return null;for(let i=S.hl.length-1;i>=0;i--){const h=S.hl[i],k=h>=MK?h-MK:(P.ayahs[h]&&P.ayahs[h].k!=null?P.ayahs[h].k:-1);if(k>=0&&P.notes[k])return{k,t:P.notes[k]}}return null}
function drawNote(ctx,W,H,m,n,th){const bh=capBand(W,H);if(!bh)return;const x=W*.04,w=W*.92,y=H-m*1.2-bh+bh*.04,h=bh*.92;
 ctx.save();ctx.globalAlpha=1;ctx.fillStyle=th.bg;rr(ctx,x,y,w,h,12);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=th.line;rr(ctx,x,y,w,h,12);ctx.stroke();
 const s=bis(MD.su,MD.ay[n.k]),lab="سورة "+MD.sn[s]+" · الآية "+AR(MD.an[n.k]);ctx.direction="rtl";ctx.textBaseline="alphabetic";ctx.textAlign="right";
 const lf=Math.max(13,Math.min(W,H)*.032);ctx.font="700 "+lf+"px "+UF;ctx.fillStyle=th.line;ctx.fillText(lab,x+w-16,y+lf*1.25);
 const top=y+lf*1.7,avail=h-lf*1.7-10,maxW=w-32;let fs=Math.min(W,H)*.048,lh=fs*1.5,lines;
 const wrap=()=>{ctx.font='700 '+fs+'px "Amiri",serif';const o=[];let cur="";for(const wd of n.t.split(/\s+/)){const q=cur?cur+" "+wd:wd;if(cur&&ctx.measureText(q).width>maxW){o.push(cur);cur=wd}else cur=q}if(cur)o.push(cur);return o};
 lines=wrap();while(fs>14&&lines.length*lh>avail){fs-=2;lh=fs*1.5;lines=wrap()}
 ctx.fillStyle=th.fg;lines.slice(0,Math.max(1,Math.floor(avail/lh))).forEach((t,i)=>ctx.fillText(t,x+w-16,top+lh*(i+.8)));ctx.restore()}
/* ---------- شرح الآيات المكتوب ---------- */
let nDictOn=false,nWS=null;
const sFirst=s=>bis(MD.ay,MD.su[s]),sCount=s=>(s<113?sFirst(s+1):MD.ay.length)-sFirst(s);
const nMsg=s=>{$("#nMsg").textContent=s||""};
async function initNotes(){await loadMD();if(!MD){nMsg("تعذر تحميل بيانات المصحف");return}
 const sel=$("#nSurah");if(!sel.options.length){MD.sn.forEach((n,i)=>{const o=document.createElement("option");o.value=i;o.textContent=AR(i+1)+". "+n;sel.appendChild(o)})}
 nSync();renderNotes()}
function nKey(){const s=+$("#nSurah").value||0,n=Math.max(1,Math.min(sCount(s),+$("#nAyah").value||1));return sFirst(s)+n-1}
function nSync(){if(!MD)return;const s=+$("#nSurah").value||0;$("#nAyah").max=sCount(s);$("#nText").value=P.notes[nKey()]||""}
function nFromHl(silent){if(!MD)return;let k=-1;for(let i=L.hl.length-1;i>=0;i--){const h=L.hl[i],kk=h>=MK?h-MK:(P.ayahs[h]&&P.ayahs[h].k!=null?P.ayahs[h].k:-1);if(kk>=0){k=kk;break}}
 if(k<0){if(!silent)nMsg("ظلّل آية من صفحة المصحف على المنصة أولًا.");return}
 const s=bis(MD.su,MD.ay[k]);$("#nSurah").value=s;$("#nAyah").value=k-sFirst(s)+1;nSync();nMsg("")}
function renderNotes(){const box=$("#nList");box.textContent="";if(!MD)return;const ks=Object.keys(P.notes).map(Number).sort((a,b)=>a-b);
 if(!ks.length){box.textContent="لا توجد شروحات مكتوبة بعد.";return}
 for(const k of ks){const s=bis(MD.su,MD.ay[k]),b=document.createElement("button");b.type="button";b.className="qr";b.dir="rtl";
  b.textContent="["+MD.sn[s]+" "+AR(MD.an[k])+"] "+P.notes[k].slice(0,70);b.onclick=()=>{$("#nSurah").value=s;$("#nAyah").value=MD.an[k];nSync()};box.appendChild(b)}}
$("#nSurah").onchange=()=>{$("#nAyah").value=1;nSync()};$("#nAyah").oninput=nSync;$("#nFromHl").onclick=()=>nFromHl(false);
$("#nSave").onclick=()=>{if(!MD)return;const t=$("#nText").value.trim(),k=nKey();if(t)P.notes[k]=t;else delete P.notes[k];renderNotes();mcache.clear();nMsg(t?"تم الحفظ. ظلّل الآية لتظهر.":"حُذف الشرح.")};
$("#nDel").onclick=()=>{if(!MD)return;delete P.notes[nKey()];$("#nText").value="";renderNotes();mcache.clear();nMsg("حُذف الشرح.")};
function nAppend(t){const ta=$("#nText");ta.value=(ta.value+(/^\s/.test(t)||!ta.value?"":" ")+t).replace(/^\s+/,"")}
$("#nDict").onclick=()=>{const b=$("#nDict");
 if(nDictOn){nDictOn=false;b.textContent="إملاء بالصوت";if(DICT&&DICT.active())DICT.stop().catch(()=>{});if(nWS){try{nWS.stop()}catch(e){}nWS=null}return}
 if(DICT){nDictOn=true;b.textContent="إيقاف الإملاء";DICT.start({language:"ar"}).catch(e=>{nDictOn=false;b.textContent="إملاء بالصوت";nMsg("تعذر الإملاء ("+(e&&e.code||"خطأ")+")")});return}
 const C=window.SpeechRecognition||window.webkitSpeechRecognition;if(!C){nMsg("الإملاء غير مدعوم هنا. اكتب الشرح بالكيبورد.");return}
 const r=new C();r.lang="ar-SA";r.continuous=true;r.interimResults=false;r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)nAppend(e.results[i][0].transcript)};
 r.onerror=e=>nMsg("تعذر الإملاء: "+e.error);r.onend=()=>{if(nDictOn){try{r.start()}catch(x){}}};try{r.start();nWS=r;nDictOn=true;b.textContent="إيقاف الإملاء"}catch(x){nMsg("تعذر بدء الإملاء")}};
/* ---------- التصدير ---------- */
let busy=false,resultUrl="",resultBlob=null,resultName="";
const prog=(p,msg)=>{$("#expBar").style.width=Math.round(p*100)+"%";if(msg)$("#expNote").textContent=msg};
function showResult(blob,ext){resultBlob=blob;if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl=URL.createObjectURL(blob);resultName="ilm-yuntafa-bih-"+P.ratio.replace(":","x")+"."+ext;
 const v=$("#result");v.src=resultUrl;v.hidden=false;$("#dlBtn").hidden=false;prog(1,"اكتمل التصدير ("+(blob.size/1048576).toFixed(1)+" ميغابايت). صيغة "+ext.toUpperCase())}
async function mixAudio(total){const sr=48000,off=new OfflineAudioContext(2,Math.ceil(total*sr),sr);let o=0;
 for(const s of P.segs){const src=off.createBufferSource();src.buffer=P.buf;const g=off.createGain();g.gain.value=P.voiceVol;src.connect(g);g.connect(off.destination);src.start(o,s.a,s.b-s.a);o+=s.b-s.a}
 if(P.musicBuf&&P.musicVol>0){const ms=off.createBufferSource();ms.buffer=P.musicBuf;ms.loop=true;const g=off.createGain();g.gain.value=P.musicVol;ms.connect(g);g.connect(off.destination);ms.start(0);
  if(P.duck){const d=P.buf.getChannelData(0),r0=P.buf.sampleRate,win=Math.floor(r0*.1);let out=0,prev=null;
   for(const s of P.segs){for(let t=s.a;t<s.b;t+=.1){const i=Math.floor(t*r0);let e=0,n=0;for(let j=i;j<Math.min(i+win,d.length);j+=4){e+=d[j]*d[j];n++}const act=n>0&&Math.sqrt(e/n)>.015;
     if(act!==prev){g.gain.setTargetAtTime(act?P.musicVol*.2:P.musicVol,out+(t-s.a),.12);prev=act}}out+=s.b-s.a}}}
 return off.startRendering()}
async function exportMP4(){const[W,H]=DIM[P.ratio],fps=+$("#fps").value,total=tot();
 const wc=window.VideoEncoder&&window.AudioEncoder&&window.VideoFrame&&window.AudioData&&window.Mp4Muxer&&window.OfflineAudioContext;let vc=null;
 if(wc)for(const c of["avc1.640028","avc1.4d0028","avc1.42001f"]){try{if((await VideoEncoder.isConfigSupported({codec:c,width:W,height:H,bitrate:5e6,framerate:fps})).supported){vc=c;break}}catch(e){}}
 if(!vc)return exportWebm();
 let ac="mp4a.40.2",mc="aac";try{if(!(await AudioEncoder.isConfigSupported({codec:ac,sampleRate:48000,numberOfChannels:2,bitrate:128000})).supported){ac="opus";mc="opus"}}catch(e){ac="opus";mc="opus"}
 prog(0,"جارٍ تجهيز الصوت...");const mixed=await mixAudio(total);
 const mux=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:"avc",width:W,height:H,frameRate:fps},audio:{codec:mc,numberOfChannels:2,sampleRate:48000},fastStart:"in-memory"});
 let err=null;const venc=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:e=>err=e});venc.configure({codec:vc,width:W,height:H,bitrate:W*H>1e6?6e6:4e6,framerate:fps});
 const aenc=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error:e=>err=e});aenc.configure({codec:ac,sampleRate:48000,numberOfChannels:2,bitrate:128000});
 const c0=mixed.getChannelData(0),c1=mixed.getChannelData(1),N=mixed.length;
 for(let i=0;i<N;i+=9600){const n=Math.min(9600,N-i),data=new Float32Array(n*2);data.set(c0.subarray(i,i+n),0);data.set(c1.subarray(i,i+n),n);
  aenc.encode(new AudioData({format:"f32-planar",sampleRate:48000,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i/48000*1e6),data}));if(aenc.encodeQueueSize>20)await sleep(5)}
 await aenc.flush();
 const ec=document.createElement("canvas");ec.width=W;ec.height=H;const ex=ec.getContext("2d"),nF=Math.ceil(total*fps);
 for(let f=0;f<nF;f++){if(err)throw err;const t=outToSrc(f/fps);draw(ex,W,H,stateAt(P.events,t),t,{caps:true});
  const fr=new VideoFrame(ec,{timestamp:Math.round(f*1e6/fps),duration:Math.round(1e6/fps)});venc.encode(fr,{keyFrame:f%(fps*2)===0});fr.close();
  while(venc.encodeQueueSize>6)await sleep(4);if(f%6===0){prog(f/nF*.97,"جارٍ إنتاج الفيديو "+Math.round(f/nF*100)+"٪");await sleep(0)}}
 await venc.flush();if(err)throw err;mux.finalize();showResult(new Blob([mux.target.buffer],{type:"video/mp4"}),"mp4")}
async function exportWebm(){if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw new Error("المتصفح لا يدعم التصدير. جرّب Chrome أو Edge أو Safari حديث.");
 $("#expNote").textContent="هذا المتصفح لا يدعم ترميز MP4 المباشر، فسيُصدَّر WebM في الزمن الحقيقي. ابق في هذه الصفحة حتى ينتهي.";
 const[W,H]=DIM[P.ratio],ec=document.createElement("canvas");ec.width=W;ec.height=H;const ex=ec.getContext("2d"),a=new AC();await a.resume();
 const src=a.createMediaElementSource(pv.audio),dst=a.createMediaStreamDestination();src.connect(dst);const st=ec.captureStream(30);dst.stream.getAudioTracks().forEach(t=>st.addTrack(t));
 const mt=["video/webm;codecs=vp9,opus","video/webm"].find(m=>MediaRecorder.isTypeSupported(m)),mr=new MediaRecorder(st,mt?{mimeType:mt}:undefined),ch=[];mr.ondataavailable=e=>{if(e.data.size)ch.push(e.data)};
 const done=new Promise(r=>mr.onstop=r);let live=true;
 (function loop(){if(!live)return;const t=pv.audio.currentTime;draw(ex,W,H,stateAt(P.events,t),t,{caps:true});prog(Math.min(.98,t/P.dur));requestAnimationFrame(loop)})();
 mr.start(500);pv.ph=P.segs[0].a;playPreview(()=>{live=false;mr.stop()});await done;a.close&&a.close();showResult(new Blob(ch,{type:"video/webm"}),"webm")}
$("#expBtn").onclick=async()=>{if(busy||!P.buf||!P.segs.length)return;busy=true;$("#expBtn").disabled=true;stopPreview();await loadMD();$("#result").hidden=true;$("#dlBtn").hidden=true;
 try{await exportMP4()}catch(e){prog(0,"تعذر التصدير: "+(e&&e.message?e.message:e))}busy=false;updateExportState()};
$("#dlBtn").onclick=async()=>{if(!resultBlob)return;let d=null;try{d=window.claude&&await claude.use("downloads")}catch(e){}
 if(!d){const a=document.createElement("a");a.href=resultUrl;a.download=resultName;document.body.appendChild(a);a.click();a.remove();return}
 try{await d.save({filename:resultName,data:resultBlob})}catch(e){if(!e||e.code!=="declined")$("#expNote").textContent="تعذر الحفظ: "+(e&&e.message?e.message:"غير متاح")}};

/* ---------- البدء ---------- */
(async function init(){setRatio("16:9");syncControls();
 try{await Promise.all([document.fonts.load('40px "Amiri Quran"'),document.fonts.load("700 30px Cairo")])}catch(e){}
 $("#qMode").value="page";loadMD().then(initNotes);refreshPages();tab("mushaf");recUI();renderSegs();requestAnimationFrame(frame);listDrafts();
try{DICT=window.claude&&await claude.use("dictation");if(DICT){DICT.onPartial(({text})=>sttPartial(text));DICT.onFinal(({text})=>{sttFinal(text);if(nDictOn)nAppend(text)})}}catch(e){DICT=null}
 try{const pm=window.claude&&await claude.use("permissions");if(pm&&(await pm.state("microphone"))==="prompt")pm.request(["microphone","speech"])}catch(e){}})();
