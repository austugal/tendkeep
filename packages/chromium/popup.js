"use strict";
const linkKey="tendkeep.team.url", demoURL="https://austugal.github.io/tendkeep/";
const $=id=>document.getElementById(id);
function validateAddress(s){
 if(typeof s!=="string"||s.length>240)return "";
 try{
  const clean=s.trim();
  if(!clean||/[?#\\%\s\u0000-\u0020\u007f]/u.test(clean))return "";
  const u=new URL(clean);
  if(u.protocol!=="https:"||u.username||u.password||u.port||!u.hostname.includes(".")||
    !/^[a-z0-9.-]+$/.test(u.hostname)||!/^(?:\/[A-Za-z0-9._~-]*)*$/.test(u.pathname)||
    /^\d+(?:\.\d+){3}$/.test(u.hostname))return "";
  return u.href;
 }catch{return "";}
}
let configured="";
const say=x=>{$("status").textContent=x;};
function refresh(){
 $("team").disabled=!configured;
 $("destination").textContent=configured?"Team destination: "+configured:"No staff site configured.";
}
try{configured=validateAddress(localStorage.getItem(linkKey));}catch{say("Settings storage is unavailable.");}
$("url").value=configured;
refresh();
async function openAddress(url){
 if(!validateAddress(url))return;
 try{await chrome.tabs.create({url});window.close();}
 catch{say("Could not open the page. Copy its address into a browser tab.");}
}
$("demo").onclick=()=>openAddress(demoURL);
$("team").onclick=()=>openAddress(configured);
$("settings").onsubmit=e=>{
 e.preventDefault();
 const v=validateAddress($("url").value);
 if(!v){say("Use an approved HTTPS site address without credentials, query, fragment, or invite token.");return;}
 try{localStorage.setItem(linkKey,v);configured=v;$("url").value=v;refresh();say("Team site address saved on this browser.");}
 catch{say("Could not save this address.");}
};
$("clear").onclick=()=>{
 try{localStorage.removeItem(linkKey);configured="";$("url").value="";refresh();say("Team address removed.");}
 catch{say("Could not remove the saved address.");}
};
