"""Real browser OCR, camera interaction and searchable approved model tags; fictional fixtures."""
import base64
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

url=os.environ["DR_URL"]
origin=urlparse(url).netloc

def fixture(p, text):
    b64=p.evaluate("""text=>{
      const c=document.createElement('canvas');c.width=1350;c.height=440;
      const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);
      g.fillStyle='black';g.font='72px sans-serif';g.fillText(text,60,220);
      return c.toDataURL('image/png').split(',')[1];
    }""",text)
    return {"name":"synthetic-label.png","mimeType":"image/png","buffer":base64.b64decode(b64)}

with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.environ.get("FR_BROWSER") or None,args=["--no-sandbox"]) as browser:
        p=browser.new_page(viewport={"width":390,"height":844})
        attempts=[]
        def route(r):
            if r.request.method=="GET" and urlparse(r.request.url).netloc==origin:
                return r.continue_()
            attempts.append((r.request.method,r.request.url))
            r.abort()
        p.route("**/*",route)
        p.goto(url)
        assert p.locator("#open-team").is_hidden()
        assert p.locator("#stage-team").is_hidden()
        for label,model in [
            ("Model Name: iPhone 15 Pro","iPhone 15 Pro"),
            ("MODEL: SM-S928B/DS","Samsung Galaxy S24 Ultra"),
            ("Model: Redmi Note 13 Pro 5G","Xiaomi Redmi Note 13 Pro 5G")
        ]:
            p.locator("#photo").set_input_files(fixture(p,label))
            p.locator("#phone-confirm").wait_for(timeout=42000)
            assert model in p.locator("#phone-findings").inner_text()
            assert p.locator("#tags").input_value()==""
            p.locator("#phone-confirm").click()
            assert p.locator("#tags").input_value()==model
            assert p.locator("#category").input_value()=="phone"
            for key,val in {"title":"Found smartphone","location":"Cabinet B04","team":"Reception","action":"Verify claim"}.items():
                p.locator("#"+key).fill(val)
            p.get_by_role("button",name="Save confirmed record").click()
            p.locator("#search").fill(model)
            assert p.locator("#results .row").count()==1
        p.locator("#photo").set_input_files(fixture(p,"USB-C Charger"))
        p.get_by_role("button",name="Use suggested item category").click()
        assert p.locator("#category").input_value()=="charger"
        for key,val in {"title":"Black adapter","location":"Cabinet","team":"Desk","action":"Verify claim"}.items():
            p.locator("#"+key).fill(val)
        p.get_by_role("button",name="Save confirmed record").click()
        p.locator("#category-filter").select_option("charger")
        assert p.locator("#results .row").count()==1
        assert p.get_by_text("Black adapter",exact=True).is_visible()
        p.get_by_role("button",name="Queue report",exact=True).click()
        assert "1 shown" in p.locator("#report-scope").inner_text()
        with p.expect_download() as downloaded:
            p.get_by_role("button",name="Download report",exact=True).click()
        report=downloaded.value.path().read_text(encoding="utf-8-sig")
        assert "Chargers and cables" in report and "Black adapter" not in report and "Phones" not in report
        p.locator("#title").fill("SHOULD NOT BE SAVED")
        p.locator("#tags").fill("SHOULD NOT BE SAVED")
        p.locator("#category").select_option("id")
        assert p.locator("#photo-fields").is_hidden()
        assert p.locator("#title").is_disabled() and p.locator("#action").is_disabled()
        for key,val in {"location":"Restricted box","team":"Desk"}.items():
            p.locator("#"+key).fill(val)
        p.get_by_role("button",name="Save confirmed record").click()
        p.locator("#category-filter").select_option("id")
        assert p.get_by_text("Restricted identity document",exact=True).is_visible()
        assert "SHOULD NOT BE SAVED" not in p.locator("#results").inner_text()
        p.locator("#category-filter").select_option("all")
        p.locator("#photo").set_input_files(fixture(p,"Unmarked phone — no model label"))
        p.get_by_text("No reliable exact model.",exact=False).wait_for(timeout=42000)
        assert p.locator("#phone-confirm").is_hidden()
        assert p.locator("#tags").input_value()==""
        assert not attempts,attempts

        p.evaluate("""() => {
          Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async spec=>{
           if(spec.audio!==false || spec.video.facingMode.ideal!=='environment') throw Error('Wrong camera request');
           const c=document.createElement('canvas');c.width=1350;c.height=440;
           const g=c.getContext('2d');const draw=()=>{g.fillStyle='white';g.fillRect(0,0,1350,440);
           g.fillStyle='black';g.font='72px sans-serif';g.fillText('Model: iPhone 15 Pro',65,215)};
           draw(); window.cameraFixtureStream=c.captureStream(12);
           setInterval(draw,90);return window.cameraFixtureStream;
          }});
        }""")
        p.locator("#camera-open").click()
        p.locator("#camera-capture:enabled").wait_for()
        p.locator("#camera-capture").click()
        p.locator("#phone-confirm").wait_for(timeout=42000)
        assert "iPhone 15 Pro" in p.locator("#phone-findings").inner_text()
        assert p.evaluate("window.cameraFixtureStream.getTracks().every(t=>t.readyState==='ended')")
        assert not attempts,attempts
        print("PASS: real on-device OCR, iPhone/Samsung/Redmi, searchable confirmation, uncertain fallback, simulated rear-camera capture and no egress")
