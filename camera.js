(()=>{
 "use strict";
 const L=s=>(window.nsL||String)(s), $=id=>document.getElementById(id);
 const here=new URL("./vendor/ocr/",document.currentScript.src), asset=n=>new URL(n,here).href;
 const [open,panel,video,capture,close,native,cameraStatus,findings,confirmModel]=["camera-open","camera-panel","camera-preview","camera-capture","camera-stop","camera-native","camera-status","phone-findings","phone-confirm"].map($);
 if(!confirmModel)return;
 const liveToggle=$("live-camera-toggle"),overlay=$("live-camera-overlay"),liveLabel=$("live-camera-label");
 const acceptable=new Set(["backpack","suitcase","handbag","bicycle","bottle","cup","laptop","cell phone","book","umbrella","tie","keyboard","mouse","remote","sports ball","teddy bear","scissors","toothbrush"]);
 let live=false,liveEpoch=0,liveTimer=0,liveBusy=false;
 const sample=document.createElement("canvas");
 const sayLive=s=>{const message=L(s);if(liveLabel.textContent!==message)liveLabel.textContent=message;};
 function clearOverlay(){overlay.getContext("2d").clearRect(0,0,overlay.width,overlay.height);}
 function haltLive(){
  live=false;liveEpoch++;clearTimeout(liveTimer);
  liveToggle.setAttribute("aria-pressed","false");
  clearOverlay();sayLive("");sample.width=sample.height=1;
 }
 function drawMatches(hits){
  const w=overlay.width=sample.width,h=overlay.height=sample.height;
  const g=overlay.getContext("2d");
  g.lineWidth=Math.max(2,w/140);g.strokeStyle="#c1efba";g.font="bold "+Math.max(14,w/26)+"px system-ui";g.textBaseline="top";
  for(const hit of hits){
   const [x,y,a,b]=hit.bbox,label=L(hit.class);
   const left=Math.max(0,Math.min(x,w-85)),top=Math.max(0,y-23);
   g.strokeRect(x,y,a,b);g.fillStyle="#1d382b";g.fillRect(left,top,Math.min(w-left,g.measureText(label).width+14),22);
   g.fillStyle="#fff";g.fillText(label,left+7,top+3,w-left-7);
  }
  const msg=[...new Set(hits.map(hit=>L(hit.class)))].join(", ");
  if(msg){
   const message=L("Live possibilities:")+" "+msg;
   if(liveLabel.textContent!==message)liveLabel.textContent=message;
  }else sayLive("No useful live suggestion yet.");
 }
 async function liveScan(token){
  if(token!==liveEpoch||!live||!stream||document.hidden)return;
  if(liveBusy||!video.videoWidth){liveTimer=setTimeout(()=>liveScan(token),250);return;}
  liveBusy=true;
  const began=performance.now();
  try{
   const model=await window.tendObjectModel();if(token!==liveEpoch||!live||!stream)return;
   const scale=Math.min(1,384/Math.max(video.videoWidth,video.videoHeight));
   sample.width=Math.max(1,Math.round(video.videoWidth*scale));
   sample.height=Math.max(1,Math.round(video.videoHeight*scale));
   sample.getContext("2d").drawImage(video,0,0,sample.width,sample.height);
   const hits=(await model.detect(sample,18,.62)).filter(h=>acceptable.has(h.class)).slice(0,3);
   if(token===liveEpoch&&live)drawMatches(hits);
  }catch{
   if(token===liveEpoch){haltLive();sayLive("Live suggestions unavailable. You can still take a photo.");}
  }finally{
   liveBusy=false;
   if(token===liveEpoch&&live&&stream)liveTimer=setTimeout(()=>liveScan(token),Math.max(220,900-(performance.now()-began)));
  }
 }
 liveToggle.onclick=()=>{
  if(live){haltLive();return;}
  if(!stream)return;
  live=true;liveToggle.setAttribute("aria-pressed","true");sayLive("Starting live suggestions on this device…");
  void liveScan(++liveEpoch);
 };
 let stream,cameraEpoch=0,analyzeEpoch=0,worker=null,model="",confirmed="",category="",engine;
 const note=s=>cameraStatus.textContent=L(s), result=s=>findings.textContent=L(s);
 const names=/\b(?:iPhone\s+(?:SE\s*\([23](?:nd|rd)\s+generation\)|1[1-7](?:\s+(?:Pro\s+Max|Pro|Plus|mini|Air)|e)?|X[RS]?(?:\s+Max)?|[678](?:\s+Plus)?)|(?:Samsung\s+)?Galaxy\s+(?:S\s*2[0-6](?:\s*(?:Ultra|Plus|FE)|\+)?|A\s*[0-9]{2}(?:\s*5G)?|Z\s+(?:Fold|Flip)\s*[2-7])|(?:Xiaomi\s+)?Redmi\s+(?:Note\s+1[0-5](?:\s+(?:Pro\s*\+|Pro|S))?(?:\s+5G)?|1[0-5](?:[AC])?(?:\s+5G)?)|(?:Google\s+)?Pixel\s+(?:[6-9]|10)(?:\s+(?:Pro\s+XL|Pro\s+Fold|Pro))?)(?=$|[^a-z0-9])/gi;
 const skus=Object.freeze({A2846:"iPhone 15",A3089:"iPhone 15",A3092:"iPhone 15",A3090:"iPhone 15","SM-S921B":"Samsung Galaxy S24","SM-S928B":"Samsung Galaxy S24 Ultra"});
 function standard(x){
  return x.trim().replace(/\s+/g," ").replace(/^(?:xiaomi\s+)?redmi/i,"Xiaomi Redmi").replace(/^(?:samsung\s+)?galaxy/i,"Samsung Galaxy").replace(/^(?:google\s+)?pixel/i,"Google Pixel").replace(/^iphone/i,"iPhone").replace(/\b([SA])\s+(\d)/gi,"$1$2")
   .replace(/\b(pro|max|ultra|note|plus|fold|flip|air)\b/gi,v=>v[0].toUpperCase()+v.slice(1).toLowerCase()).replace(/\b(?:FE|SE|5G|XL)\b/gi,v=>v.toUpperCase());
 }
 function classify(raw,score){
  if(typeof raw!=="string"||!Number.isFinite(score)||score<78)return {kind:"unclear"};
  const t=raw.slice(0,3200).normalize("NFKC").replace(/[‐‑‒–—−]/g,"-");
  const out=new Map(),add=(name,kind)=>{const label=standard(name),k=label.toLowerCase();if(!out.has(k)||kind==="sku")out.set(k,{kind,label});};
  for(const m of t.matchAll(names)){
   const tail=t.slice(m.index+m[0].length);
   if(!/^\s*(?:(?:pro|plus|ultra|max|mini|lite|fe|5g|air|fold|xl)\b|\+)/i.test(tail))add(m[0],"label");
  }
  for(const m of t.matchAll(/\b(?:A\d{4}|SM-S\d{3}B)(?:\/DS)?\b/gi)){
   const k=m[0].replace(/\/DS$/i,"").toUpperCase();
   if(skus[k])add(skus[k],"sku");
  }
  return out.size===1?[...out.values()][0]:{kind:out.size?"conflict":"unclear"};
 }
 const categories={
  charger:/\b(?:USB[- ]?C charger|wall charger|AC power adapter|charging cable|cargador USB|carregador USB)\b/i,
  eyewear:/\b(?:sunglasses|oculos de sol|gafas de sol|prescription glasses)\b/i,
  wallet:/\b(?:leather wallet|card holder|monedero|porta[- ]moedas)\b/i,
  clothing:/\b(?:T[- ]shirt|cotton hoodie|denim jeans|fleece jacket|camiseta|sweatshirt)\b/i,
  bags:/\b(?:travel backpack|carry[- ]on luggage|maleta de viaje|mala de viagem)\b/i
 };
 function labelCategory(raw,score){
  if(typeof raw!=="string"||!Number.isFinite(score)||score<78)return "";
  const t=raw.slice(0,3200).normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const hits=Object.entries(categories).filter(([,pattern])=>pattern.test(t));
  return hits.length===1?hits[0][0]:"";
 }
 function stop(){
  haltLive();liveToggle.disabled=true;
  cameraEpoch++;stream?.getTracks().forEach(t=>t.stop());stream=null;
  video.srcObject=null;panel.hidden=true;capture.disabled=true;open.disabled=false;
 }
 function stopOcr(){
  const w=worker;worker=null;if(w)void w.terminate().catch(()=>{});
 }
 function reset(){
  analyzeEpoch++;stop();stopOcr();model="";confirmed="";category="";confirmModel.hidden=true;confirmModel.textContent=L("Use confirmed model tag");result("");note("");
 }
 function sendFile(blob){
  const photo=$("photo"), ext={"image/png":"png","image/webp":"webp","image/jpeg":"jpg"}[blob.type];
  if(!ext||blob.size>8*1024*1024){note("Camera photo format not supported. Choose a JPEG, PNG or WebP under 8 MB.");return;}
  try{
   const dt=new DataTransfer();
   dt.items.add(new File([blob],"tendkeep-camera-"+Date.now()+"."+ext,{type:blob.type}));
   photo.files=dt.files;photo.dispatchEvent(new Event("change",{bubbles:true}));
   note("Photo captured. Checking visible labels.");
  }catch{note("Camera transfer unavailable. Save the photo and choose it with the file picker.");}
 }
 open.onclick=async()=>{
  if(!navigator.mediaDevices?.getUserMedia){note("Live camera unavailable. Use the device camera picker or choose a saved photo.");return;}
  const epoch=++cameraEpoch;
  panel.hidden=false;open.disabled=true;note("Allow camera access to take a photo.");
  try{
   const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920}},audio:false});
   if(epoch!==cameraEpoch){s.getTracks().forEach(t=>t.stop());return;}
   stream=s;video.srcObject=s;
   await video.play();
   if(epoch===cameraEpoch){capture.disabled=false;liveToggle.disabled=false;note("Frame the visible model label. Keep serial and IMEI numbers out of view.");}
  }catch{
   if(epoch===cameraEpoch){stop();note("Camera permission denied or unavailable. Use the device camera picker or a saved photo.");}
  }
 };
 capture.onclick=()=>{
  if(!stream||!video.videoWidth)return;
  capture.disabled=true;
  const c=document.createElement("canvas"), k=Math.min(1,1920/Math.max(video.videoWidth,video.videoHeight));
  c.width=Math.round(video.videoWidth*k);c.height=Math.round(video.videoHeight*k);
  c.getContext("2d").drawImage(video,0,0,c.width,c.height);
  stop();const epoch=cameraEpoch;
  c.toBlob(b=>{
   if(epoch===cameraEpoch){if(b)sendFile(b);else note("The camera could not capture a photo.");}
   c.width=c.height=1;
  },"image/jpeg",.92);
 };
 native.onchange=()=>{const f=native.files?.[0];native.value="";if(f){stop();sendFile(f);}};
 close.onclick=()=>{stop();note("Camera closed.");open.focus();};
 addEventListener("pagehide",reset);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
 function script(){
  if(window.Tesseract)return Promise.resolve();
  engine??=new Promise((resolve,reject)=>{
   const s=document.createElement("script");s.src=asset("tesseract.min.js");
   const fail=()=>{clearTimeout(timer);s.remove();reject(new Error("OCR runtime unavailable"));};
   const timer=setTimeout(fail,15000);
   s.onerror=fail;s.onload=()=>{clearTimeout(timer);window.Tesseract?resolve():fail();};
   document.head.append(s);
  }).catch(e=>{engine=null;throw e;});
  return engine;
 }
 async function analyze(file,image){
  const epoch=++analyzeEpoch;stopOcr();model="";category="";confirmModel.hidden=true;confirmModel.textContent=L("Use confirmed model tag");
  const cameraOrigin=/^tendkeep-camera-\d+\./.test(file.name),fallback=()=>{
   const b=$("suggest");if(epoch===analyzeEpoch&&cameraOrigin&&b&&!b.disabled)b.click();
  };
  result("Reading visible model text locally…");
  const canvas=document.createElement("canvas");
  let timeout,w;
  try{
   const scale=Math.min(1,1800/Math.max(image.naturalWidth,image.naturalHeight));
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
   const job=(async()=>{
    await script();
    if(epoch!==analyzeEpoch)throw new Error("Superseded");
    w=await window.Tesseract.createWorker("eng",1,{
     workerPath:asset("worker.min.js"),workerBlobURL:false,corePath:asset("tesseract-core-lstm.wasm.js"),langPath:here.href.replace(/\/$/,""),cacheMethod:"none"
    });
    if(epoch!==analyzeEpoch){void w.terminate().catch(()=>{});throw new Error("Superseded");}
    worker=w;
    await w.setParameters({tessedit_pageseg_mode:11});
    return w.recognize(canvas);
   })();
   const data=(await Promise.race([job,new Promise((_,no)=>{timeout=setTimeout(()=>no(new Error("OCR timeout")),40000);})])).data;
   if(epoch!==analyzeEpoch)return;
   const o=classify(data.text,data.confidence);
   if(o.label){
    model=o.label;
    findings.textContent=L(o.kind==="sku"?"Visible model code suggests:":"Visible label suggests:")+" "+model+". "+L("Confirm the exact model before saving.");
    confirmModel.hidden=false;
   }else if(o.kind!=="conflict"&&(category=labelCategory(data.text,data.confidence))){
    result("The visible text suggests an item category. Check it before saving.");
    confirmModel.textContent=L("Use suggested item category");
    confirmModel.hidden=false;
   }else{
    result(o.kind==="conflict"?"Several model names were visible. Confirm manually.":"No reliable exact model. Try a clear photo of the model-name screen or type it manually.");
    fallback();
   }
  }catch{
   if(epoch===analyzeEpoch){result("Local model reading unavailable. You can enter the model manually.");fallback();analyzeEpoch++;}
  }finally{clearTimeout(timeout);if(worker===w)stopOcr();canvas.width=canvas.height=1;}
 }
 confirmModel.onclick=()=>{
  const tags=$("tags");
  if(category){
   const ok=window.tendSuggestCategory?.(category);
   result(ok?"Category added. Review the record and save it.":"Your existing category was kept.");
   category="";confirmModel.hidden=true;return;
  }
  if(!model||tags.disabled)return;
  const value=[tags.value.trim(),model].filter(Boolean).join(", ");
  if(value.length>160){result("Not enough room in Search details. Remove a tag or enter the model manually.");return;}
  tags.value=value;window.tendSuggestCategory?.("phone");confirmed=model;model="";confirmModel.hidden=true;result("Model tag added. Review the record and save it.");
 };
 window.tendCamera=Object.freeze({reset,analyze,classify,confirmedModel:()=>confirmed});
})();
