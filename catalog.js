/* Optional private catalogue: locally compare user-approved reference items. */
(()=>{
 "use strict";
 const $=id=>document.getElementById(id),L=s=>(window.nsL||String)(s);
 const root=$("catalog-tools");
 if(!root)return;
 const key="tendkeep.visual-catalog.v1", store=location.hostname==="austugal.github.io"?sessionStorage:localStorage;
 const jpg=new Set(["image/jpeg","image/png","image/webp"]), max=24, n=1280;
 const refList=$("catalog-entries"),matches=$("catalog-matches"), status=$("catalog-status");
 const set=s=>{status.textContent=L(s);};
 let rows=[], ticket=0, busy=false;
 try{
  const v=JSON.parse(store.getItem(key)||"[]");
  if(Array.isArray(v)&&v.length<=max)rows=v.filter(r=>r&&typeof r.label==="string"&&r.label.length<=64&&Array.isArray(r.vector)&&r.vector.length===n&&r.vector.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
 }catch{}
 function persist(next){
  try{store.setItem(key,JSON.stringify(next));rows=next;render();return true;}catch{return false;}
 }
 function render(){
  refList.replaceChildren(...rows.map((entry,i)=>{
   const li=document.createElement("li"), b=document.createElement("button");
   b.type="button";b.textContent=L("Remove reference");b.onclick=()=>{if(!persist(rows.filter((_,j)=>j!==i)))set("This browser could not save the reference.");};
   li.append(entry.label,b);return li;
  }));
 }
 function reset(){ticket++;matches.replaceChildren();set("");}
 function valid(f){return !!f&&f.size<=8*1024*1024&&jpg.has(f.type);}
 async function embed(image){
  const model=await window.tendObjectModel(),tf=window.tf;
  if(!model.model||!tf)throw Error("Reference model unavailable");
  const c=document.createElement("canvas");
  c.width=c.height=300;
  const g=c.getContext("2d");g.fillStyle="#ececec";g.fillRect(0,0,300,300);
  const w=image.naturalWidth,h=image.naturalHeight,k=Math.min(300/w,300/h);
  if(!Number.isFinite(k))throw Error("Image dimensions unavailable");
  g.drawImage(image,(300-w*k)/2,(300-h*k)/2,w*k,h*k);
  const input=tf.tidy(()=>tf.browser.fromPixels(c).expandDims(0));
  let features, pooled;
  try{
   features=await model.model.executeAsync(input,"FeatureExtractor/MobilenetV2/Conv_1/Relu6");
   pooled=features.mean([0,1,2]);
   const values=await pooled.data();
   if(values.length!==n)throw Error("Reference model changed");
   const norm=Math.hypot(...values);
   if(!norm)throw Error("No features");
   return Array.from(values,x=>Number((x/norm).toFixed(5)));
  }finally{input.dispose();features?.dispose();pooled?.dispose();c.width=c.height=1;}
 }
 function viaBlob(f){
  return new Promise((ok,no)=>{
   const img=new Image(),u=URL.createObjectURL(f);
   img.onload=async()=>{try{ok(await embed(img));}catch(e){no(e);}finally{URL.revokeObjectURL(u);}};
   img.onerror=()=>{URL.revokeObjectURL(u);no(Error("Image decode failed"));};img.src=u;
  });
 }
 async function run(work){
  if(busy)return;busy=true;
  const t=++ticket;
  set("Image comparison in progress…");
  try{await work(t);}catch{if(t===ticket)set("Image comparison unavailable. You can still log the item manually.");}finally{busy=false;}
 }
 $("catalog-add").onclick=()=>{
  const label=$("catalog-label").value.trim(),input=$("catalog-image"), file=input.files[0];
  if(!label||!valid(file)){set("Add a reference label and a JPEG, PNG or WebP under 8 MB.");return;}
  if(rows.length>=max&&!rows.some(r=>r.label===label)){set("The reference catalogue has reached its limit.");return;}
  run(async t=>{
   const vector=await viaBlob(file);if(t!==ticket)return;
   if(persist([...rows.filter(r=>r.label!==label),{label,vector}])){
    $("catalog-label").value="";input.value="";set("Reference saved on this browser.");
   }else set("This browser could not save the reference.");
  });
 };
 $("catalog-match").onclick=()=>{
  const img=$("preview");
  if(img.hidden||!img.naturalWidth){set("Load a clear item photo first.");return;}
  if(rows.length<2){set("Add at least two reference items to compare.");return;}
  matches.replaceChildren();
  run(async t=>{
   const v=await embed(img);if(t!==ticket)return;
   const near=rows.map(({label,vector})=>({label,score:v.reduce((a,x,i)=>a+x*vector[i],0)}))
    .filter(x=>x.score>=.72).sort((a,b)=>b.score-a.score).slice(0,3);
   if(!near.length){set("No useful visual match. Use a label or describe the item yourself.");return;}
   set("Possible look-alikes only. Confirm the item by other details.");
   matches.replaceChildren(...near.map(({label})=>{
    const li=document.createElement("li"), b=document.createElement("button");
    b.type="button";b.textContent=L("Use as a look-alike tag");
    b.onclick=()=>{
     const tags=$("tags"), value=[tags.value.trim(),"look-alike: "+label].filter(Boolean).join(", ");
     if(!tags.disabled&&value.length<=160){tags.value=value;set("Look-alike tag added, not a confirmed identity.");matches.replaceChildren();}
    };
    li.append(label,b);return li;
   }));
  });
 };
 document.addEventListener("ns:locale",render);
 window.tendCatalog=Object.freeze({reset});
 render();
})();
