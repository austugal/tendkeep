"""Verify actual file structures, formula protection and accented text."""
import csv
import json
from pathlib import Path
import subprocess
import shutil
import tempfile
import zipfile
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d:
    p=Path(d)
    subprocess.run(["node","-e","""
      const fs=require('node:fs');global.window=global;
      require('./reports.js');
      (async()=>{for(const t of ['csv','xlsx','xml','pdf','docx','json']){
        let x=TendReports.build(t,{title:'Relatório TendKeep',columns:[{key:'status',label:'Estado'},{key:'category',label:'Categoria'}],
             rows:[{status:'Em revisão',category:'Óculos & óculos de sol'},{status:' =HYPERLINK("https://example.invalid","no")',category:'Outros'}]});
        fs.writeFileSync(process.argv[1]+'/report.'+t,Buffer.from(await x.arrayBuffer()));
      }})().catch(err=>{console.error(err);process.exit(1)});
    """, d],cwd=ROOT,check=True)
    with (p/"report.csv").open(newline="",encoding="utf-8-sig") as f:
        rows=list(csv.reader(f))
        assert rows[1]==["Em revisão","Óculos & óculos de sol"]
        assert rows[2][0].startswith("' =HYPERLINK")
    assert json.loads((p/"report.json").read_text())["rows"][0]["status"]=="Em revisão"
    assert ET.parse(p/"report.xml").find('./record/field[@key="category"]').text=="Óculos & óculos de sol"
    for fmt,document in [("xlsx","xl/worksheets/sheet1.xml"),("docx","word/document.xml")]:
        with zipfile.ZipFile(p/("report."+fmt)) as z:
            assert z.testzip() is None
            for name in z.namelist():
                ET.fromstring(z.read(name))
            xml=z.read(document).decode()
            assert "Óculos &amp; óculos de sol" in xml
            if fmt=="xlsx":
                assert 't="inlineStr"' in xml and "<f>" not in xml
    try:
        from openpyxl import load_workbook
        from docx import Document
    except ImportError:
        pass
    else:
        wb=load_workbook(p/"report.xlsx")
        assert wb.active["A3"].data_type == "s" and wb.active["B2"].value == "Óculos & óculos de sol"
        doc=Document(p/"report.docx")
        assert doc.tables[0].cell(1,1).text == "Óculos & óculos de sol"
    pdf=(p/"report.pdf").read_bytes()
    assert pdf.startswith(b"%PDF-1.4") and pdf.endswith(b"%%EOF\n")
    xref=int(pdf.rsplit(b"startxref\n",1)[1].splitlines()[0])
    assert pdf[xref:xref+4]==b"xref"
    if shutil.which("pdftotext"):
        rendered=subprocess.check_output(["pdftotext",str(p/"report.pdf"),"-"],text=True)
        assert "Relatório TendKeep" in rendered and "Óculos" in rendered
print("PASS: six concrete file formats, valid office ZIP/XML, PDF cross-reference, and CSV formula guard")
