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
        print("PASS: localized examples and search in EN / ES / PT-PT, PWA manifest and icons, offline save and reload")
