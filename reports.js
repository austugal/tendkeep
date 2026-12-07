/* TendKeep's local report writers. No network calls, macros or spreadsheet formulas. */
(()=>{
 "use strict";
 const bytes=s=>new TextEncoder().encode(s);
 const clean=s=>String(s??"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,"");
 const xml=s=>clean(s).replace(/[<>&"']/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&apos;"}[c]));
 function csv(s){
  const v=clean(s);
  return '"'+(/^[\s\u200b\ufeff]*[=+\-@\t\r\n]/u.test(v.normalize("NFKC"))?"'":"")+v.replace(/"/g,'""')+'"';
 }
 const mime={csv:"text/csv;charset=utf-8",json:"application/json",xml:"application/xml",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",pdf:"application/pdf"};
 const xmlDecl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const rels='http://schemas.openxmlformats.org/package/2006/relationships';
 const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const typeRoot='http://schemas.openxmlformats.org/package/2006/content-types';
 const sheetNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const wordNs='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 function join(parts){
  const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
  let i=0;for(const p of parts){out.set(p,i);i+=p.length}return out;
 }
 function crc32(a){
  let x=0xffffffff;
  for(const b of a){x^=b;for(let i=0;i<8;i++)x=(x>>>1)^(x&1?0xedb88320:0);}
  return (x^0xffffffff)>>>0;
 }
 function zip(files){
  let offset=0;const archive=[],central=[];
  function header(length){const a=new Uint8Array(length),d=new DataView(a.buffer);return [a,(i,v)=>d.setUint16(i,v,true),(i,v)=>d.setUint32(i,v,true)];}
  for(const [path,text] of Object.entries(files)){
   const n=bytes(path), data=bytes(text), crc=crc32(data);
   const [local,l2,l4]=header(30);
   l4(0,0x04034b50);l2(4,20);l2(12,33);l4(14,crc);l4(18,data.length);l4(22,data.length);l2(26,n.length);
   archive.push(local,n,data);
   const [dir,d2,d4]=header(46);
   d4(0,0x02014b50);d2(4,20);d2(6,20);d2(14,33);d4(16,crc);d4(20,data.length);d4(24,data.length);d2(28,n.length);d4(42,offset);
   central.push(dir,n);offset+=local.length+n.length+data.length;
  }
  const [end,e2,e4]=header(22), n=Object.keys(files).length;
  e4(0,0x06054b50);e2(8,n);e2(10,n);e4(12,central.reduce((a,b)=>a+b.length,0));e4(16,offset);
  return join([...archive,...central,end]);
 }
 function rootRel(target){return xmlDecl+'<Relationships xmlns="'+rels+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="'+target+'"/></Relationships>';}
 function contentTypes(items){
  return xmlDecl+'<Types xmlns="'+typeRoot+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+items.map(([name,type])=>'<Override PartName="/'+name+'" ContentType="'+type+'"/>').join("")+'</Types>';
 }
 function excel(matrix){
  const sheet=xmlDecl+'<worksheet xmlns="'+sheetNs+'"><sheetData>'+matrix.map((row,i)=>'<row r="'+(i+1)+'">'+row.map(v=>'<c t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join("")+'</row>').join("")+'</sheetData></worksheet>';
  return zip({
   "[Content_Types].xml":contentTypes([["xl/workbook.xml","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"],["xl/worksheets/sheet1.xml","application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"]]),
   "_rels/.rels":rootRel("xl/workbook.xml"),
   "xl/workbook.xml":xmlDecl+'<workbook xmlns="'+sheetNs+'" xmlns:r="'+office+'"><sheets><sheet name="TendKeep" sheetId="1" r:id="rId1"/></sheets></workbook>',
   "xl/_rels/workbook.xml.rels":xmlDecl+'<Relationships xmlns="'+rels+'"><Relationship Id="rId1" Type="'+office+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
   "xl/worksheets/sheet1.xml":sheet
  });
 }
 function word(title,stamp,columns,rows){
  const p=(s,b=false)=>'<w:p><w:r>'+(b?'<w:rPr><w:b/></w:rPr>':'')+'<w:t xml:space="preserve">'+xml(s)+'</w:t></w:r></w:p>';
  const content=p(title,true)+p(stamp)+"<w:tbl><w:tblPr><w:tblW w:w=\"0\" w:type=\"auto\"/></w:tblPr><w:tblGrid>"+columns.map(()=>'<w:gridCol w:w="'+Math.floor(13700/columns.length)+'"/>').join("")+"</w:tblGrid>"+
   [columns.map(c=>c.label),...rows].map((r,i)=>"<w:tr>"+(i===0?"<w:trPr><w:tblHeader/></w:trPr>":"")+r.map(v=>"<w:tc>"+p(v,i===0)+"</w:tc>").join("")+"</w:tr>").join("")+'</w:tbl><w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr>';
  return zip({"[Content_Types].xml":contentTypes([["word/document.xml","application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"]]),"_rels/.rels":rootRel("word/document.xml"),"word/document.xml":xmlDecl+'<w:document xmlns:w="'+wordNs+'"><w:body>'+content+'</w:body></w:document>'});
 }
 const winAnsi={"€":128,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"…":133,"Œ":140,"œ":156,"Ÿ":159};
 function pdfHex(s){
  return Array.from(clean(s).normalize("NFC"),c=>{
   const n=c.charCodeAt(0),v=n>=32&&n<=255?n:winAnsi[c]??63;
   return v.toString(16).padStart(2,"0");
  }).join("");
 }
 function pdf(title,stamp,columns,rows){
  const lines=rows.flatMap((r,i)=>[
   String(i+1)+". "+columns.map((c,j)=>c.label+": "+r[j]).join("  |  ")
  ]).flatMap(s=>s.match(/.{1,55}(?:\s|$)|.{1,55}/g)||[""]);
  const pages=[];for(let i=0;i<Math.max(1,lines.length);i+=43)pages.push(lines.slice(i,i+43));
  const objects=[
   '<< /Type /Catalog /Pages 2 0 R >>',
   '<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(4+i*2)+' 0 R').join(' ')+'] >>',
   '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  ];
  pages.forEach((ls,i)=>{
   const stream='BT /F1 17 Tf 40 803 Td <'+pdfHex(title)+'> Tj /F1 10 Tf 0 -21 Td <'+pdfHex(stamp+"  |  "+(i+1)+"/"+pages.length)+'> Tj 0 -19 Td '+ls.map(l=>'<'+pdfHex(l)+'> Tj 0 -15 Td').join('\n')+' ET\n';
   objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(5+i*2)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
  });
  let file='%PDF-1.4\n', offsets=[0];
  objects.forEach((obj,i)=>{offsets.push(file.length);file+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'});
  const x=file.length;
  file+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF\n';
  return bytes(file);
 }
 function build(format,{title,columns,rows}){
  if(!Object.hasOwn(mime,format)||!columns.length||columns.length>20||rows.length>500)throw Error("Invalid report scope");
  const stamp=new Date().toISOString(), matrix=rows.map(row=>columns.map(c=>clean(row[c.key])));
  const table=[columns.map(c=>clean(c.label)),...matrix];
  let out;
  if(format==="csv")out="\ufeff"+table.map(r=>r.map(csv).join(",")).join("\r\n");
  else if(format==="json")out=JSON.stringify({title,generated_at:stamp,rows:matrix.map(r=>Object.fromEntries(columns.map((c,i)=>[c.key,r[i]])))},null,2);
  else if(format==="xml")out=xmlDecl+'<tendkeep-report generated-at="'+xml(stamp)+'" title="'+xml(title)+'">'+matrix.map(r=>'<record>'+r.map((v,i)=>'<field key="'+xml(columns[i].key)+'">'+xml(v)+'</field>').join("")+'</record>').join("")+'</tendkeep-report>';
  else if(format==="xlsx")out=excel(table);
  else if(format==="docx")out=word(title,stamp,columns,matrix);
  else out=pdf(title,stamp,columns,matrix);
  return new Blob([out],{type:mime[format]});
 }
 function download(format,report){
  const url=URL.createObjectURL(build(format,report)),a=document.createElement("a");
  a.href=url;a.download="TendKeep-report."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
 }
 window.TendReports=Object.freeze({build,download});
})();
