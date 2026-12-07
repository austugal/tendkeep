"""Browser acceptance tests; uses downloaded FrameReview model assets for optional vision."""
import json
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
here=Path(__file__).parent.resolve()
mirror=os.environ.get("FR_TEST_ASSETS")
coffee=os.environ.get("FR_TEST_PHOTO")
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.environ.get("FR_BROWSER") or None,args=["--no-sandbox"]) as browser:
        p=browser.new_page(viewport={"width":390,"height":844},accept_downloads=True)
        errors=[]; egress=[]
        p.on("pageerror",lambda e: errors.append(str(e)))
        def route(r):
            u=r.request.url
            egress.append((r.request.method,u))
            if mirror and (u.startswith("https://cdn.jsdelivr.net/") or u.startswith("https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/")):
                return r.fulfill(path=Path(mirror)/u.split("/")[-1],headers={"Access-Control-Allow-Origin":"*"})
            r.abort()
        p.route("https://**/*",route)
        dr_url=os.environ.get("DR_URL")
        p.route("http://**/*",lambda r:r.continue_() if dr_url and urlparse(r.request.url).netloc==urlparse(dr_url).netloc else route(r))
        entry=dr_url or Path(os.environ.get("DR_APP",here/"index.html")).resolve().as_uri()
        p.goto(entry)
        assert p.title().startswith("TendKeep")
        assert not egress, egress
        assert p.locator(".overview").evaluate("(e)=>e.naturalWidth")>0
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        p.locator("#sectors-tab").click()
        assert p.locator(".sectors article").count()==10
        p.locator("#desk-tab").click()
        p.locator("#samples").click()
        assert p.locator("#active-count").inner_text()=="3"
        p.locator("#search").fill("black charger braided")
        assert p.locator("#results .row").count()==1
        assert "Matched:" in p.locator("#results").inner_text()
        p.locator("#search").fill("purple umbrella")
        assert "No strong match" in p.locator("#results-summary").inner_text()
        p.locator("#search").fill("black charger")
        p.get_by_role("button",name="Open",exact=True).click()
        p.get_by_label("Next status").select_option("Returned")
        p.get_by_label("Reason or next action").fill("Owner confirmed in person")
        p.get_by_role("button",name="Save status").click()
        assert p.get_by_text("Confirm staff verification or approval").is_visible()
        p.get_by_label("Verification or approval confirmed by staff").check()
        p.get_by_role("button",name="Save status").click()
        p.get_by_role("button",name="Back to queue").click()
        assert p.locator("#closed-count").inner_text()=="1"
        p.reload()
        assert p.locator("#closed-count").inner_text()=="1"
        p.locator("#sensitive").check()
        assert p.locator("#photo-fields").is_hidden()
        for field,val in {"location":"Lockbox B","team":"Security","action":"Verify claim via desk protocol"}.items():
            p.locator("#"+field).fill(val)
        p.get_by_role("button",name="Save confirmed record").click()
        assert "Restricted item" in p.locator("#results").inner_text()
        p.locator("#export").click()
        with p.expect_download() as e: p.locator("#download").click()
        payload=json.loads(Path(e.value.path()).read_text())
        assert len(payload["items"])==1 and not payload["items"][0]["demo"] and all("events" not in x and "tags" not in x for x in payload["items"])
        assert all(x["state"]!="Returned" for x in payload["items"])
        assert not egress, egress
        def add(kind,title,loc,tags="",due=""):
            p.locator("#type").select_option(kind)
            p.locator("#title").fill(title)
            p.locator("#location").fill(loc)
            p.locator("#team").fill("Reception")
            p.locator("#action").fill("Follow up with next shift")
            p.locator("#tags").fill(tags)
            if due:p.locator("#due").fill(due)
            p.get_by_role("button",name="Save confirmed record").click()
        add("inquiry","Black charger inquiry","Lobby","USB-C")
        p.locator("#search").fill("charger inquiry")
        p.get_by_role("button",name="Open",exact=True).click()
        p.get_by_label("Next status").select_option("Possible match")
        p.get_by_label("Reason or next action").fill("Check candidate")
        p.get_by_role("button",name="Save status").click()
        assert p.get_by_text("Link a found item, or keep the inquiry open.").is_visible()
        p.get_by_role("button",name="Back to queue").click()
        add("found","Black USB-C charger","Bin C01","black braided cable")
        add("found","Black USB-C charger","Bin C02","black braided cable")
        p.locator("#search").fill("black braided charger")
        p.locator("#kind").select_option("found")
        assert p.locator("#results .row").count()==2
        assert {"Bin C01","Bin C02"} <= {r.split(" · ")[0] for r in p.locator("#results .row small:nth-of-type(2)").all_inner_texts()}
        p.locator("#kind").select_option("inquiry")
        p.get_by_role("button",name="Open",exact=True).click()
        p.get_by_label("Next status").select_option("Possible match")
        p.get_by_label("Candidate found item").select_option(label="Black USB-C charger · Bin C01")
        p.get_by_label("Reason or next action").fill("Verify details with claimant")
        p.get_by_role("button",name="Save status").click()
        assert p.locator("#detail-content").get_by_text("Possible match",exact=True).is_visible()
        p.get_by_role("button",name="Back to queue").click()
        add("loan","Borrowed laptop","Loan desk",due="2020-01-01T10:00")
        assert p.locator("#due-count").inner_text()=="1"
        with p.expect_download() as e: p.locator("#backup").click()
        backup=Path(e.value.path()).read_bytes()
        new=browser.new_page()
        new.goto(entry)
        files=lambda data: {"name":"deskrelay-backup.json","mimeType":"application/json","buffer":data}
        new.locator("#restore").set_input_files(files(b"invalid"))
        new.get_by_role("status").filter(has_text="Restore rejected").wait_for()
        new.locator("#restore").set_input_files(files(backup))
        new.locator("#apply-restore").click()
        assert new.locator("#active-count").inner_text()=="5"
        new.locator("#restore").set_input_files(files(backup))
        new.get_by_role("status").filter(has_text="No new records").wait_for()
        new.close()
        if mirror and coffee:
            p.locator("#photo").set_input_files(coffee)
            p.locator("#suggest:enabled").wait_for()
            p.locator("#suggest").click()
            p.wait_for_function("() => !document.querySelector('#apply').hidden",timeout=60000)
            before=p.locator("#tags").input_value()
            assert before==""
            assert "cup" in p.locator("#vision-state").inner_text()
            p.locator("#apply").click()
            assert "cup" in p.locator("#tags").input_value()
            p.locator("#catalog-tools summary").first.click()
            p.locator("#catalog-label").fill("Reference cup")
            p.locator("#catalog-image").set_input_files(coffee)
            p.get_by_role("button",name="Add reference",exact=True).click()
            p.get_by_text("Reference saved on this browser.",exact=True).wait_for(timeout=45000)
            from base64 import b64decode
            raw=p.evaluate("""()=>{const c=document.createElement('canvas');c.width=300;c.height=300;
              const x=c.getContext('2d');x.fillStyle='#153040';x.fillRect(0,0,300,300);
              x.fillStyle='#ffee00';x.fillRect(40,50,220,90);return c.toDataURL().split(',')[1]}""")
            p.locator("#catalog-label").fill("Reference yellow plate")
            p.locator("#catalog-image").set_input_files({"name":"placeholder.png","mimeType":"image/png","buffer":b64decode(raw)})
            p.get_by_role("button",name="Add reference",exact=True).click()
            p.get_by_text("Reference saved on this browser.",exact=True).wait_for(timeout=45000)
            p.get_by_role("button",name="Find look-alikes",exact=True).click()
            p.locator("#catalog-matches li").first.wait_for(timeout=45000)
            assert "Reference cup" in p.locator("#catalog-matches li").first.inner_text()
            p.locator("#catalog-matches li").first.get_by_role("button",name="Use as a look-alike tag").click()
            assert "look-alike: Reference cup" in p.locator("#tags").input_value()
            stored=p.evaluate("JSON.parse(localStorage.getItem('tendkeep.visual-catalog.v1'))")
            assert len(stored)==2 and all(set(e)=={"label","vector"} and len(e["vector"])==1280 for e in stored)
            opaque_coffee=__import__("base64").b64encode(Path(coffee).read_bytes()).decode()
            p.evaluate("""async data=>{
              const i=new Image();i.src='data:image/png;base64,'+data;await i.decode();
              Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async spec=>{
                if(spec.audio!==false)throw Error('Unexpected microphone request');
                const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;
                const g=c.getContext('2d');const draw=()=>g.drawImage(i,0,0);
                draw();window.demoLive=c.captureStream(12);setInterval(draw,90);return window.demoLive;
              }});
            }""",opaque_coffee)
            before_tag=p.locator("#tags").input_value()
            p.get_by_role("button",name="Use camera",exact=True).click()
            p.locator("#live-camera-toggle:enabled").wait_for()
            p.get_by_role("button",name="Live suggestions",exact=True).click()
            p.get_by_text("Live possibilities: cup",exact=True).wait_for(timeout=45000)
            assert p.locator("#live-camera-toggle").get_attribute("aria-pressed")=="true"
            assert p.locator("#tags").input_value()==before_tag
            p.get_by_role("button",name="Close camera",exact=True).click()
            assert p.evaluate("window.demoLive.getTracks().every(t=>t.readyState==='ended')")
            assert p.locator("#live-camera-toggle").get_attribute("aria-pressed")=="false"
            assert all(method=="GET" for method,_ in egress),egress
            p.route("https://**/*",lambda r:r.abort())
            p.reload()
            p.locator("#photo").set_input_files(coffee)
            p.locator("#suggest:enabled").wait_for()
            p.locator("#suggest").click()
            p.get_by_text("AI unavailable. You can still save the record manually.").wait_for(timeout=16000)
            p.locator("#title").fill("Manual entry")
            p.locator("#location").fill("Desk shelf")
            p.locator("#team").fill("Reception")
            p.locator("#action").fill("Review claim")
            p.get_by_role("button",name="Save confirmed record").click()
            assert "Manual entry" in p.locator("#results").inner_text()
        assert not errors,errors
        print("PASS: mobile layout, ten sector examples, search, staff release gate, local persistence, restricted items, safe handover export, restore, ambiguous matches, overdue loans, AI suggestion, and manual fallback")
