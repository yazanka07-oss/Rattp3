'use strict';
// Keep the original database name and stores. V3 adds life records without rewriting existing stores.
const DB_VERSION=3;
function openLocalDatabase(){return new Promise((resolve,reject)=>{
 const r=indexedDB.open('rattib',DB_VERSION);
 r.onupgradeneeded=()=>{for(const name of ['items','audio','trash','life'])if(!r.result.objectStoreNames.contains(name))r.result.createObjectStore(name,{keyPath:'id'});};
 r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};
 r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('Close other Rattib windows'));
});}
function atomic(db,stores,mutate){return new Promise((resolve,reject)=>{
 const t=db.transaction(stores,'readwrite');t.oncomplete=resolve;t.onabort=t.onerror=()=>reject(t.error||new Error('Transaction aborted'));
 try{mutate(name=>t.objectStore(name))}catch(e){t.abort();reject(e)}
});}
const validId=x=>typeof x==='string'&&/^[\w-]{1,128}$/.test(x);
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const validTime=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
function validItem(x){
 if(!x||!validId(x.id)||!['idea','note','task','project','audio','draw','space','reminder','event'].includes(x.type)||!Number.isFinite(x.created))return false;
 if(!Object.entries(x).every(([k,v])=>!['__proto__','constructor','prototype'].includes(k)&&(v===null||['number','string','boolean'].includes(typeof v)||k==='wd'&&Array.isArray(v)&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=6))))return false;
 if(['pj','sp','par','tk','root'].some(k=>x[k]&&!validId(x[k])))return false;
 if(['due','sd','ed','d'].some(k=>x[k]&&!validDate(x[k]))||['tm','t','t1','t2'].some(k=>x[k]&&!validTime(x[k])))return false;
 if(['title','body','tags','goals'].some(k=>x[k]!=null&&typeof x[k]!=='string'))return false;
 if(x.fq&&!['day','week','month','year'].includes(x.fq))return false;
 if(x.source&&!validId(x.source))return false;
 if(x.interval!=null&&x.interval!==''&&(!Number.isInteger(+x.interval)||+x.interval<1||+x.interval>365))return false;
 if(x.estimate!=null&&(!Number.isInteger(x.estimate)||x.estimate<1||x.estimate>720)||x.topDate&&!validDate(x.topDate)||x.completedAt!=null&&(!Number.isFinite(x.completedAt)||x.completedAt<0))return false;
 if(x.list!=null&&![0,1,true,false].includes(x.list))return false;
 if(x.type==='draw'&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x.img||''))return false;
 if(x.type==='event'&&!validDate(x.d)||x.type==='reminder'&&(!validDate(x.d)||!validTime(x.t)))return false;
 return true;
}
const distinct=xs=>xs.every(x=>x&&validId(x.id))&&new Set(xs.map(x=>x.id)).size===xs.length;
function validateBackup(j){
 if(!j||j.app!=='rattib'||![1,2,3].includes(j.v)||!Array.isArray(j.items)||!j.items.every(validItem)||!distinct(j.items))return false;
 const au=j.audio??[],tr=j.trash??[];
 if(!Array.isArray(au)||!distinct(au)||!au.every(a=>a&&validId(a.id)&&typeof a.data==='string'&&/^data:(?:audio\/[\w.+-]+(?:;codecs=[\w.+-]+)?|application\/octet-stream);base64,[A-Za-z0-9+/=]+$/i.test(a.data)))return false;
 if(j.v===3&&!Array.isArray(j.life))return false;const life=j.life??[];if(!Array.isArray(life)||!distinct(life)||!life.every(validLife))return false;
 return Array.isArray(tr)&&tr.every(t=>t&&validId(t.id)&&Number.isFinite(t.at)&&Array.isArray(t.items)&&t.items.length&&t.items.every(validItem)&&distinct(t.items)&&t.items.some(x=>x.id===t.id)&&Array.isArray(t.links)&&t.links.every(l=>l&&validId(l.id)&&['sp','pj'].includes(l.key)&&validId(l.value)))&&distinct(tr);
}

const LIFE_TYPES=['habit','habitLog','goal','focus','block','review','template','income','expense','bill','subscription','water','sleep','journal','shop','book','subject','lecture','exam','study','client'];
function validLife(x){
 if(!x||!validId(x.id)||!LIFE_TYPES.includes(x.kind)||typeof x.title!=='string'||!x.title.trim()||x.title.length>500||!Number.isFinite(x.created)||!validDate(x.date))return false;
 const keys=['id','kind','title','created','date','sp','notes','category','link','parent','amount','target','unit','time','end','days','arch','status','start'];
 if(!Object.keys(x).every(k=>keys.includes(k)))return false;
 if(['sp','link','parent'].some(k=>x[k]&&!validId(x[k])))return false;
 if(['notes','category'].some(k=>x[k]!=null&&(typeof x[k]!=='string'||x[k].length>50000)))return false;
 if(['amount','target','start'].some(k=>x[k]!=null&&(!Number.isFinite(x[k])||x[k]<0)))return false;
 if(x.amount>1e10||x.target>1e8||x.time&&!validTime(x.time)||x.end&&!validTime(x.end)||x.end&&x.time&&x.end<=x.time)return false;
 if(x.days!=null&&(typeof x.days!=='string'||!/^([0-6]{0,7})$/.test(x.days)))return false;
 if(x.arch!=null&&![0,1].includes(x.arch)||x.status!=null&&!['new','done','running','cancelled'].includes(x.status))return false;
 if(['income','expense','bill','subscription'].includes(x.kind)&&(!Number.isSafeInteger(x.amount)||!['SYP','USD','EUR','TRY','SAR','AED','غير محدد'].includes(x.unit)))return false;
 if(x.kind==='focus'&&x.status==='running'&&(!Number.isFinite(x.start)||!Number.isInteger(x.target)||x.target<1||x.target>180))return false;
 if(x.kind==='habitLog'&&!validId(x.parent))return false;
 return true;
}
