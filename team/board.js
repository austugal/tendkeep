"use strict";
const $=id=>document.getElementById(id);
const show=(id,on)=>{$(id).hidden=!on};
const set=(id,txt)=>{$(id).textContent=txt};
const tell=text=>set("message",text);
const newForm=$("record-form"),editForm=$("edit-form"),loginForm=$("login-form");
const closed=new Set(["Returned","Disposed","Resolved"]);
const steps={
  Found:["Claim pending","Returned","Disposed"],"Claim pending":["Found","Returned","Disposed"],
  Open:["Assigned","Resolved"],Assigned:["Open","Resolved"],Out:["Exception","Returned"],Exception:["Out","Returned"]
};
let user=null,csrf="",rows=[],members=[],picked=null,pendingConflict=null,busy=false,polling=false,truncated=false;
const recordParam=new URL(location.href).searchParams.get("record")||"";
let linked=null;
function clear(){
  user=null;csrf="";rows=[];members=[];picked=null;pendingConflict=null;truncated=false;linked=null;
  $("records").replaceChildren();$("search").value="";newForm.reset();editForm.reset();loginForm.reset();
  for(const id of ["identity","refreshed","record-meta","conflict","record-count","linked-title","linked-meta","linked-note"])set(id,"");
  show("board",false);show("editor",false);show("linked",false);show("draft-notice",false);show("login",true);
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
    if(!draft||typeof draft!=="object"||Array.isArray(draft)||Object.keys(draft).some(k=>!["summary","location","workflow","next_action"].includes(k)))return;
    if(!["Lost property","Maintenance","Loan"].includes(draft.workflow))return;
    const valid=(str,n)=>typeof str==="string"&&str.length<=n&&!/[\x00-\x1f]/.test(str);
    if(!valid(draft.summary,120)||!valid(draft.location,80)||!valid(draft.next_action??"",180))return;
    newForm.elements.workflow.value=draft.workflow;newForm.elements.title.value=draft.summary;
    newForm.elements.location.value=draft.location;newForm.elements.next_action.value=draft.next_action??"";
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
    linked=reply.record;
    set("linked-title",linked.title);
    set("linked-meta",linked.workflow+" · "+linked.state+" · "+linked.location+" · "+(linked.assignee||"Unassigned"));
    set("linked-note",linked.next_action);
    show("linked-edit",!closed.has(linked.state));
  }catch(err){
    if(user&&csrf===token)unavailableLink();
  }
}
function unavailableLink(){
  linked=null;set("linked-title","Record unavailable");set("linked-meta","It may have expired, or your account may not have access.");
  set("linked-note","");show("linked-edit",false);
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
function render(){
  const query=$("search").value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const scope=$("filter").value;
  const display=rows.filter(r=>{
    if(scope==="active"&&closed.has(r.state)||scope==="closed"&&!closed.has(r.state)||scope==="mine"&&(closed.has(r.state)||r.assignee!==user?.username))return false;
    const content=[r.title,r.workflow,r.location,r.next_action,r.assignee,r.state].join(" ").toLocaleLowerCase();
    return query.every(word=>content.includes(word));
  });
  set("record-count",display.length+" shown"+(truncated?" · This workspace displays the 500 most recently updated records.":""));
  $("records").replaceChildren();
  for(const r of display){
    const li=document.createElement("li"),left=document.createElement("div"),name=document.createElement("strong"),badge=document.createElement("span"),meta=document.createElement("p"),next=document.createElement("p");
    badge.className="record-chip";badge.textContent=r.workflow+" · "+r.state;name.textContent=r.title;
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
async function refresh(){
  if(!user||polling)return;polling=true;
  const sessionId=csrf;
  try{
    const data=await request("records");
    if(!user||csrf!==sessionId)return;
    rows=data.records;members=data.members;truncated=data.truncated;
    choices(newForm.elements.assignee,newForm.elements.assignee.value);
    set("refreshed","Last refreshed "+new Date().toLocaleTimeString());
    render();
  }catch(err){
    if(err.code!==401)set("refreshed","Refresh failed. Displayed records may be stale.");
    tell(err.message);throw err;
  }finally{polling=false}
}
function endEdit(){
  picked=null;pendingConflict=null;editForm.reset();show("editor",false);show("conflict",false);show("reload-record",false);
}
function transition(){
  const state=editForm.elements.state.value;
  const detail=state==="Returned"&&picked?.workflow==="Lost property"?
    "I verified the claim using the property’s release procedure and recorded the handover.":
    "I checked the result and confirm this record can be closed.";
  editForm.elements.confirmed.checked=false;show("confirm-container",closed.has(state));set("confirm-copy",detail);
}
function beginEdit(record,focus){
  if(picked&&record.id!==picked.id){tell("Save or cancel the open edit before selecting another record.");return;}
  if(picked&&focus){tell("This record is already open for editing.");return;}
  if(closed.has(record.state)){endEdit();tell("This record is already closed.");return;}
  picked=record;pendingConflict=null;show("editor",true);show("conflict",false);show("reload-record",false);
  $("save-edit").disabled=false;
  for(const name of ["title","location","next_action","due"])editForm.elements[name].value=record[name]??"";
  choices(editForm.elements.assignee,record.assignee);
  const states=editForm.elements.state;states.replaceChildren();for(const t of [record.state,...(steps[record.state]||[])])option(states,t,t);
  set("record-meta","Created by "+record.owner+" · Last changed by "+record.updated_by+" · Revision "+record.revision);
  transition();if(focus)editForm.elements.title.focus();
}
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
$("search").oninput=$("filter").onchange=render;
newForm.onsubmit=async e=>{
  e.preventDefault();if(busy)return;busy=true;const button=newForm.querySelector("button");button.disabled=true;
  try{await request("records","POST",fields(newForm));newForm.reset();show("draft-notice",false);tell("Added to shared queue.");await refresh();}
  catch(err){tell(err.message);}
  finally{busy=false;button.disabled=false}
};
editForm.elements.state.onchange=transition;
$("cancel-edit").onclick=endEdit;
$("reload-record").onclick=()=>{if(pendingConflict)beginEdit(pendingConflict,false);};
editForm.onsubmit=async e=>{
  e.preventDefault();if(busy||!picked||pendingConflict)return;
  const input=fields(editForm);input.confirmed=editForm.elements.confirmed.checked;input.revision=picked.revision;
  if(closed.has(input.state)&&!input.confirmed){tell("Confirm the outcome before saving.");return;}
  busy=true;$("save-edit").disabled=true;
  try{await request("records/"+picked.id,"PATCH",input);endEdit();tell("Change saved to shared queue.");await refresh();await loadLink();}
  catch(err){
    if(err.code===409){pendingConflict=err.record||null;set("conflict",err.message);show("conflict",true);show("reload-record",!!pendingConflict);if(!pendingConflict)tell("Cancel this draft and refresh to load the record.");refresh().catch(()=>{});}
    else tell(err.message);
  }finally{busy=false;$("save-edit").disabled=!!pendingConflict;}
};
setInterval(()=>{if(user&&!busy&&!document.hidden)refresh().then(loadLink).catch(()=>{});},15000);
request("session").then(start).catch(err=>{if(err.code!==401)tell(err.message);});
