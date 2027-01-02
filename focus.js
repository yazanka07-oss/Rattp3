'use strict';
// Focus Edition: presentation and workflows over the existing local v3 stores.
// No migration or deletion of legacy records is required.
const FOCUS_ARCHIVED=['habit','income','expense','bill','subscription','water','sleep','shop','book','client'];
const FOCUS_STUDY=['subject','lecture','exam','study'];
const fRead=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch(e){return fallback}};
const fWrite=(key,val)=>{try{localStorage.setItem(key,JSON.stringify(val));return true}catch(e){toast('تعذر حفظ التفضيل','error');return false}};
let fTaskMode=fRead('rattibFocusTaskMode','list'),fCapture='idea',fRestored=fRead('rattibFocusRestored',[]);
if(!['list','board','matrix'].includes(fTaskMode))fTaskMode='list';
if(!Array.isArray(fRestored))fRestored=[];
fRestored=fRestored.filter(k=>FOCUS_ARCHIVED.includes(k));
const fBtn=(a,label,extra='',cls='btn sm')=>`<button class="${cls}" data-a="${a}" ${extra}>${label}</button>`;
const fGo=(v,label,cls)=>fBtn('go',label,`data-v="${v}"`,cls);
const fProgress=(task,items)=>{const sub=items.filter(x=>x.type==='task'&&!x.arch&&x.par===task.id);return {total:sub.length,done:sub.filter(x=>x.st==='done').length,percent:sub.length?Math.round(sub.filter(x=>x.st==='done').length/sub.length*100):task.st==='done'?100:0}};
const fQuadrant=(x,date)=>{const urgent=!!x.due&&x.due<=date,important=x.pr==='h';return important?(urgent?0:1):(urgent?2:3)};
const fChecklistLines=body=>String(body||'').split('\n').map(line=>{const m=line.match(/^\s*[-*]?\s*\[([ xX])\]\s*(.*)$/);return {label:m?m[2]:line,checked:!!m&&m[1].toLowerCase()==='x',check:!!m}});
function fMakeChecklist(text){return text.split('\n').map(s=>/^\s*[-*]?\s*\[[ xX]\]/.test(s)?s:'- [ ] '+s.trim()).filter(s=>s.replace(/^\s*[-*]?\s*\[[ xX]\]\s*/,'').trim()).join('\n')}
function fToggleLine(body,i){const lines=String(body||'').split('\n');if(!fChecklistLines(body)[i]?.check)return body;lines[i]=lines[i].replace(/\[([ xX])\]/,(_,x)=>x===' '?'[x]':'[ ]');return lines.join('\n')}
const fRootTasks=()=>L('task').filter(x=>!x.par);
const fScope=()=>`<div class="workspace-bar"><label for="sp">المساحة</label><select id="sp"></select></div>`;
const fSection=(title,action,body)=>`<section class="focus-section"><div class="focus-section-head"><h2>${title}</h2>${action||''}</div>${body}</section>`;
const fEmpty=(s)=>`<div class="focus-empty">${s}</div>`;
function fTaskRows(){
 const range=S.f.tt||'',today=td(),all=fRootTasks().filter(hit).filter(x=>!S.f.cat||tags(x).includes(S.f.cat)).filter(x=>!S.f.pf||x.pr===S.f.pf).filter(x=>!S.f.fq||x.fq===S.f.fq);
 return all.filter(x=>range==='all'?true:range==='late'?late(x):range==='done'?x.st==='done':range==='pst'?x.st!=='done'&&pstd(x):range==='up'?x.st!=='done'&&!pstd(x)&&!tsetsToday(x,today):x.st!=='done'&&tsetsToday(x,today)).sort((a,b)=>pri(a)-pri(b)||(a.due||'9').localeCompare(b.due||'9')||b.created-a.created);
}
function fTaskCard(x,details=true){
 const p=fProgress(x,D),dn=x.st==='done',rm_=D.find(r=>r.id==='rm_'+x.id&&r.on!==0),id=esc(x.id);
 const meta=[x.pr?PR[x.pr]:'',x.due?dlab(x.due):'',ttime(x)?f12(ttime(x)):'',rm_?'تذكير '+f12(rm_.t):'',x.pj?pn(x.pj):'',x.fq?'↻ '+(Number(x.interval)>1?x.interval+' ':'')+FQ[x.fq]:''].filter(Boolean).map(esc).join(' · ');
 return `<article class="focus-task ${dn?'finished':''} ${late(x)?'overdue':''}"><div class="focus-task-main"><button class="chk ${dn?'on':''}" data-a="tg" data-id="${id}" aria-label="${dn?'إعادة فتح المهمة':'إنجاز المهمة'}">${dn?'✓':''}</button><button class="focus-task-text" data-a="edit" data-id="${id}"><strong>${esc(x.title||'مهمة')}</strong>${meta?`<small>${meta}</small>`:''}${p.total?`<div class="focus-task-progress"><span class="focus-track"><i style="width:${p.percent}%"></i></span><small>${p.done}/${p.total} · ${p.percent}%</small></div>`:''}</button><button class="ib" data-a="mn" data-id="${id}" aria-label="خيارات المهمة">${I('dots')}</button></div>${details&&p.total?`<details class="focus-sub"><summary>الخطوات (${p.done}/${p.total})</summary>${D.filter(y=>y.type==='task'&&!y.arch&&y.par===x.id).map(y=>`<div class="focus-sub-row"><button class="chk ${y.st==='done'?'on':''}" data-a="tg" data-id="${esc(y.id)}" aria-label="تبديل إنجاز الخطوة">${y.st==='done'?'✓':''}</button><button class="focus-task-text" data-a="edit" data-id="${esc(y.id)}">${esc(y.title)}</button><button class="ib" data-a="mn" data-id="${esc(y.id)}" aria-label="خيارات الخطوة">${I('dots')}</button></div>`).join('')}${fBtn('sub','+ خطوة',`data-id="${id}"`)}</details>`:''}${fTaskMode==='board'&&details?`<div class="focus-state-actions">${['new','doing','done'].filter(k=>k!==(x.st||'new')).map(k=>fBtn('focusState',ST[k],`data-id="${id}" data-v="${k}"`)).join('')}</div>`:''}${details?smartTaskControls(x):''}</article>`;
}
function fTaskView(){
 const modeBar=[['list','قائمة'],['board','لوحة'],['matrix','الأولويات']].map(([v,l])=>fBtn('focusMode',l,`data-v="${v}" aria-pressed="${fTaskMode===v}"`,`focus-seg ${fTaskMode===v?'active':''}`)).join('');
 const range=S.f.tt||'',lateCount=fRootTasks().filter(late).length;
 const filters=[['','اليوم'],['up','القادمة'],['all','الكل'],['late','متأخرة'],['pst','مؤجلة'],['done','مكتملة']].map(([k,l])=>fBtn('fl',l+(k==='late'&&lateCount?' '+lateCount:''),`data-k="tt" data-v="${k}" aria-pressed="${range===k}"`,`chip ${range===k?'on':''}`)).join('');
 return `<div class="focus-title"><h1>مهامي</h1>${fBtn('focusQuickTask',I('plus')+' مهمة','','btn p')}</div><div class="focus-links">${fGo('project',I('folder')+' المشاريع')}${fBtn('lifeGo','الأهداف','data-kind="goal"')}${fBtn('lifeGo','القوالب','data-kind="template"')}</div><div class="focus-segments">${modeBar}</div><div class="chips focus-filter">${filters}</div><input id="q" aria-label="بحث في المهام" placeholder="ابحث في مهامك…" value="${esc(S.q)}"><details class="focus-filters" ${S.f.cat||S.f.pf||S.f.fq?'open':''}><summary>التصنيفات والتصفية</summary>${ch('cat',{'':'كل التصنيفات','دراسة':'دراسة','عمل':'عمل','شخصي':'شخصي'})}${ch('pf',{'':'كل الأولويات',h:'عالية',m:'متوسطة',l:'منخفضة'})}${ch('fq',FF)}${fGo('studyLegacy','بيانات الدراسة والعمل السابقة')}</details>${range==='late'&&lateCount?fBtn('focusReschedule','جدولة المتأخرات الظاهرة للغد','','btn blk'):''}<div id="list" class="focus-task-results"></div>`;
}
function fTaskResults(){
 const rows=fTaskRows();
 if(fTaskMode==='board')return `<div class="focus-board">${['new','doing','done'].map(k=>{const a=rows.filter(x=>(x.st||'new')===k);return fSection(ST[k]+` <small>${a.length}</small>`,'',a.map(x=>fTaskCard(x)).join('')||fEmpty('لا مهام'))}).join('')}</div>`;
 if(fTaskMode==='matrix'){const a=rows.filter(x=>x.st!=='done');return `<div class="focus-matrix">${['مهم وعاجل','مهم وغير عاجل','عاجل وأقل أهمية','غير عاجل وأقل أهمية'].map((v,i)=>fSection(v,'',a.filter(x=>fQuadrant(x,td())===i).map(x=>fTaskCard(x,false)).join('')||fEmpty('فارغة'))).join('')}</div><p class="bd">العاجل: موعده اليوم أو متأخر. المهم: أولويته عالية.</p>`;}
 return rows.map(x=>fTaskCard(x)).join('')||fEmpty('لا مهام في هذا العرض.');
}
function fHomeProgress(){
 const planned=fRootTasks().filter(x=>x.due===td()),done=planned.filter(x=>x.st==='done').length,p=planned.length?Math.round(done/planned.length*100):0;
 return `<div class="daily-progress focus-hero"><div class="focus-hero-label">إنجاز مهام اليوم ${fGo('achievement','عرض الإنجاز','focus-hero-link')}</div><div class="focus-hero-count"><strong>${done} <small>من ${planned.length}</small></strong><b>${p}%</b></div><div class="focus-track"><i style="width:${p}%"></i></div></div>`;
}
function fHomeTasks(){
 const p=S.hp,rows=fRootTasks().filter(x=>x.st!=='done'&&!hhOn(x)&&(p.tasks==='all'||p.tasks==='late'&&late(x)||p.tasks==='today'&&tsetsToday(x,td()))).sort((a,b)=>pri(a)-pri(b)||(a.due||'9').localeCompare(b.due||'9'));
 return fSection(p.tasks==='today'?'أولويات اليوم':p.tasks==='late'?'المتأخرات':'المهام المفتوحة',fBtn('focusTaskScope','عرض الكل',`data-v=${p.tasks==='all'?'all':p.tasks==='late'?'late':'today'}`),rows.slice(0,p.limit).map(x=>fTaskCard(x,false)).join('')||fEmpty('يومك خالٍ من المهام في هذا العرض.'));
}
function fHomeRem(){
 const r=upc().filter(o=>!S.sp||o.x.sp===S.sp||D.some(x=>x.id===o.x.tk&&x.sp===S.sp))[0];
 return fSection('التذكير القادم',fGo('rem','الكل'),r?`<button class="focus-reminder" data-a="go" data-v="rem">${I('bell')}<span>${esc((D.find(x=>x.id===r.x.tk)||r.x).title)}<small>${esc(rel(r.f))}</small></span></button>`:fEmpty('لا تذكيرات قادمة.'));
}
function fHome(){
 const h=new Date().getHours(),g=h<12?'صباح الخير':'مساء الخير';
 const windows=S.hs.filter(r=>r[1]).map(([k])=>`<div data-home="${k}">${HB[k]()}</div>`),actions=`<div class="focus-capture-actions"><button data-a="focusQuickTask">${I('plus')}<strong>أضف مهمة</strong></button><button data-a="focusWrite">${I('zap')}<strong>فرّغ أفكارك</strong></button></div>`;
 const wins=S.hs.find(r=>r[1])?.[0]==='progress'?windows.slice(0,1).join('')+actions+windows.slice(1).join(''):actions+windows.join('');
 return `<div class="focus-title home-head"><div><h1>${g}</h1><p>${new Date().toLocaleDateString('ar',{weekday:'long',day:'numeric',month:'long'})}</p></div><button class="ib" data-a="hcz" aria-label="تخصيص الرئيسية">${I('edit')}</button></div>${S.sp?fScope():''}<div class="home-windows">${wins}</div>`;
}
function fIdeaCard(x){
 if(['audio','draw'].includes(x.type))return card(x,1);
 const id=esc(x.id),lines=fChecklistLines(x.body),has=!!x.list||lines.some(l=>l.check);
 const content=has?lines.map((l,i)=>l.check?`<button class="focus-checkline ${l.checked?'checked':''}" data-a="focusCheck" data-id="${id}" data-n="${i}"><span>${l.checked?'✓':'○'}</span><span>${esc(l.label)}</span></button>`:`<div class="bd">${esc(l.label)}</div>`).join(''):`<div class="focus-idea-body">${esc(x.body||'')}</div>`;
 return `<article class="focus-idea"><div class="focus-section-head"><button class="focus-task-text" data-a="edit" data-id="${id}"><strong>${esc(x.title|| (x.type==='idea'?'فكرة':'ملاحظة'))}</strong><small>${fd(x.created)}${x.pin?' · مثبتة':''}</small></button><button class="ib" data-a="mn" data-id="${id}" aria-label="خيارات">${I('dots')}</button></div>${content}<div class="focus-idea-actions">${fBtn('focusIdeaTask','مهمة',`data-id="${id}"`)}${fBtn('focusIdeaReminder','تذكير',`data-id="${id}"`)}${x.inb?fBtn('ok','تم الترتيب',`data-id="${id}"`):''}${fBtn('arch','أرشفة',`data-id="${id}"`)}</div></article>`;
}
function fBook(){
 return `<div class="focus-title"><div><h1>التفريغ</h1><p>اكتب الآن، ورتّب الأفكار لاحقاً.</p></div><button class="ib" data-a="go" data-v="search" aria-label="البحث">${I('search')}</button></div><section class="focus-editor"><label for="hq" class="sr-only">كتابة أفكارك</label><textarea id="hq" rows="4" placeholder="شو عم يدور ببالك؟"></textarea><div class="focus-editor-bar"><div class="focus-segments">${[['idea','فكرة'],['note','ملاحظة'],['list','قائمة']].map(([k,l])=>fBtn('focusCapture',l,`data-v="${k}" aria-pressed="${fCapture===k}"`,`focus-seg ${fCapture===k?'active':''}`)).join('')}</div><button class="ib" data-a="rec" aria-label="تسجيل صوتي">${I('mic')}</button><button class="btn p" data-a="hsend">حفظ</button></div></section><input id="q" placeholder="ابحث في أفكارك…" aria-label="بحث في التفريغ" value="${esc(S.q)}">${ch('bt',{'':'الكل',inbox:'غير مرتبة',idea:'أفكار',note:'ملاحظات',list:'قوائم',audio:'صوت'})}<div id="list"></div><details class="focus-filters" ${S.f.bt==='draw'?'open':''}><summary>أدوات إضافية وأرشيف</summary><div class="focus-links">${fGo('archive','الأرشيف')}${fBtn('add','ملاحظة بعنوان','data-t="note"')}${fGo('audio','استيراد تسجيل')}${fGo('draw','رسم وكتابة يدوية')}${fBtn('fl','الرسومات','data-k="bt" data-v="draw"')}${fBtn('lifeGo','اليوميات السابقة','data-kind="journal"')}</div></details>`;
}
function fBookResults(){
 const k=S.f.bt||'',rows=D.filter(x=>!x.arch&&sp_(x)&&hit(x)&&['idea','note','audio','draw'].includes(x.type)&&(k==='inbox'?!!x.inb:k==='list'?!!x.list||fChecklistLines(x.body).some(l=>l.check):k?x.type===k:x.type!=='draw')).sort(srt);
 const journals=(!k||k==='note')?lifeRecords('journal').filter(x=>!S.q||qws().every(r=>r.test(x.title+' '+(x.notes||'')))):[];
 return rows.map(fIdeaCard).join('')+journals.map(x=>`<article class="focus-idea"><strong>${esc(x.title)}</strong><p class="focus-idea-body">${esc(x.notes||'')}</p>${fBtn('lifeEdit','فتح اليومية',`data-id="${esc(x.id)}"`)}</article>`).join('')||fEmpty('مساحة أفكارك فارغة.');
}
function fToolArchive(){
 return `<div class="focus-title"><div><h1>أرشيف الأدوات</h1><p>الأدوات القديمة وبياناتها محفوظة. الاستعادة تتيحها في الإعدادات فقط.</p></div></div><div class="focus-settings-list">${FOCUS_ARCHIVED.map(k=>{const active=fRestored.includes(k),n=Life.filter(x=>x.kind===k).length;return `<div class="focus-setting-row"><div><strong>${LIFE_LABEL[k]}</strong><small>${n} سجل · ${active?'مستعادة':'مؤرشفة كأداة'}</small></div>${fBtn('lifeGo','فتح',`data-kind="${k}"`)}${fBtn('focusRestoreTool',active?'إخفاء':'استعادة',`data-kind="${k}"`)}</div>`}).join('')}</div>`;
}
function fSettings(){
 return `<div class="focus-title"><h1>الإعدادات</h1></div>${fScope()}<div class="focus-settings-list">${fBtn('hcz',I('edit')+' تخصيص الرئيسية','','focus-setting-button')}${fBtn('th',I('moon')+' تغيير المظهر','','focus-setting-button')}${fGo('space','إدارة المساحات','focus-setting-button')}${fGo('rem','التذكيرات','focus-setting-button')}${fGo('toolArchive','أرشيف الأدوات القديمة','focus-setting-button')}${fGo('archive','العناصر المؤرشفة','focus-setting-button')}${fGo('trash','سلة المحذوفات','focus-setting-button')}${fGo('backup','النسخ الاحتياطي والاستعادة','focus-setting-button')}</div>${fRestored.length?fSection('الأدوات المستعادة','',`<div class="focus-links">${fRestored.map(k=>fBtn('lifeGo',LIFE_LABEL[k],`data-kind="${k}"`)).join('')}</div>`):''}<p class="bd">رتّب · V4.5</p>`;
}
function fAchievement(){
 const rows=fRootTasks(),t=td(),start=wkStart(t),end=addD(start,6),week=rows.filter(x=>x.due>=start&&x.due<=end),cnt=a=>a.filter(x=>x.st==='done').length;
 return `<div class="focus-title"><h1>إنجازي</h1></div>${fHomeProgress()}${fSection('مهام الأسبوع حسب موعدها','',`<div class="focus-metrics"><div><strong>${cnt(week)} / ${week.length}</strong><small>المهام المكتملة</small></div><div><strong>${rows.filter(late).length}</strong><small>المتأخرة</small></div></div>`)}${fSection('تقدم المشاريع',fGo('project','عرض الكل'),L('project').map(x=>`<button class="focus-project" data-a="open" data-id="${esc(x.id)}"><strong>${esc(x.title)}</strong><span class="focus-track"><i style="width:${prog(x)}%"></i></span><small>${prog(x)}%</small></button>`).join('')||fEmpty('لا مشاريع بعد.'))}${fBtn('lifeGo','مراجعة اليوم والأسبوع','data-kind="review"','btn blk')}`;
}
function installFocus(){
 IC.chart='<path d="M3 3v18h18M8 16v-5M13 16V7M18 16v-9"/>';IC.gear='<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>';
 NV.splice(0,NV.length,['home','اليوم','home'],['task','المهام','task'],['book','التفريغ','book'],['cal','التخطيط','cal'],['achievement','إنجازي','chart']);
 Object.assign(NVMAP,{pd:'task',project:'task',studyLegacy:'task',inbox:'book',draw:'book',audio:'book',rem:'home',planner:'cal',life:'cal',toolArchive:'',more:''});
 const oldCal=V.cal,oldProject=V.project,oldPd=V.pd,oldPlus=H.plus,oldHsend=H.hsend;
 HB.progress=fHomeProgress;HB.today=fHomeTasks;HB.reminders=fHomeRem;
 // Retain actual preferences; defaults emphasize progress and reminders.
 HSD.splice(0,HSD.length,['progress',1],['today',1],['reminders',1],['appointments',1],['projects',0],['notes',0],['inbox',0],['week',0]);
 V.home=fHome;V.task=fTaskView;LS.task=fTaskResults;V.book=fBook;LS.book=fBookResults;V.more=fSettings;V.toolArchive=fToolArchive;V.achievement=fAchievement;
 V.cal=()=>`<div class="focus-title"><h1>التخطيط</h1></div><div class="focus-links">${fBtn('lifeGo','التركيز','data-kind="focus"')}${fBtn('lifeGo','توزيع الوقت','data-kind="block"')}${fGo('planner','خطة الأسبوع')}</div>`+oldCal();
 V.project=()=>`<div class="focus-title"><h1>المشاريع</h1></div><div class="focus-links">${fBtn('lifeGo','الأهداف المرتبطة','data-kind="goal"')}${fBtn('lifeGo','القوالب','data-kind="template"')}</div>`+oldProject();
 V.pd=()=>oldPd()+fSection('الأهداف المرتبطة',fBtn('lifeGo','إدارة الأهداف','data-kind="goal"'),Life.filter(x=>x.kind==='goal'&&x.link===S.pid&&!x.arch).map(lifeRow).join('')||fEmpty('يمكن ربط هدف بهذا المشروع من صفحة الأهداف.'));
 V.studyLegacy=()=>`<div class="focus-title"><h1>بيانات الدراسة السابقة</h1></div><p class="bd">المهام الجديدة تُصنَّف بوسم دراسة أو عمل، وهذه أدوات السجل القديم محفوظة.</p><div class="focus-links">${FOCUS_STUDY.map(k=>fBtn('lifeGo',LIFE_LABEL[k],`data-kind="${k}"`)).join('')}</div>`;
 Object.assign(H,{
  focusQuickTask:()=>H.qk({noDraft:true}),
  focusTaskScope:d=>{H.go({v:'task'});S.f.tt=d.v==='all'?'all':d.v==='late'?'late':'';render()},
  focusWrite:()=>{H.go({v:'book'});setTimeout(()=>$('#hq')?.focus(),30)},
  focusMode:d=>{if(!['list','board','matrix'].includes(d.v))return;fTaskMode=d.v;fWrite('rattibFocusTaskMode',d.v);if(d.v==='board'||d.v==='matrix')S.f.tt='all';render()},
  focusState:async d=>{const x=D.find(y=>y.id===d.id&&y.type==='task');if(!x||!['new','doing','done'].includes(d.v)||x.st===d.v)return;if(d.v==='done')return H.tg(d);const updated={...x,st:d.v};if(await sv(updated,1)){render();if(!x.fq)offerUndo(x,updated);else toast('تم تغيير الحالة','success')}},
  focusReschedule:async()=>{const a=fTaskRows().filter(late);if(!a.length)return;if(await dlg('نقل '+a.length+' مهمة متأخرة ظاهرة إلى الغد؟',['نقل إلى الغد'])!==0)return;const date=addD(td(),1),changes=[],before=[];for(const x of a){before.push(x);changes.push({...x,due:date,pst:0,upd:Date.now()});const rem=D.find(y=>y.id==='rm_'+x.id&&!y.r);if(rem){before.push(rem);changes.push({...rem,d:date,upd:Date.now()})}}await atomic(db,['items'],g=>changes.forEach(x=>g('items').put(x)));D=await all();render();toast('تمت إعادة الجدولة','success',async()=>{const same=changes.every(x=>JSON.stringify(D.find(y=>y.id===x.id))===JSON.stringify(x));if(!same)return toast('تغيّرت البيانات؛ لم يتم التراجع','error');await atomic(db,['items'],g=>before.forEach(x=>g('items').put(x)));D=await all();render();toast('تم التراجع','success')})},
  focusCapture:d=>{if(!['idea','note','list'].includes(d.v))return;fCapture=d.v;render();$('#hq')?.focus()},
  focusCheck:d=>{const x=D.find(y=>y.id===d.id);if(!x)return;return chg(x.id,{body:fToggleLine(x.body,+d.n)},'تم تحديث القائمة')},
  focusIdeaTask:async d=>{const x=D.find(y=>y.id===d.id&&['idea','note'].includes(y.type));if(!x)return;const existing=D.find(y=>y.type==='task'&&y.source===x.id&&!y.arch);if(existing)return H.edit({id:existing.id});const title=x.title?.trim()||x.body?.trim()?.split('\n')[0]?.slice(0,120);if(!title)return;const o={id:uid(),type:'task',title,body:x.body||'',created:Date.now(),arch:0,sp:x.sp||'',pj:x.pj||'',tags:x.tags||'',source:x.id,st:'new',fq:'',due:'',pr:''};if(await sv(o,1)){toast('أُنشئت المهمة، والفكرة الأصلية محفوظة','success');render()}},
  focusIdeaReminder:d=>{const x=D.find(y=>y.id===d.id&&['idea','note'].includes(y.type));if(!x)return;const existing=D.find(y=>y.type==='reminder'&&y.source===x.id);if(existing)return remForm(existing);remForm({title:x.title||x.body||'',source:x.id,sp:x.sp||'',d:new Date().getHours()<20?td():addD(td(),1),t:'20:00',r:'',wd:[]})},
  focusRestoreTool:d=>{if(!FOCUS_ARCHIVED.includes(d.kind))return;const next=fRestored.includes(d.kind)?fRestored.filter(k=>k!==d.kind):[...fRestored,d.kind];if(fWrite('rattibFocusRestored',next)){fRestored=next;render()}},
  hsend:async()=>{if(S.v!=='book')return oldHsend();const t=$('#hq')?.value.trim();if(!t)return toast('اكتب شيئاً أولاً','error');const b=fCapture==='list'?fMakeChecklist(t):t;if(!b)return toast('أضف بنداً للقائمة','error');const o={id:uid(),type:fCapture==='idea'?'idea':'note',title:'',body:b,created:Date.now(),sp:S.sp,pj:'',arch:0,inb:fCapture==='idea'?1:0,...(fCapture==='list'?{list:1}:{})};if(await sv(o,1)){S.draft='';render();toast('تم الحفظ','success')}},
  plus:()=>S.v==='home'?H.focusQuickTask():S.v==='book'?H.focusWrite():oldPlus()
 });
 // Update completion safely without cloning recurring series on undo.
 const priorTg=H.tg;H.tg=async d=>{const x=D.find(y=>y.id===d.id);if(!x)return;if(x.fq)return priorTg(d);const updated={...x,st:x.st==='done'?'new':'done'};if(await sv(updated,1)){render();offerUndo(x,updated)}};
 // Single workspace scope follows the previous preference; other tools stay reachable.
 const priorGo=H.go;H.go=d=>{priorGo(d);if(d.v==='task'&&fTaskMode!=='list'){S.f.tt='all';render()}};
 const lifeGo=H.lifeGo;H.lifeGo=d=>{NVMAP.life=['goal','template',...FOCUS_STUDY].includes(d.kind)?'task':d.kind==='journal'?'book':['focus','block'].includes(d.kind)?'cal':d.kind==='review'?'achievement':'';return lifeGo(d)};
}
if(typeof module!=='undefined'&&module.exports)module.exports={fProgress,fQuadrant,fChecklistLines,fMakeChecklist,fToggleLine};
