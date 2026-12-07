"""Browser checks for language switching, manifest and offline manual operation."""
import os
from playwright.sync_api import sync_playwright
url=os.environ["DR_URL"]
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.environ.get("FR_BROWSER") or None,args=["--no-sandbox"]) as browser:
        ctx=browser.new_context(viewport={"width":390,"height":844})
        p=ctx.new_page()
        p.goto(url)
        p.wait_for_function("() => !!navigator.serviceWorker.controller")
        m=ctx.request.get(url+"manifest.webmanifest")
        assert m.ok and m.json()["display"]=="standalone" and len(m.json()["icons"])==2
        for item in m.json()["icons"]:
            icon=ctx.request.get(url+item["src"]);assert icon.ok and icon.body().startswith(b"\x89PNG")
        assert p.locator("#cover-title").inner_text()=="Find it.\nFollow it through."
        assert p.locator("#live-cover").is_visible()
        assert p.locator(".overview").is_hidden()
        assert p.locator('[data-hero-case="2"]').bounding_box()["y"] < 630
        assert p.locator(".cover-poster").evaluate("(e)=>getComputedStyle(e).backgroundColor")=="rgb(215, 238, 134)"
        p.locator("#cover-desk").click()
        assert p.locator("#desk-tab").evaluate("(e)=>document.activeElement===e")
        p.locator("#samples").click()
        for code, heading, selector, query, result in [
            ("es","Mesa de operaciones","Dónde encaja","cargador negro","Cargador USB-C negro"),
            ("pt-PT","Balcão de operações","Onde se aplica","carregador preto","Carregador USB-C preto"),
            ("en","Operations desk","Where it fits","black charger","Black USB-C charger")]:
            p.locator("#locale").select_option(code)
            assert p.locator("html").get_attribute("lang")==code
            p.locator("#type").select_option("inquiry")
            assert p.locator("#title").get_attribute("placeholder")=={
                "es": "Un cliente busca un cargador negro",
                "pt-PT": "Um cliente procura um carregador preto",
                "en": "Customer reports a black charger",
            }[code]
            p.locator("#type").select_option("found")
            p.get_by_role("button",name=heading,exact=True).wait_for()
            p.get_by_role("button",name=selector,exact=True).click()
            assert p.locator(".sectors article").count()==10
            p.get_by_role("button",name=heading,exact=True).click()
            p.locator("#search").fill(query)
            p.get_by_role("heading",name=result).wait_for()
            assert p.locator(".overview").evaluate("(e)=>e.naturalWidth")>0
        hero_repair=p.get_by_role("button",name="Explore repairs",exact=True)
        assert hero_repair.get_attribute("aria-expanded")=="false"
        hero_repair.focus()
        p.keyboard.press("Enter")
        assert p.locator("#tour").evaluate("(el) => el.open")
        assert hero_repair.get_attribute("aria-expanded")=="true"
        assert p.locator("#tour summary").evaluate("(el) => el===document.activeElement")
        assert p.locator("#tour-title").inner_text()=="Loose door hinge"
        assert p.locator("#live-cover").get_attribute("data-scene")=="1"
        assert p.locator(".cover-object-b").evaluate("(el)=>getComputedStyle(el).visibility")=="visible"
        assert p.locator("#tour-next").evaluate("""el => {
            el.click(); const [motion]=document.querySelector('.field-story').getAnimations();
            return motion?.effect.getKeyframes()[0].transform==='translateX(12px)';
        }""")
        assert p.locator("#tour-view").get_attribute("data-step")=="1"
        assert p.locator("#tour-prev").evaluate("""el => {
            el.click(); const [motion]=document.querySelector('.field-story').getAnimations();
            return motion?.effect.getKeyframes()[0].transform==='translateX(-12px)';
        }""")
        assert p.locator("[data-tour-case='0']").evaluate("""el => {
            el.click(); const active=document.querySelector('.field-drawing:not([hidden])');
            return active.getAnimations()[0]?.effect.getKeyframes()[0].transform.includes('scale(0.93)');
        }""")
        assert p.locator("#sectors-tab").evaluate("""el => {
            el.click(); return document.querySelector('#sectors').getAnimations().length===1;
        }""")
        p.locator("#desk-tab").click()
        p.get_by_role("button",name="Equipment loans",exact=True).click()
        assert p.locator("#tour-title").inner_text()=="Projector kit"
        assert p.locator("#tour-ref").inner_text()=="01 / 03"
        p.locator("#tour-next").focus()
        p.keyboard.press("Enter")
        assert p.locator(".field-stages [aria-current=step]").inner_text()=="Hand it over"
        p.keyboard.press("Enter")
        assert "check the contents" in p.locator("#tour-action").inner_text()
        assert p.locator("#active-count").inner_text()=="3"
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        p.locator("#locale").select_option("es")
        assert p.get_by_role("button",name="Explorar reparaciones",exact=True).is_visible()
        assert p.locator("#tour-title").inner_text()=="Kit de proyector"
        assert "comprueba el contenido" in p.locator("#tour-action").inner_text()
        p.locator("#locale").select_option("pt-PT")
        assert p.get_by_role("button",name="Explorar reparações",exact=True).is_visible()
        assert p.locator("#tour-title").inner_text()=="Kit de projetor"
        assert "verifica o conteúdo" in p.locator("#tour-action").inner_text()
        p.locator("#artwork-archive summary").click()
        p.locator("#field-motion-toggle").click()
        assert p.locator(".overview").get_attribute("src").endswith("#still")
        p.locator("#locale").select_option("en")
        assert p.locator(".overview").get_attribute("src")=="tendkeep-overview.svg#still"
        p.locator("#field-motion-toggle").click()
        p.emulate_media(reduced_motion="reduce")
        p.locator("#tour-prev").click()
        assert p.locator(".field-story").evaluate("(el) => el.getAnimations().length")==0
        assert p.locator("#field-motion-toggle").is_hidden()
        assert p.locator("#sectors-tab").evaluate("el => { el.click(); return document.querySelector('#sectors').getAnimations().length===0; }")
        p.locator("#desk-tab").click()
        p.goto(url+"#tour")
        assert p.locator("#tour").evaluate("(el) => el.open")
        p.locator("#tour summary").click()
        ctx.set_offline(True)
        p.reload()
        p.get_by_role("heading",name="Shift queue").wait_for()
        assert p.locator("#active-count").inner_text()=="3"
        for key,val in {"title":"Offline item","location":"Shelf C","team":"Desk","action":"Verify claim"}.items():
            p.locator("#"+key).fill(val)
        p.get_by_role("button",name="Save confirmed record").click()
        p.get_by_role("heading",name="Offline item").wait_for()
        p.reload()
        p.get_by_role("heading",name="Offline item").wait_for()
        print("PASS: artwork buttons, directional and reduced motion, EN / ES / PT-PT, PWA manifest and icons, offline save and reload")
