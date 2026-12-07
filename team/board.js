"use strict";
const $=id=>document.getElementById(id);
const show=(id,on)=>{$(id).hidden=!on};
const set=(id,txt)=>{$(id).textContent=txt};
const tell=text=>set("message",text);
const newForm=$("record-form"),editForm=$("edit-form"),loginForm=$("login-form");
const categoryLabels = {
  phone:"Phone",clothing:"Clothing",wallet:"Wallet",id:"ID document",charger:"Charger",
  eyewear:"Eyewear (sunglasses or glasses)",keys:"Keys",bags:"Bags",electronics:"Electronics",other:"Other"
};
const categoryWords = {phone:"mobile cellphone smartphone",eyewear:"sunglasses eyeglasses spectacles",
  id:"identity identification document",charger:"adapter charging cable",clothing:"apparel clothes"};
const ID_TITLE="Restricted identity document",ID_ACTION="Follow the restricted-item procedure.";
const validCategory=value=>value===""||Object.hasOwn(categoryLabels,value);
const closed=new Set(["Returned","Disposed","Resolved"]);
const steps={
  Found:["Claim pending","Returned","Disposed"],"Claim pending":["Found","Returned","Disposed"],
  Open:["Assigned","Resolved"],Assigned:["Open","Resolved"],Out:["Exception","Returned"],Exception:["Out","Returned"]
};
let user=null,csrf="",rows=[],members=[],picked=null,pendingConflict=null,busy=false,polling=false,truncated=false,reporting=false;
const recordParam=new URL(location.href).searchParams.get("record")||"";
let linked=null, photoBusy=false;
const photoURLs=new Map();
const MAX_PHOTO_BYTES=1024*1024;
function clear(){
  user=null;csrf="";rows=[];members=[];picked=null;pendingConflict=null;truncated=false;linked=null;
  $("records").replaceChildren();$("search").value="";$("category-filter").value="";newForm.reset();editForm.reset();
  editForm.elements.category.disabled=false;privacyFields(newForm);privacyFields(editForm);loginForm.reset();
  for(const id of ["identity","refreshed","record-meta","conflict","record-count","linked-title","linked-meta","linked-note"])set(id,"");
  show("board",false);show("editor",false);show("linked",false);show("draft-notice",false);show("login",true);
  endPrint();updateReportButtons(0);clearPhoto("linked-photo");resetPhoto();
}
async function request(path,method="GET",body=null){
  const headers={Accept:"application/json"};
  if(method!=="GET")headers["X-CSRF-Token"]=csrf;
  if(body!==null)headers["Content-Type"]="application/json";
  let res;
  try {res=await fetch("/team/api/"+path,{method,headers,cache:"no-store",credentials:"same-origin",body:body===null?undefined:JSON.stringify(body)});}
  catch{throw Error("Could not reach the shared queue. No save has been confirmed.");}
  let data;
  try {data=await res.json();} catch{throw Error("Unexpected response from the shared queue.");}
  if(!res.ok){
    if(res.status===401&&path!=="login"){clear();}
    const error=Error(data.error||"Request failed.");error.code=res.status;error.record=data.record;throw error;
  }
  return data;
}
function option(select,text,value){select.append(new Option(text,value));}
function categoryOptions(select,placeholder,includeLegacy=false){
  select.replaceChildren();option(select,placeholder,"");
  for(const [key,label] of Object.entries(categoryLabels))if(key!=="id"||includeLegacy)option(select,key==="id"?"Legacy restricted":label,key);
}
function privacyFields(form){
  const restricted=form.elements.category.value==="id";
  show(form===newForm?"new-restricted":"edit-restricted",restricted);
  for(const [key,fixed] of [["title",ID_TITLE],["next_action",ID_ACTION],["due",""]]){
    const input=form.elements[key];
    if(restricted)input.value=fixed;
    else if(input.disabled)input.value="";
    input.disabled=restricted;
  }
}
function choices(select,value=""){
  const pool=members.includes(value)||!value?members:[...members,value];
  select.replaceChildren();option(select,"Unassigned","");for(const m of pool)option(select,m,m);
  select.value=value;
}
function fields(form){return Object.fromEntries(new FormData(form).entries())}
function parseDraft(){
  let raw;
  try{raw=sessionStorage.getItem("tendkeep.team-draft");sessionStorage.removeItem("tendkeep.team-draft");}catch{return}
  if(!raw||raw.length>2048)return;
  try{
    const draft=JSON.parse(raw);
    if(!draft||typeof draft!=="object"||Array.isArray(draft)||Object.keys(draft).some(k=>!["summary","location","workflow","next_action","category"].includes(k)))return;
    if(!["Lost property","Maintenance","Loan"].includes(draft.workflow))return;
    const valid=(str,n)=>typeof str==="string"&&str.length<=n&&!/[\x00-\x1f]/.test(str);
    const category=draft.category??"";
    if(typeof category!=="string"||!validCategory(category)||category==="id"||!valid(draft.location,80))return;
    if(!valid(draft.summary,120)||!valid(draft.next_action??"",180))return;
    newForm.elements.workflow.value=draft.workflow;newForm.elements.category.value=category;
    privacyFields(newForm);
    newForm.elements.title.value=draft.summary;newForm.elements.next_action.value=draft.next_action??"";
    newForm.elements.location.value=draft.location;
    show("draft-notice",true);
  }catch{}
}
async function start(result){
  user=result.user;csrf=result.csrf;
  set("identity",user.username+" · "+user.team);
  show("board",true);show("login",false);parseDraft();await refresh();await loadLink();
}
async function loadLink(){
  if(!user||!recordParam)return;
  show("linked",true);
  if(!/^[a-f0-9]{32}$/.test(recordParam)){unavailableLink();return;}
  const token=csrf;
  try{
    const reply=await request("records/"+recordParam);
    if(!user||csrf!==token)return;
    if(linked?.revision!==reply.record.revision)clearPhoto("linked-photo");
    linked=reply.record;
    set("linked-title",linked.title);
    set("linked-meta",linked.workflow+(linked.category?" · "+categoryLabels[linked.category]:"")+" · "+linked.state+" · "+linked.location+" · "+(linked.assignee||"Unassigned"));
    set("linked-note",linked.next_action);
    show("linked-edit",!closed.has(linked.state));
    show("linked-photo-load",linked.category!=="id");
    if(linked.category==="id")clearPhoto("linked-photo");
  }catch(err){
    if(user&&csrf===token)unavailableLink();
  }
}
function unavailableLink(){
  linked=null;set("linked-title","Record unavailable");set("linked-meta","It may have expired, or your account may not have access.");
  set("linked-note","");show("linked-edit",false);show("linked-photo-load",false);clearPhoto("linked-photo");
}
$("linked-edit").onclick=()=>{if(linked)beginEdit(linked,true)};
async function copyLink(id){
  const url=new URL("/team/",location.origin);url.searchParams.set("record",id);
  try{await navigator.clipboard.writeText(url.href);tell("Link copied. The recipient must sign in to this team.");}
  catch{
    tell("Copy this sign-in-required link:");
    const input=document.createElement("input");input.readOnly=true;input.setAttribute("aria-label","Record link");
    input.value=url.href;$("message").append(input);input.select();
  }
}
function filteredRows(){
  const query=$("search").value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const scope=$("filter").value,category=$("category-filter").value;
  return rows.filter(r=>{
    if(category&&r.category!==category)return false;
    if(scope==="active"&&closed.has(r.state)||scope==="closed"&&!closed.has(r.state)||scope==="mine"&&(closed.has(r.state)||r.assignee!==user?.username))return false;
    const content=[r.title,r.workflow,r.location,r.next_action,r.assignee,r.state,r.category,categoryLabels[r.category],categoryWords[r.category]].join(" ").toLocaleLowerCase();
    return query.every(word=>content.includes(word));
  });
}
function localDay(){
  const t=new Date();
  return String(t.getFullYear())+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0");
}
function totals(display){
  const today=localDay();
  return {total:display.length,overdue:display.filter(r=>r.due&&r.due<today&&!closed.has(r.state)).length,
    due_today:display.filter(r=>r.due===today&&!closed.has(r.state)).length};
}
function updateReportButtons(count){
  for(const id of ["report-download","report-print"])$(id).disabled=!user||reporting||!count;
}
function render(){
  const display=filteredRows(),counts=totals(display);
  set("report-total",counts.total);set("report-overdue",counts.overdue);set("report-due",counts.due_today);
  updateReportButtons(display.length);
  set("record-count",display.length+" shown"+(truncated?" · This workspace displays the 500 most recently updated records.":""));
  $("records").replaceChildren();
  for(const r of display){
    const li=document.createElement("li"),left=document.createElement("div"),name=document.createElement("strong"),badge=document.createElement("span"),meta=document.createElement("p"),next=document.createElement("p");
    badge.className="record-chip";badge.textContent=r.workflow+" · "+r.state+(r.category?" · "+categoryLabels[r.category]:"");name.textContent=r.title;
    meta.className="meta";meta.textContent=r.location+" · "+(r.assignee||"Unassigned")+(r.due?" · Due "+r.due:"");
    next.className="meta";next.textContent=r.next_action;
    left.append(badge,name,meta,next);li.append(left);
    const actions=document.createElement("div");actions.className="actions";
    const share=document.createElement("button");share.type="button";share.className="secondary";share.textContent="Link";
    share.setAttribute("aria-label","Copy link to "+r.title);share.onclick=()=>copyLink(r.id);actions.append(share);
    if(!closed.has(r.state)){
      const edit=document.createElement("button");edit.type="button";edit.className="secondary";edit.textContent="Edit";
      edit.setAttribute("aria-label","Edit "+r.title);edit.onclick=()=>beginEdit(r,true);actions.append(edit);
    }li.append(actions);$("records").append(li);
  }
}
function reportData(display){
  const scope=$("filter"),category=$("category-filter");
  return {version:1,scope:{status:scope.options[scope.selectedIndex].text,
    category:category.options[category.selectedIndex].text,search_applied:!!$("search").value.trim(),
    limited_to_latest_500:truncated}, generated_at:new Date().toISOString(), totals:totals(display),
    rows:display.map(r=>({workflow:r.workflow,category:r.category?categoryLabels[r.category]:"",
      status:r.state,due:r.due||""}))};
}
function endPrint(){
  document.body.classList.remove("printing");$("print-report").replaceChildren();show("print-report",false);
}
function printReport(report){
  endPrint();
  const panel=$("print-report"),add=(tag,txt,host=panel)=>{
    const node=document.createElement(tag);node.textContent=txt;host.append(node);return node;
  };
  add("h1","TendKeep filtered handover report");
  const s=report.scope,t=report.totals;
  add("p","Scope: "+s.status+" · "+s.category+(s.search_applied?" · Search applied":""));
  add("p",t.total+" in scope · "+t.overdue+" overdue · "+t.due_today+" due today");
  add("p","Generated "+report.generated_at+(s.limited_to_latest_500?" · Limited to the 500 most recently updated records.":""));
  const grid=add("table",""),head=add("thead","",grid),header=add("tr","",head),body=add("tbody","",grid);
  for(const label of ["Workflow","Category","Status","Due date"])add("th",label,header);
  for(const r of report.rows){const row=add("tr","",body);for(const field of ["workflow","category","status","due"])add("td",r[field],row);}
  document.body.classList.add("printing");show("print-report",true);
  window.print();
}
window.addEventListener("afterprint",endPrint);
async function exportReport(format){
  if(!user||reporting)return;
  reporting=true;updateReportButtons(0);
  const marker=csrf;
  try{
    // Do not export cached rows after revocation, expired records, or a failed refresh.
    const response=await request("records");
    if(!user||csrf!==marker)return;
    rows=response.records;members=response.members;truncated=response.truncated;render();
    const current=filteredRows();
    if(!current.length){tell("No authorized records match the current filters.");return;}
    const report=reportData(current);
    if(format==="print"){printReport(report);}
    else{
      if(!window.TendReports?.download)throw Error("The report formatter is not available on this host.");
      const scope=report.scope;
      const title="TendKeep shared report | "+report.totals.total+" rows | "+scope.status+" | "+scope.category+
        (scope.search_applied?" | Search applied":"")+(scope.limited_to_latest_500?" | Latest 500 limit":"");
      window.TendReports.download(format,{title,columns:[
        {key:"workflow",label:"Workflow"},{key:"category",label:"Category"},
        {key:"status",label:"Status"},{key:"due",label:"Due date"}],rows:report.rows});
    }
    tell("Prepared "+current.length+" filtered "+(current.length===1?"record.":"records."));
  }catch(err){tell(err.message);}
  finally{reporting=false;updateReportButtons(filteredRows().length);}
}
$("report-download").onclick=()=>exportReport($("report-format").value);
$("report-print").onclick=()=>exportReport("print");
async function refresh(){
  if(!user||polling)return;polling=true;
  const sessionId=csrf;
  try{
    const data=await request("records");
    if(!user||csrf!==sessionId)return;
    rows=data.records;members=data.members;truncated=data.truncated;
    if(picked&&!rows.some(r=>r.id===picked.id&&r.revision===picked.revision))clearPhoto("record-photo");
    choices(newForm.elements.assignee,newForm.elements.assignee.value);
    set("refreshed","Last refreshed "+new Date().toLocaleTimeString());
    render();
  }catch(err){
    if(err.code!==401)set("refreshed","Refresh failed. Displayed records may be stale.");
    tell(err.message);throw err;
  }finally{polling=false}
}
function endEdit(){
  picked=null;pendingConflict=null;editForm.reset();resetPhoto();show("editor",false);show("conflict",false);show("reload-record",false);
}
function transition(){
  const state=editForm.elements.state.value;
  const detail=state==="Returned"&&picked?.workflow==="Lost property"?
    "I verified the claim using the property’s release procedure and recorded the handover.":
    "I checked the result and confirm this record can be closed.";
  editForm.elements.confirmed.checked=false;show("confirm-container",closed.has(state));set("confirm-copy",detail);
}
function beginEdit(record,focus){
  if(photoBusy){tell("Wait for the photo operation to finish.");return;}
  if(picked&&record.id!==picked.id){tell("Save or cancel the open edit before selecting another record.");return;}
  if(picked&&focus){tell("This record is already open for editing.");return;}
  if(closed.has(record.state)){endEdit();tell("This record is already closed.");return;}
  picked=record;pendingConflict=null;show("editor",true);show("conflict",false);show("reload-record",false);
  $("save-edit").disabled=false;
  categoryOptions(editForm.elements.category,"No category",record.category==="id");
  editForm.elements.category.value=record.category??"";
  editForm.elements.category.disabled=record.category==="id";
  privacyFields(editForm);
  for(const name of ["title","location","next_action","due"])editForm.elements[name].value=record[name]??"";
  choices(editForm.elements.assignee,record.assignee);
  const states=editForm.elements.state;states.replaceChildren();for(const t of [record.state,...(steps[record.state]||[])])option(states,t,t);
  paintMeta(record);resetPhoto();show("photo-controls",record.category!=="id");
  transition();if(focus)editForm.elements.title.focus();
}
function paintMeta(record){
  set("record-meta","Created by "+record.owner+" · Last changed by "+record.updated_by+" · Revision "+record.revision);
}
function clearPhoto(id){
  if(photoURLs.has(id))URL.revokeObjectURL(photoURLs.get(id));
  photoURLs.delete(id);$(id).removeAttribute("src");show(id,false);
}
function resetPhoto(){
  clearPhoto("record-photo");$("photo-file").value="";$("photo-confirm").checked=false;
  show("photo-controls",!!picked&&picked.category!=="id"&&!closed.has(picked.state));
  lockPhotoButtons();
}
function lockPhotoButtons(){
  for(const id of ["photo-save","photo-load","photo-delete","linked-photo-load"])$(id).disabled=photoBusy||!!pendingConflict;
}
function beginConflict(err){
  pendingConflict=err.record||null;set("conflict",err.message);show("conflict",true);show("reload-record",!!pendingConflict);
  if(!pendingConflict)tell("Cancel this draft and refresh to load the record.");
  $("save-edit").disabled=true;lockPhotoButtons();refresh().catch(()=>{});
}
async function photoRequest(record,method,body=null){
  const headers={Accept:method==="GET"?"image/jpeg":"application/json"};
  if(method!=="GET"){
    headers["X-CSRF-Token"]=csrf;headers["If-Match"]='"'+record.revision+'"';
    if(body){
      headers["Content-Type"]=body.type;
      headers["X-TendKeep-Photo-Confirmed"]="true";
    }
  }
  let res;
  try {res=await fetch("/team/api/records/"+record.id+"/photo",{method,headers,cache:"no-store",credentials:"same-origin",body});}
  catch{throw Error("Could not reach the shared queue. No photo change has been confirmed.");}
  if(!res.ok){
    let result={};try{result=await res.json();}catch{}
    if(res.status===401)clear();
    const err=Error(result.error||"Photo unavailable.");err.code=res.status;err.record=result.record;throw err;
  }
  if(method!=="GET")return res.json();
  if(res.headers.get("content-type")!=="image/jpeg")throw Error("Unexpected photo format.");
  return res.blob();
}
async function loadPhoto(record,which){
  if(!record||!user||photoBusy||record.category==="id")return;
  photoBusy=true;lockPhotoButtons();clearPhoto(which);
  const marker=csrf;
  try{
    const blob=await photoRequest(record,"GET");
    const now=which==="record-photo"?picked:linked;
    if(!user||csrf!==marker||now?.id!==record.id||now?.category==="id")return;
    const url=URL.createObjectURL(blob);photoURLs.set(which,url);$(which).src=url;show(which,true);tell("Staff photo loaded.");
  }catch(err){tell(err.message);}
  finally{photoBusy=false;lockPhotoButtons();}
}
async function changePhoto(remove){
  if(!picked||!user||photoBusy||busy||pendingConflict||picked.category==="id"||closed.has(picked.state))return;
  const file=remove?null:$("photo-file").files[0];
  if(!remove&&(!file||!$("photo-confirm").checked)){tell("Choose a photo and explicitly confirm staff-only storage.");return;}
  if(!remove&&(!["image/jpeg","image/png"].includes(file.type)||file.size<1||file.size>MAX_PHOTO_BYTES)){
    tell("Choose a JPEG or PNG photo up to 1 MiB.");return;
  }
  if(remove&&!window.confirm("Remove the saved staff photo from this record?"))return;
  const current=picked, marker=csrf;
  photoBusy=true;lockPhotoButtons();$("save-edit").disabled=true;
  try{
    const result=await photoRequest(current,remove?"DELETE":"PUT",file);
    if(!user||csrf!==marker)return;
    if(picked?.id===current.id){picked=result.record;paintMeta(picked);resetPhoto();}
    if(linked?.id===current.id){clearPhoto("linked-photo");await loadLink();}
    tell(remove?"Staff photo removed.":"Staff photo saved. Open it separately to check.");
    await refresh();
  }catch(err){if(err.code===409&&picked?.id===current.id)beginConflict(err);else tell(err.message);}
  finally{photoBusy=false;lockPhotoButtons();$("save-edit").disabled=!!pendingConflict;}
}
$("photo-save").onclick=()=>changePhoto(false);
$("photo-delete").onclick=()=>changePhoto(true);
$("photo-load").onclick=()=>loadPhoto(picked,"record-photo");
$("linked-photo-load").onclick=()=>loadPhoto(linked,"linked-photo");
$("photo-file").onchange=()=>{$("photo-confirm").checked=false;};

loginForm.onsubmit=async e=>{
  e.preventDefault();const button=loginForm.querySelector("button");button.disabled=true;
  try{const response=await request("login","POST",fields(loginForm));loginForm.reset();tell("Signed in.");await start(response);}
  catch(err){tell(err.message);loginForm.elements.password.value="";}
  finally{button.disabled=false}
};
$("signout").onclick=async()=>{
  try{await request("logout","POST");clear();tell("Signed out.");}catch(err){tell(err.message);}
};
$("refresh").onclick=()=>refresh().then(loadLink).catch(()=>{});
categoryOptions(newForm.elements.category,"No category");
categoryOptions(editForm.elements.category,"No category");
categoryOptions($("category-filter"),"All categories",true);
newForm.elements.category.onchange=()=>privacyFields(newForm);
editForm.elements.category.onchange=()=>{
  privacyFields(editForm);
  if(editForm.elements.category.value==="id"){
    resetPhoto();show("photo-controls",false);
  }else if(picked&&picked.category!=="id")show("photo-controls",true);
};
$("search").oninput=$("filter").onchange=$("category-filter").onchange=render;
newForm.onsubmit=async e=>{
  e.preventDefault();if(busy)return;busy=true;const button=newForm.querySelector("button");button.disabled=true;
  try{await request("records","POST",fields(newForm));newForm.reset();privacyFields(newForm);show("draft-notice",false);tell("Added to shared queue.");await refresh();}
  catch(err){tell(err.message);}
  finally{busy=false;button.disabled=false}
};
editForm.elements.state.onchange=transition;
$("cancel-edit").onclick=()=>{if(!photoBusy)endEdit();};
$("reload-record").onclick=()=>{if(pendingConflict)beginEdit(pendingConflict,false);};
editForm.onsubmit=async e=>{
  e.preventDefault();if(busy||photoBusy||!picked||pendingConflict)return;
  const input=fields(editForm);input.confirmed=editForm.elements.confirmed.checked;input.revision=picked.revision;
  if(closed.has(input.state)&&!input.confirmed){tell("Confirm the outcome before saving.");return;}
  busy=true;$("save-edit").disabled=true;
  try{await request("records/"+picked.id,"PATCH",input);endEdit();tell("Change saved to shared queue.");await refresh();await loadLink();}
  catch(err){
    if(err.code===409){beginConflict(err);}
    else tell(err.message);
  }finally{busy=false;$("save-edit").disabled=!!pendingConflict;}
};
setInterval(()=>{if(user&&!busy&&!document.hidden)refresh().then(loadLink).catch(()=>{});},15000);
request("session").then(start).catch(err=>{if(err.code!==401)tell(err.message);});
