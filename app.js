"use strict";
const $=id=>document.getElementById(id), L=window.nsL || (s=>s);
const demoHost=location.hostname==="austugal.github.io", storage=demoHost?sessionStorage:localStorage;
if(demoHost){const b=document.createElement("p");b.id="demo-banner";b.className="demo-banner";document.querySelector("header").after(b);}
const typeInfo={
 found:{label:"Lost property",states:["Stored","Claim pending","Returned","Disposed"],loc:"Storage location",ph:"Secure cabinet · bin B04",example:"Black USB-C charger"},
 inquiry:{label:"Lost-item inquiry",states:["Looking","Possible match","Closed"],loc:"Last known location",ph:"Lobby seating area",example:"Customer reports a black charger"},
 repair:{label:"Maintenance",states:["Open","Assigned","Resolved"],loc:"Work location",ph:"Ground floor · service corridor",example:"Loose cupboard hinge"},
 loan:{label:"Equipment loan",states:["Out","Exception","Returned"],loc:"Storage or checkout location",ph:"AV desk · kit A07",example:"Presentation kit"}
};
const categories=Object.freeze({phone:"Phones",clothing:"Clothing",wallet:"Wallets and purses",id:"Identity documents",charger:"Chargers and cables",eyewear:"Glasses and sunglasses",keys:"Keys",bags:"Bags and luggage",electronics:"Other electronics",other:"Other items"});
const categoryOf=r=>Object.hasOwn(categories,r.category)?r.category:"";
const idTitle="Restricted identity document",idAction="Follow the approved identity-document procedure.";
const closed=new Set(["Returned","Disposed","Resolved","Closed"]), key="deskrelay.pilot.v1";
let pendingRestore=[], visibleReportRows=[], records=[], photoUrl="", proposal="", proposalCategory="", modelPromise, photoVersion=0, exportText="";
const allowed=new Set(["backpack","suitcase","handbag","bicycle","chair","bottle","cup","laptop","cell phone","book","umbrella","potted plant","tv","bench"]);
const say=m=>{$("status").textContent=L(m)};
function element(tag,value,cls){const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e}
function button(text,action,cls){const e=element("button",L(text),cls);e.type="button";e.addEventListener("click",action);return e}
function read(){const raw=storage.getItem(key);const data=raw===null?[]:JSON.parse(raw);if(!Array.isArray(data)||data.length>500||!data.every(r=>r&&Object.hasOwn(typeInfo,r.type)&&typeInfo[r.type].states.includes(r.state)&&["id","title","tags","location","team","action","due","updated"].every(k=>typeof r[k]==="string")&&Array.isArray(r.events)&&r.events.every(e=>e&&typeof e.at==="string"&&typeof e.state==="string"&&typeof e.team==="string"&&typeof e.action==="string")))throw Error("Invalid local records");return data}
let storageOK=true;try{records=read()}catch{storageOK=false;say("Local records could not be read. Saving is disabled; preserve the browser data before troubleshooting.")}
function save(changes,message){
 if(!storageOK){say("Saving is disabled because local records could not be loaded.");return false}
 try{
   if(changes.length>500)throw Error("Record limit reached");
   storage.setItem(key,JSON.stringify(changes));records=changes;render();say(message);return true;
 }catch{say("Not saved: browser storage is unavailable or the pilot's 500-record limit was reached.");return false;}
}
function code(prefix){const a=new Uint32Array(2);crypto.getRandomValues(a);return prefix+"-"+Array.from(a,x=>x.toString(36).padStart(7,"0")).join("").toUpperCase()}
function now(){return new Date().toISOString()}
function dt(d){return d?new Date(d).toLocaleString(window.nsLanguage?.()||"en"):L("Not set")}
function flags(){return records.filter(x=>!closed.has(x.state))}
function overdue(x){return !closed.has(x.state)&&x.due&&Date.parse(x.due)<=Date.now()}
function words(s){return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\busb[\s-]*c\b/g,"usbc").replace(/\bcharging\b/g,"charger").replace(/\bcord\b/g,"cable").replace(/\b(?:a|the|of|with|for|and|my|in)\b/g," ").match(/[a-z0-9]+/g)||[]}
function match(r,query){
 if(!query.length)return [];
 const terms=new Set(words(r.title+" "+(r.demo?L(r.title):"")+" "+r.tags+" "+(r.demo?L(r.tags):"")+" "+r.id+" "+r.location+" "+(categories[categoryOf(r)]||"")+" "+L(categories[categoryOf(r)]||"")));
 return [...new Set(query.filter(w=>terms.has(w)))];
}
function render(){
 const active=flags(), live=records.some(r=>!r.demo);if(demoHost)$("demo-banner").textContent=L("The public demo is for sample data only. Do not enter real customer information.");
 $("active-count").textContent=active.length;$("due-count").textContent=active.filter(overdue).length;$("closed-count").textContent=records.length-active.length;
 const q=words($("search").value);
 const choose=$("kind").value, scope=$("show").value, itemCategory=$("category-filter").value;
 const minimum=q.length>2?2:1;
 const visible=records.filter(r=>(choose==="all"||r.type===choose)&&(itemCategory==="all"||categoryOf(r)===itemCategory)&&(scope==="all"||(scope==="active"?!closed.has(r.state):closed.has(r.state))))
 .map(r=>({r,m:match(r,q)})).filter(({m})=>!q.length||m.length>=minimum)
 .sort((a,b)=>b.m.length-a.m.length||Number(Boolean(overdue(b.r)))-Number(Boolean(overdue(a.r)))||b.r.updated.localeCompare(a.r.updated));
 visibleReportRows=visible.map(({r})=>r);
 $("results-summary").textContent=visible.length?visible.length+" "+L(visible.length===1?"record":"records")+(q.length?" · "+L("possible matches"):""):q.length?L("No strong match. Try a short, distinctive detail or check the filters."):L("No records in this view.");
 $("results").replaceChildren(...visible.map(({r,m})=>{
 const row=element("article",undefined,"row"),body=element("div");
 body.append(element("small",(r.demo?L("SAMPLE")+" · ":"")+L(typeInfo[r.type].label)+" · "+(r.state==="Open"?L("Open issue"):L(r.state)),r.type),element("h3",r.demo||r.category==="id"?L(r.title):r.title),element("small",r.location+" · "+r.team),element("small",r.action));
 if(categoryOf(r))body.append(element("small",L(categories[categoryOf(r)])));
 if(overdue(r))body.append(element("small",L("Follow-up overdue"),"due"));
 if(m.length)body.append(element("small",L("Matched:")+" "+m.join(", ")));
 row.append(body,button("Open",()=>details(r.id)));return row;
 }));
 $("export").disabled=!(live?active.some(r=>!r.demo):active.length);
 $("backup").disabled=!live;
 $("purge").disabled=!records.some(r=>r.demo);
}
function details(id){
 const r=records.find(x=>x.id===id);if(!r)return;
 const root=$("detail-content");root.replaceChildren();
 const dl=element("dl");
 for(const [k,v] of [["Reference",r.id],["Status",r.state==="Open"?L("Open issue"):L(r.state)],["Details",r.tags||"—"],...(categoryOf(r)?[["Item category",L(categories[categoryOf(r)])]]:[]),["Location",r.location],["Team",r.team],["Next action",r.action],["Due",dt(r.due)],...(r.link?[["Candidate",r.link]]:[])]){
   dl.append(element("dt",L(k)),element("dd",v));
 }
 root.append(element("small",L(typeInfo[r.type].label),"eyebrow"),element("h2",r.demo||r.category==="id"?L(r.title):r.title),dl);
 if(!closed.has(r.state)){
  const form=element("form");
  const opts=element("select");opts.setAttribute("aria-label",L("Next status"));opts.append(new Option((r.state==="Open"?L("Open issue"):L(r.state))+" "+L("(no status change)"),r.state));
  for(const s of typeInfo[r.type].states)if(s!==r.state)opts.append(new Option(s==="Open"?L("Open issue"):L(s),s));
  const owner=element("input");owner.value=r.team;owner.maxLength=45;owner.required=true;owner.setAttribute("aria-label",L("Responsible team"));
  const note=element("input");note.required=true;note.maxLength=110;note.placeholder=L("Reason or next action");note.setAttribute("aria-label",L("Reason or next action"));
  if(r.category==="id"){note.disabled=true;note.value=L(idAction);}
  const newDue=element("input");newDue.type="datetime-local";newDue.setAttribute("aria-label",L("Follow-up due"));
  if(r.due){const d=new Date(r.due);newDue.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
  const link=element("select");link.setAttribute("aria-label",L("Candidate found item"));
  link.append(new Option(L("No candidate linked"),""));
  for(const item of records.filter(x=>x.type==="found"&&!closed.has(x.state)&&!!x.demo===!!r.demo)) link.append(new Option(item.title+" · "+item.location,item.id));
  if(r.link&&!Array.from(link.options).some(o=>o.value===r.link))link.append(new Option(L("Previously linked: ")+r.link,r.link));
  link.value=r.link||"";
  const check=element("input");check.type="checkbox";
  const label=element("label");label.append(check,document.createTextNode(" "+L("Verification or approval confirmed by staff")));
  const validation=element("p",undefined,"hint");validation.setAttribute("role","status");
  const apply=element("button",L("Save status"),"primary");apply.type="submit";
  form.append(opts,owner,note,newDue);if(r.type==="inquiry")form.append(link);form.append(label,validation,apply);
  form.onsubmit=e=>{
   e.preventDefault();const state=opts.value, detail=r.category==="id"?idAction:note.value.trim(), team=owner.value.trim();if(!detail||!team){validation.textContent=L("Enter a team and a reason or next action.");return}
   if(r.type==="inquiry"&&state==="Possible match"&&!link.value){validation.textContent=L("Link a found item, or keep the inquiry open.");return}
   if(closed.has(state)&&!check.checked){validation.textContent=L("Confirm staff verification or approval before closing.");return}
   const updated=now();const next={...r,state,team,action:detail,due:newDue.value?new Date(newDue.value).toISOString():"",...(r.type==="inquiry"?{link:link.value}:{}),updated,events:[...r.events.slice(-39),{at:updated,state,action:detail,team}]};
   if(save(records.map(x=>x.id===id?next:x) ,L("Saved")+" "+r.id+" · "+L(state)+"."))details(id);
   else validation.textContent=L("The update was not saved.");
  }
  root.append(form);
 }
 const history=element("details");history.append(element("summary",L("Local history")+" · "+r.events.length));
 for(const event of r.events.slice().reverse())history.append(element("p",dt(event.at)+" · "+(event.state==="Open"?L("Open issue"):L(event.state))+" · "+event.team+" · "+event.action,"hint"));
 root.append(history,button("Back to queue",()=>$("detail").close()));
 if(closed.has(r.state))root.append(button("Delete this closed record",()=>{
   if(confirm(L("Permanently remove this closed record from this browser? Existing exports are not deleted."))){
     if(save(records.filter(x=>x.id!==id),"Closed record removed."))$("detail").close();
   }
 }));
 if(!$("detail").open)$("detail").showModal();
}
function clearPhoto(){
 window.tendCamera?.reset();window.tendCatalog?.reset();
 photoVersion++;proposal="";proposalCategory="";if(photoUrl)URL.revokeObjectURL(photoUrl);
 photoUrl="";$("preview").removeAttribute("src");$("preview").hidden=true;$("photo").value="";
 $("apply").hidden=true;$("suggest").disabled=true;
 $("vision-state").textContent=L("Works for common objects only. Add specific details yourself.");
}
function syncForm(){
 const type=$("type").value,t=typeInfo[type],category=$("category");
 if(type==="repair"||category.value==="id")category.value="";
 $("category-wrap").hidden=type==="repair";
 const restricted=type==="found"&&$("sensitive").checked;
 $("id-guidance").hidden=type!=="found";$("sensitive-label").hidden=type!=="found";
 $("photo-fields").hidden=restricted||type==="inquiry";
 if(restricted||type==="inquiry")clearPhoto();
 $("location-text").textContent=L(t.loc);$("location").placeholder=L(t.ph);$("title").placeholder=L(t.example);
 $("tags").disabled=restricted;$("title").disabled=restricted;
 if(restricted){$("tags").value="";$("title").placeholder=L("Restricted item");}
}
$("type").onchange=syncForm;$("sensitive").onchange=syncForm;$("category").onchange=syncForm;
window.tendSuggestCategory=k=>{
 const el=$("category");
 if(!el.value&&k!=="id"&&!$("category-wrap").hidden&&Object.hasOwn(categories,k))el.value=k;
 return el.value===k;
};
$("photo").onchange=()=>{
 const f=$("photo").files[0];clearPhoto();if(!f)return;
 if(f.size>8*1024*1024||!["image/jpeg","image/png","image/webp"].includes(f.type)){$("vision-state").textContent=L("Use a JPEG, PNG or WebP under 8 MB.");return}
 photoUrl=URL.createObjectURL(f);$("preview").src=photoUrl;
 $("preview").onload=()=>{if(!photoUrl)return;$("preview").hidden=false;$("suggest").disabled=false;window.tendCamera?.analyze(f,$("preview"))};
 $("preview").onerror=()=>{clearPhoto();$("vision-state").textContent=L("Image could not be decoded. Continue manually.")};
};
function script(url,hash,test){
 if(test())return Promise.resolve();
 return new Promise((ok,no)=>{const s=document.createElement("script");s.src=url;s.integrity=hash;s.crossOrigin="anonymous";
 const fail=()=>{clearTimeout(timer);s.remove();no(Error("Model download unavailable"))};const timer=setTimeout(fail,15000);
 s.onerror=fail;s.onload=()=>{clearTimeout(timer);test()?ok():fail()};document.head.append(s)});
}
async function loadModel(){
 await script("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js","sha384-vE8hbVJ4lezako5rlvE7bY0BVzWlFhZncPlckrqNwcUQpVtgbENTgZ8TBbnPjZre",()=>!!window.tf);
 await script("https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js","sha384-7qLdgfEQyO9ZQi9ArRHigK+IBto4XPk468jAqc+fnsXaZIcMAhQeLwzggRK7aESl",()=>!!window.cocoSsd);
 let timeout;
 try{return await Promise.race([window.cocoSsd.load({base:"lite_mobilenet_v2",modelUrl:"https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/model.json"}),
 new Promise((_,no)=>{timeout=setTimeout(()=>no(Error("Model load timeout")),30000)})]);}finally{clearTimeout(timeout)}
}
window.tendObjectModel=()=>modelPromise??=loadModel().catch(e=>{modelPromise=null;throw e;});
$("suggest").onclick=async()=>{
 if(!photoUrl)return;const version=photoVersion;
 $("suggest").disabled=true;$("apply").hidden=true;proposal="";$("vision-state").textContent=L("Checking photo locally…");
 try{
  const m=await window.tendObjectModel();if(version!==photoVersion)return;
  const image=$("preview"), c=document.createElement("canvas"), ratio=Math.min(1,768/Math.max(image.naturalWidth,image.naturalHeight));
  c.width=Math.max(1,Math.round(image.naturalWidth*ratio));c.height=Math.max(1,Math.round(image.naturalHeight*ratio));
  c.getContext("2d").drawImage(image,0,0,c.width,c.height);
  const hits=await m.detect(c,15,.60);if(version!==photoVersion)return;
  const labels=[...new Set(hits.filter(d=>allowed.has(d.class)).slice(0,3).map(d=>d.class))];
  proposal=labels.map(L).join(", ");
  const byTag={"cell phone":"phone",handbag:"bags",backpack:"bags",suitcase:"bags",laptop:"electronics",tv:"electronics"};
  const categorySet=new Set(labels.map(tag=>byTag[tag]).filter(Boolean));
  proposalCategory=categorySet.size===1?[...categorySet][0]:"";
  $("vision-state").textContent=proposal?L("Suggested:")+" "+proposal+". "+L("Add it only if correct."):"No confident common-object tag. Enter the description yourself.";
  $("apply").hidden=!proposal;
 }catch{if(version===photoVersion)$("vision-state").textContent=L("AI unavailable. You can still save the record manually.");}
 finally{if(version===photoVersion)$("suggest").disabled=!photoUrl}
};
$("apply").onclick=()=>{if(!proposal)return;$("tags").value=[$("tags").value.trim(),proposal].filter(Boolean).join(", ").slice(0,160);$("apply").hidden=true;window.tendSuggestCategory(proposalCategory);proposal="";proposalCategory=""};
$("capture").onsubmit=e=>{
 e.preventDefault();const type=$("type").value,state=typeInfo[type].states[0], at=now();
 const category=$("category").value;if(category==="id"){say("Identity documents cannot be logged in TendKeep.");return}
 const restricted=type==="found"&&$("sensitive").checked;const r={type,state,...(category?{category}:{}),id:code(type.toUpperCase()),title:restricted?"Restricted item":$("title").value.trim(),tags:restricted?"":$("tags").value.trim(),location:$("location").value.trim(),team:$("team").value.trim(),action:$("action").value.trim(),due:$("due").value?new Date($("due").value).toISOString():"",updated:at};
 if(!r.title||!r.location||!r.team||!r.action){say("Complete description, location, team and next action.");return}
 r.events=[{at,state,action:r.action,team:r.team}];
 if(save([...records,r] ,L("Saved")+" "+r.id+".")){
  $("search").value="";$("kind").value="all";$("category-filter").value="all";$("show").value="active";
  $("capture").reset();clearPhoto();syncForm();render();
 }
};
for(const id of ["search","kind","category-filter","show"])$(id).addEventListener(id==="search"?"input":"change",render);
$("samples").onclick=()=>{
 if(records.some(r=>r.demo)){say("Sample records are already present.");return}
 const at=now();const data=[
  ["found","Black USB-C charger","braided cable, Samsung","Secure cabinet · B04","Front desk","Verify claimant before return"],
  ["repair","Loose cupboard hinge","fitting, door","Service corridor · level 2","Engineering","Inspect and assign repair"],
  ["loan","Presentation kit","HDMI cable, adapter, remote","AV desk · A07","Events","Check kit contents when returned"]
 ].map(([type,title,tags,location,team,action],i)=>{
  const state=typeInfo[type].states[0];return {demo:true,id:code("DEMO"),type,...(i===0?{category:"charger"}:i===2?{category:"electronics"}:{}),title,tags,location,team,action,state,due:i===0?new Date(Date.now()+3600000).toISOString():"",updated:at,events:[{at,state,team,action}]};
 });save([...records,...data],"Three sample records added.");
};
$("purge").onclick=()=>{if(confirm(L("Remove sample records only?")))save(records.filter(r=>!r.demo),"Sample records removed.")};
const reportFields={workflow:"Workflow",category:"Item category",status:"Status",due:"Follow-up due"};
function reportData(){
 return {title:L("TendKeep queue report"),columns:Object.entries(reportFields).map(([key,label])=>({key,label:L(label)})),
  rows:visibleReportRows.map(r=>({workflow:L(typeInfo[r.type].label),category:L(categories[categoryOf(r)]||"Not specified"),
   status:L(r.state==="Open"?"Open issue":r.state),due:r.due?dt(r.due):""}))};
}
$("report").onclick=()=>{
 const count=visibleReportRows.length, active=visibleReportRows.filter(r=>!closed.has(r.state)).length;
 const late=visibleReportRows.filter(overdue).length;
 $("report-scope").textContent=count+" "+L("shown")+" · "+active+" "+L("active")+" · "+late+" "+L("overdue");
 $("report-download").disabled=!count;
 $("queue-report").showModal();
};
$("report-close").onclick=()=>$("queue-report").close();
$("report-download").onclick=()=>{
 try{window.TendReports.download($("report-format").value,reportData());$("queue-report").close();}
 catch{say("The report could not be downloaded.");}
};
$("export").onclick=()=>{
 exportText=JSON.stringify({schema_version:"1.0",type:"staff_handover",generated_at:now(),items:flags().filter(r=>!records.some(x=>!x.demo)||!r.demo).map(({id,type,category,title,state,location,team,action,due,demo})=>({id,type,...(category?{category}:{}),title,state,location,team,action,due,demo:!!demo}))},null,2);
 $("payload").textContent=exportText;$("handover").showModal();
};
$("download").onclick=()=>{
 const url=URL.createObjectURL(new Blob([exportText],{type:"application/json"})),a=document.createElement("a");
 a.href=url;a.download="TendKeep-handover.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);$("handover").close();
};
$("close-handover").onclick=()=>$("handover").close();
function downloadJSON(name,data){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"})),a=document.createElement("a");
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
$("backup").onclick=()=>downloadJSON("TendKeep-backup.json",{schema_version:"1.0",type:"deskrelay_backup",created_at:now(),records:records.filter(r=>!r.demo)});
const dateOK=x=>typeof x==="string"&&x.length<=32&&Number.isFinite(Date.parse(x));
const line=(x,n,required=false)=>typeof x==="string"&&x.length<=n&&(!required||!!x.trim());
function restoreRecord(r){
 if(!r||!Object.hasOwn(typeInfo,r.type)||!typeInfo[r.type].states.includes(r.state)||typeof r.id!=="string"||!new RegExp("^"+r.type.toUpperCase()+"-[A-Z0-9]{14}$").test(r.id)||!line(r.title,90,true)||!line(r.tags,160)||!line(r.location,75,true)||!line(r.team,45,true)||!line(r.action,110,true)||!dateOK(r.updated)||!(r.due===""||dateOK(r.due))||!Array.isArray(r.events)||r.events.length<1||r.events.length>40||r.demo)throw Error("Invalid record");
 if(!r.events.every(e=>e&&dateOK(e.at)&&typeInfo[r.type].states.includes(e.state)&&line(e.action,110,true)&&line(e.team,45,true)))throw Error("Invalid record history");
 if(r.link!==undefined&&(typeof r.link!=="string"||!(r.link===""||/^FOUND-[A-Z0-9]{14}$/.test(r.link))||r.type!=="inquiry"))throw Error("Invalid link");
 if(r.category!==undefined&&(!Object.hasOwn(categories,r.category)||(r.category==="id"&&(r.type!=="found"||r.title!==idTitle||r.tags!==""||r.action!==idAction||r.events.some(e=>e.action!==idAction)))))throw Error("Invalid item category");
 const {id,type,category,state,title,tags,location,team,action,due,updated,link}=r;
 return {id,type,...(category?{category}:{}),state,title,tags,location,team,action,due,updated,...(type==="inquiry"?{link:link||""}:{}),events:r.events.map(({at,state,action,team})=>({at,state,action,team}))};
}
$("restore").onchange=async()=>{
 const f=$("restore").files[0];$("restore").value="";pendingRestore=[];if(!f)return;
 try{
  if(f.size>2*1024*1024)throw Error("Oversized backup");
  const parsed=JSON.parse(await f.text());
  if(parsed?.schema_version!=="1.0"||parsed.type!=="deskrelay_backup"||!Array.isArray(parsed.records)||parsed.records.length>500)throw Error("Unsupported backup");
  const batch=parsed.records.map(restoreRecord);
  if(new Set(batch.map(r=>r.id)).size!==batch.length)throw Error("Duplicate references in backup");
  const ids=new Set(records.map(r=>r.id));
  pendingRestore=batch.filter(r=>!ids.has(r.id));
  if(!pendingRestore.length){say("No new records in this backup. Nothing was changed.");return}
  $("restore-detail").textContent=pendingRestore.length+" "+L("new record(s).")+" "+(batch.length-pendingRestore.length)+" "+L("already present and will be skipped. Existing records will not be overwritten.");
  $("restore-review").showModal();
 }catch{say("Restore rejected: invalid, oversized, duplicate or unsupported backup. Nothing was changed.")}
};
$("apply-restore").onclick=()=>{
 const ids=new Set(records.map(r=>r.id)), add=pendingRestore.filter(r=>!ids.has(r.id));pendingRestore=[];
 if(add.length)save([...records,...add],L("Restored")+" "+add.length+" "+L("new record(s)."));else say("No new records. Nothing was changed.");
 $("restore-review").close();
};
$("cancel-restore").onclick=()=>{pendingRestore=[];$("restore-review").close()};
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
let viewMotion;
function tab(desk){
 const incoming=$(desk?"desk":"sectors");
 if(!incoming.hidden)return;
 viewMotion?.cancel();
 $("desk").hidden=!desk;$("sectors").hidden=desk;
 $("desk-tab").setAttribute("aria-pressed",desk);$("sectors-tab").setAttribute("aria-pressed",!desk);
 if(!reducedMotion.matches&&incoming.animate)
  viewMotion=incoming.animate([{opacity:.78,transform:"translateX("+(desk?-9:9)+"px)"},{opacity:1,transform:"none"}],{duration:225,easing:"cubic-bezier(.2,.72,.28,1)"});
}
reducedMotion.addEventListener("change",()=>{if(reducedMotion.matches)viewMotion?.cancel()});
$("desk-tab").onclick=()=>tab(true);$("sectors-tab").onclick=()=>tab(false);
$("cover-desk").onclick=event=>{
 event.preventDefault();
 tab(true);
 $("workspace-top").scrollIntoView({block:"start",behavior:reducedMotion.matches?"instant":"smooth"});
 $("desk-tab").focus({preventScroll:true});
};
window.addEventListener("storage",e=>{if(e.key===key||e.key===null){try{records=read();render();if($("detail").open)$("detail").close();if($("handover").open)$("handover").close();}catch{say("Local records may have changed; reload before adding new records.")}}});
document.addEventListener("ns:locale",()=>{if($("detail").open)$("detail").close();if($("handover").open)$("handover").close();if($("restore-review").open)$("restore-review").close();if($("queue-report").open)$("queue-report").close();clearPhoto();syncForm();render();});
setInterval(render,30000);syncForm();render();
if("serviceWorker" in navigator && (location.protocol==="https:"||location.hostname==="127.0.0.1"||location.hostname==="localhost")){
 navigator.serviceWorker.register("./sw.js").catch(()=>{});
}

// The field guide is an independent, fictional example. It never writes records.
(()=>{
 const tour=document.getElementById("tour");
 const view=document.getElementById("tour-view");
 const cases=[...tour.querySelectorAll("[data-tour-case]")];
 const drawings=[...tour.querySelectorAll(".field-drawing")];
 const stages=[...tour.querySelectorAll(".field-stages li")];
 const story=tour.querySelector(".field-story");
 const heroCases=[...document.querySelectorAll("[data-hero-case]")];
 const prev=document.getElementById("tour-prev"),next=document.getElementById("tour-next");
 const items=[
  ["Black USB-C charger","Log the charger and its storage location: bin B04.","Reception searches by description and checks the likely match.","Staff verify the claim before recording the return."],
  ["Loose door hinge","Log the loose hinge and identify the meeting-room door.","Assign Engineering and state what they need to check.","Engineering confirms the repair before closing the record."],
  ["Projector kit","Log the kit, the loan reference and when it is due back.","Give Events the return location and the next check.","Events check the contents before marking the kit returned."]
 ];
 const motionToggle=document.getElementById("field-motion-toggle");
 const cover=document.querySelector(".overview");
 motionToggle.addEventListener("click",()=>{
  const paused=motionToggle.getAttribute("aria-pressed")!=="true";
  motionToggle.setAttribute("aria-pressed",String(paused));
  cover.dataset.still=String(paused);
  document.getElementById("live-cover").dataset.paused=String(paused);
  cover.src=cover.src.split("#")[0]+(paused?"#still":"");
  if(paused)cancelTourMotion();
 });
 let example=0, step=0, storyMotion, drawingMotion;
 function cancelTourMotion(){storyMotion?.cancel();drawingMotion?.cancel()}
 function syncHero(){
  heroCases.forEach((b,i)=>b.setAttribute("aria-expanded",String(tour.open&&i===example)));
  document.getElementById("live-cover").dataset.scene=String(example);
 }
 function show(direction=0, changedCase=false){
  view.dataset.case=String(example);
  view.dataset.step=String(step);
  syncHero();
  cases.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===example)));
  drawings.forEach((d,i)=>d.hidden=i!==example);
  stages.forEach((s,i)=>i===step?s.setAttribute("aria-current","step"):s.removeAttribute("aria-current"));
  document.getElementById("tour-ref").textContent="0"+(step+1)+" / 03";
  document.getElementById("tour-title").textContent=L(items[example][0]);
  document.getElementById("tour-action").textContent=L(items[example][step+1]);
  prev.setAttribute("aria-disabled",String(step===0));
  next.textContent=L(step===2?"Restart this example":"Next step");
  cancelTourMotion();
  if(!direction||reducedMotion.matches||cover.dataset.still==="true"||!story.animate)return;
  const slide=direction*(changedCase?20:12);
  storyMotion=story.animate([{opacity:.59,transform:"translateX("+slide+"px)"},{opacity:1,transform:"none"}],{duration:260,easing:"cubic-bezier(.18,.72,.25,1)"});
  if(changedCase)
   drawingMotion=drawings[example].animate([{opacity:.4,transform:"translateX("+(-slide)+"px) scale(.93)"},{opacity:1,transform:"none"}],{duration:340,easing:"cubic-bezier(.2,.75,.22,1)"});
 }
 function chooseExample(i){
  if(i===example&&step===0){syncHero();return}
  const direction=i===example?-1:Math.sign(i-example), changedCase=i!==example;
  example=i;step=0;show(direction,changedCase);
 }
 cases.forEach((b,i)=>b.addEventListener("click",()=>chooseExample(i)));
 heroCases.forEach((b,i)=>b.addEventListener("click",()=>{
  tour.open=true;chooseExample(i);
  tour.querySelector("summary").focus();
 }));
 tour.addEventListener("toggle",syncHero);
 reducedMotion.addEventListener("change",()=>{if(reducedMotion.matches)cancelTourMotion()});
 prev.addEventListener("click",()=>{if(step){step--;show(-1)}});
 next.addEventListener("click",()=>{const restart=step===2;step=(step+1)%3;show(restart?-1:1)});
 function openFromLink(){if(location.hash==="#tour")tour.open=true}
 window.addEventListener("hashchange",openFromLink);
 document.addEventListener("ns:locale",()=>show());
 openFromLink();show();
})();


// Only the private server enables the team queue. No local records are imported.
if(document.querySelector('meta[name="tendkeep-shared"][content="enabled"]')){
 $("open-team").hidden=false;
 const stage=$("stage-team");
 stage.hidden=false;
 stage.onclick=()=>{
  const workflow={found:"Lost property",repair:"Maintenance",loan:"Loan"}[$("type").value];
  if(!workflow){say("Open the shared queue to work with the team.");return}
  const category=$("category").value;if(category==="id"){say("Identity documents cannot be logged in TendKeep.");return}
  const restricted=$("type").value==="found"&&$("sensitive").checked;
  const tags=$("tags").value.trim(), model=window.tendCamera?.confirmedModel();
  const modelInTags=model&&tags.split(",").some(tag=>tag.trim()===model);
  const title=$("title").value.trim();
  const summary=restricted?L("Restricted item"):(modelInTags
   ?[model,title,tags.split(",").map(tag=>tag.trim()).filter(tag=>tag!==model).join(", ")].filter(Boolean).join(" · ")
   :[title,tags].filter(Boolean).join(" · "));
  if(!summary){say("Add a short description first.");return}
  const draft={workflow,...(category?{category}:{}),location:$("location").value.trim().slice(0,75),summary:summary.slice(0,120),next_action:$("action").value.trim().slice(0,110)};
  try{sessionStorage.setItem("tendkeep.team-draft",JSON.stringify(draft));}catch{say("The browser could not prepare a shared draft.");return}
  clearPhoto();
  location.assign("./team/");
 };
}
