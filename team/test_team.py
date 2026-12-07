"""Integration suite. Uses a loopback service and entirely invented records."""
import concurrent.futures
import io
import json
import os
from socketserver import ThreadingMixIn
import tempfile
from pathlib import Path
import threading
import unittest
from PIL import Image
from urllib import request, error
from wsgiref.simple_server import make_server, WSGIRequestHandler, WSGIServer
from server import add_user, admin_account, create_app, init_db, db_connect, clock_iso, prune

PASSWORD = "Synthetic-only Passphrase 42!"
SAMPLES = {"workflow": "Lost property", "title": "USB-C charger", "location": "Blue locker",
           "next_action": "Check the description", "assignee": "evening", "due": "2027-01-03"}


class Quiet(WSGIRequestHandler):
    def log_message(self, fmt, *args):
        pass


class ConcurrentWSGI(ThreadingMixIn, WSGIServer):
    daemon_threads=True


class TeamTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.db = Path(cls.tmp.name) / "synthetic.sqlite"
        init_db(cls.db)
        for username, team in (("desk", "demo"), ("evening", "demo"), ("outsider", "other")):
            add_user(cls.db, username, team, PASSWORD)
        cls.http = make_server("127.0.0.1", 0, lambda e,s: cls.app(e,s), server_class=ConcurrentWSGI, handler_class=Quiet)
        cls.origin = "http://127.0.0.1:" + str(cls.http.server_port)
        cls.app = create_app(cls.db, cls.origin)
        cls.worker = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.worker.start()

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown(); cls.http.server_close(); cls.worker.join(); cls.tmp.cleanup()

    def api(self, route, method="GET", body=None, cookie="", csrf="", origin=None):
        headers = {"Accept":"application/json","Cookie":cookie,"X-CSRF-Token":csrf}
        if method != "GET":
            headers["Origin"] = self.origin if origin is None else origin
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            headers["Content-Type"]="application/json"
        q=request.Request(self.origin+"/team/api/"+route, method=method, headers=headers, data=data)
        try:
            res=request.urlopen(q,timeout=10)
        except error.HTTPError as ex:
            res=ex
        with res:
            return res.status, json.loads(res.read()), res.headers

    def sign(self, user):
        code, data, headers = self.api("login","POST",{"username":user,"password":PASSWORD})
        self.assertEqual(code,200)
        value=headers["Set-Cookie"]
        for flag in ("Secure","HttpOnly","SameSite=Strict","Path=/"):
            self.assertIn(flag,value)
        self.assertEqual(headers["Cache-Control"],"no-store")
        return {"cookie":value.split(";")[0],"csrf":data["csrf"]}

    def test_api_security_and_atomic_updates(self):
        desk, other = self.sign("desk"), self.sign("outsider")
        self.assertEqual(self.api("records")[0],401)
        self.assertEqual(self.api("records","POST",SAMPLES,**{**desk,"csrf":""})[0],403)
        self.assertEqual(self.api("records","POST",SAMPLES,origin="https://attacker.invalid",**desk)[0],403)
        self.assertEqual(self.api("records","POST",{**SAMPLES,"photo":"foo"},**desk)[0],422)
        self.assertEqual(self.api("records","POST",{**SAMPLES,"assignee":"outsider"},**desk)[0],422)
        code, result, _=self.api("records","POST",SAMPLES,**desk)
        self.assertEqual(code,201,result)
        rec=result["record"]; route="records/"+rec["id"]
        self.assertEqual(rec["owner"],"desk")
        self.assertEqual(rec["category"],"")
        self.assertEqual(self.api(route)[0],401)
        self.assertEqual(self.api(route,**other)[0],404)
        self.assertEqual(self.api(route,**desk)[1]["record"]["title"],"USB-C charger")
        with request.urlopen(self.origin+"/team?record="+rec["id"]) as redirect:
            self.assertTrue(redirect.geturl().endswith("/team/?record="+rec["id"]))
        self.assertEqual(self.api(route,"PATCH",{"revision":1,"next_action":"Attempt"},**other)[0],404)
        self.assertEqual(self.api("records",**other)[1]["records"],[])
        self.assertEqual(self.api(route,"PATCH",{"revision":1,"state":"Returned"},**desk)[0],422)
        def race(label):
            return self.api(route,"PATCH",{"revision":1,"next_action":label},**desk)
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            outcomes=list(pool.map(race,["Next step A","Next step B"]))
        self.assertEqual(sorted(x[0] for x in outcomes),[200,409])
        conflict=next(data for code,data,_ in outcomes if code==409)
        self.assertEqual(conflict["record"]["revision"],2)
        closed=self.api(route,"PATCH",{"revision":2,"state":"Returned","confirmed":True},**desk)
        self.assertEqual(closed[0],200,closed[1])
        self.assertEqual(self.api(route,"PATCH",{"revision":3,"state":"Found"},**desk)[0],422)
        with db_connect(self.db) as con:
            self.assertEqual(con.execute("SELECT COUNT(*) FROM audit WHERE record_id=?",(rec["id"],)).fetchone()[0],3)
        with db_connect(self.db) as con, con:
            con.execute("UPDATE records SET created_at=? WHERE id=?",(clock_iso(-90),rec["id"]))
        self.assertEqual(self.api(route,**desk)[0],404)
        self.assertEqual(self.api("records",**desk)[1]["records"],[])
        self.assertEqual(self.api(route,"PATCH",{"revision":3,"state":"Found"},**desk)[0],404)
        self.assertEqual(prune(self.db),1)
        with db_connect(self.db) as con:
            self.assertEqual(con.execute("SELECT COUNT(*) FROM audit WHERE record_id=?",(rec["id"],)).fetchone()[0],0)
            self.assertFalse(con.execute("SELECT 1 FROM records WHERE id=?",(rec["id"],)).fetchone())
        self.assertEqual(self.api("logout","POST",**desk)[0],200)
        self.assertEqual(self.api("records",**desk)[0],401)
        evening=self.sign("evening")
        try:
            admin_account(self.db,"evening","disable")
            self.assertEqual(self.api("records",**evening)[0],401)
        finally:
            admin_account(self.db,"evening","enable")
        with request.urlopen(self.origin+"/") as root:
            self.assertIn(b'name="tendkeep-shared" content="enabled"',root.read())
        with self.assertRaises(error.HTTPError) as found:
            request.urlopen(self.origin+"/team/server.py")
        self.assertEqual(found.exception.code,404)

    @staticmethod
    def photo_fixture(format="JPEG", size=(128,64)):
        image=Image.new("RGB",size,(93,136,127))
        exif=Image.Exif();exif[270]="SYNTHETIC PRIVATE EXIF";exif[274]=6
        buf=io.BytesIO();image.save(buf,format,exif=exif)
        return buf.getvalue()

    def photo(self, record, method="GET", raw=None, mode="image/jpeg", revision=1, cookie="", csrf="", origin=None, confirmed=True, declared_length=None):
        headers={"Cookie":cookie,"X-CSRF-Token":csrf,"If-Match":f'"{revision}"'}
        if confirmed and method=="PUT":
            headers["X-TendKeep-Photo-Confirmed"]="true"
        if method!="GET":
            headers["Origin"]=self.origin if origin is None else origin
        if raw is not None:
            headers["Content-Type"]=mode
        if declared_length is not None:
            headers["Content-Length"]=str(declared_length)
        q=request.Request(self.origin+"/team/api/records/"+record+"/photo", method=method, headers=headers, data=raw)
        try:
            res=request.urlopen(q,timeout=10)
        except error.HTTPError as ex:
            res=ex
        with res:
            body=res.read()
            return res.status,(body if res.headers.get_content_type()=="image/jpeg" else json.loads(body)),res.headers

    def test_categories_and_legacy_id_minimization(self):
        desk=self.sign("desk")
        code, invalid, _=self.api("records","POST",{**SAMPLES,"category":"unsupported"},**desk)
        self.assertEqual(code,422,invalid)
        code, data, _=self.api("records","POST",{**SAMPLES,"category":"id","title":"Synthetic Sensitive Name",
                                               "next_action":"Synthetic sensitive document number"},**desk)
        self.assertEqual(code,422,data)
        created=self.api("records","POST",{**SAMPLES,"category":"wallet"},**desk)
        rec=created[1]["record"]; route="records/"+rec["id"]
        self.assertEqual(self.api(route,"PATCH",{"revision":1,"category":"id"},**desk)[0],422)
        # Simulate the metadata-only ID that an earlier release could create.
        with db_connect(self.db) as con, con:
            con.execute("""UPDATE records SET category='id',title='Restricted identity document',
                        next_action='Follow the restricted-item procedure.',due='' WHERE id=?""",(rec["id"],))
        self.assertEqual(self.photo(rec["id"],"PUT",self.photo_fixture(),**desk)[0],422)
        self.assertEqual(self.photo(rec["id"],**desk)[0],404)
        self.assertEqual(self.api(route,"PATCH",{"revision":1,"category":"wallet"},**desk)[0],422)
        revised=self.api(route,"PATCH",{"revision":1,"title":"Do not retain this","next_action":"Do not retain",
                                        "due":"2027-01-03","location":"Restricted cupboard"},**desk)
        self.assertEqual(revised[0],200,revised)
        self.assertEqual(revised[1]["record"]["title"],"Restricted identity document")
        self.assertEqual(revised[1]["record"]["next_action"],"Follow the restricted-item procedure.")
        self.assertEqual(revised[1]["record"]["due"],"")
        with db_connect(self.db) as con:
            row=dict(con.execute("SELECT * FROM records WHERE id=?",(rec["id"],)).fetchone())
            self.assertNotIn("Sensitive",repr(row))
            self.assertNotIn("Do not retain",repr(row))
            with con:
                con.execute("DELETE FROM audit WHERE record_id=?",(rec["id"],))
                con.execute("DELETE FROM records WHERE id=?",(rec["id"],))
        self.assertEqual(self.api("logout","POST",**desk)[0],200)

    def test_photo_authorization_content_and_retention(self):
        desk,eve,outsider=self.sign("desk"),self.sign("evening"),self.sign("outsider")
        rec=self.api("records","POST",{**SAMPLES,"category":"wallet"},**desk)[1]["record"]
        item_id=rec["id"]
        original=self.photo_fixture()
        self.assertEqual(self.photo(item_id)[0],401)
        self.assertEqual(self.photo(item_id,"PUT",original,**outsider)[0],404)
        self.assertEqual(self.photo(item_id,"PUT",original,origin="https://attacker.invalid",**desk)[0],403)
        self.assertEqual(self.photo(item_id,"PUT",original,**{**desk,"csrf":""})[0],403)
        rejected=self.photo(item_id,"PUT",original,confirmed=False,**desk)
        self.assertEqual(rejected[0],422)
        self.assertIn("Explicit staff confirmation",rejected[1]["error"])
        self.assertEqual(self.photo(item_id,"PUT",original,mode="image/png",**desk)[0],422)
        self.assertEqual(self.photo(item_id,"PUT",b"<html>not an image",**desk)[0],422)
        self.assertEqual(self.photo(item_id,"PUT",b"x",declared_length=1024*1024+1,**desk)[0],413)
        self.assertEqual(self.photo(item_id,"PUT",self.photo_fixture(size=(4097,1)),**desk)[0],422)
        code,result,_=self.photo(item_id,"PUT",original,**desk)
        self.assertEqual(code,200,result)
        self.assertEqual(result["record"]["revision"],2)
        self.assertEqual(self.photo(item_id,"PUT",original,**desk)[0],409)
        self.assertEqual(self.photo(item_id,**outsider)[0],404)
        self.assertEqual(self.photo(item_id,"DELETE",revision=2,**outsider)[0],404)
        code,stored,headers=self.photo(item_id,**eve)
        self.assertEqual(code,200)
        self.assertEqual(headers["Cache-Control"],"no-store")
        self.assertEqual(headers["X-Content-Type-Options"],"nosniff")
        self.assertNotIn(b"SYNTHETIC PRIVATE EXIF",stored)
        with Image.open(io.BytesIO(stored)) as img:
            self.assertEqual(img.size,(64,128))
            self.assertFalse(img.getexif())
        self.assertNotIn("photo",self.api("records/"+item_id,**desk)[1]["record"])
        self.assertEqual(self.photo(item_id,"DELETE",revision=2,**desk)[1]["record"]["revision"],3)
        self.assertEqual(self.photo(item_id,**eve)[0],404)
        self.assertEqual(self.photo(item_id,"PUT",original,revision=3,**desk)[0],200)
        self.assertEqual(self.api("records/"+item_id,"PATCH",{"revision":4,"state":"Returned","confirmed":True},**desk)[0],200)
        self.assertEqual(self.photo(item_id,"PUT",original,revision=5,**desk)[0],422)
        self.assertEqual(self.photo(item_id,**eve)[0],200)
        with db_connect(self.db) as con, con:
            con.execute("UPDATE records SET created_at=? WHERE id=?",(clock_iso(-90),item_id))
        self.assertEqual(self.photo(item_id,**eve)[0],404)
        self.assertEqual(prune(self.db),1)
        with db_connect(self.db) as con:
            self.assertIsNone(con.execute("SELECT 1 FROM photos WHERE record_id=?",(item_id,)).fetchone())
            self.assertIsNone(con.execute("SELECT 1 FROM audit WHERE record_id=?",(item_id,)).fetchone())
        for person in (desk,eve,outsider):
            self.assertEqual(self.api("logout","POST",**person)[0],200)

    def test_category_migration_preserves_existing_rows(self):
        with tempfile.TemporaryDirectory() as work:
            path=Path(work)/"old.sqlite"
            init_db(path);add_user(path,"old-user","old-team",PASSWORD)
            with db_connect(path) as con, con:
                con.execute("ALTER TABLE records DROP COLUMN category")
                self.assertNotIn("category", [entry["name"] for entry in con.execute("PRAGMA table_info(records)")])
                mark=clock_iso()
                con.execute("""INSERT INTO records (id,team,workflow,title,location,next_action,due,owner,
                    assignee,state,revision,updated_at,updated_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                            ("oldtend", "old-team", "Loan", "Old kit", "Old shelf", "",
                             "", "old-user", None, "Out", 1, mark, "old-user", mark))
            init_db(path);init_db(path)
            with db_connect(path) as con:
                row=con.execute("SELECT * FROM records WHERE id='oldtend'").fetchone()
                self.assertEqual(row["category"],"")
                self.assertEqual(row["title"],"Old kit")
                self.assertEqual(row["created_at"],mark)

    @unittest.skipUnless(os.environ.get("TEAM_BROWSER"), "Set TEAM_BROWSER to a Playwright Chromium path or 'default'.")
    def test_two_browsers_and_outsider(self):
        from playwright.sync_api import sync_playwright
        browser_path=os.environ["TEAM_BROWSER"]
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=None if browser_path=="default" else browser_path,args=["--no-sandbox"])
            def open_session(username):
                cx=browser.new_context(viewport={"width":390,"height":844})
                pg=cx.new_page()
                pg.goto(self.origin+"/team/")
                pg.get_by_label("Username").fill(username);pg.get_by_label("Passphrase").fill(PASSWORD)
                pg.get_by_role("button",name="Sign in").click()
                pg.locator("#board").wait_for()
                return cx,pg
            front_ctx,front=open_session("desk")
            eve_ctx,eve=open_session("evening")
            anon=browser.new_context().new_page()
            anon.goto(self.origin+"/team/")
            self.assertTrue(anon.locator("#login").is_visible())
            self.assertFalse(anon.locator("#board").is_visible())
            _,outside=open_session("outsider")
            self.assertEqual(front.locator('#record-form [name=category] option[value=id]').count(),0)
            front.locator('#record-form [name=category]').select_option("charger")
            self.assertFalse(front.locator('#record-form [name=title]').is_disabled())
            front.locator('#record-form [name=title]').fill("Braided adapter, two-browser test")
            front.locator('#record-form [name=location]').fill("Test cabinet")
            front.locator('#record-form [name=assignee]').select_option("evening")
            front.locator('#record-form [name=due]').fill("2027-02-13")
            front.get_by_role("button",name="Add to shared queue").click()
            front.get_by_text("Braided adapter, two-browser test",exact=True).wait_for()
            self.assertEqual(front.evaluate("document.documentElement.scrollWidth"),390)
            eve.locator("#refresh").click()
            eve.locator("#filter").select_option("mine")
            eve.locator("#search").fill("charging cable")
            eve.get_by_text("Braided adapter, two-browser test",exact=True).wait_for()
            eve.locator("#category-filter").select_option("clothing")
            self.assertEqual(eve.get_by_text("Braided adapter, two-browser test",exact=True).count(),0)
            eve.locator("#category-filter").select_option("charger")
            eve.get_by_text("Braided adapter, two-browser test",exact=True).wait_for()
            self.assertEqual(eve.locator("#report-total").inner_text(),"1")
            eve.evaluate("""() => {window.print=()=>{
              window.__tendReportPrint={visible:!document.querySelector('#print-report').hidden,
                text:document.querySelector('#print-report').textContent};
              window.dispatchEvent(new Event('afterprint'));
            }}""")
            eve.locator("#report-print").click()
            eve.wait_for_function("() => !!window.__tendReportPrint")
            preview=eve.evaluate("() => window.__tendReportPrint")
            self.assertTrue(preview["visible"])
            self.assertIn("Charger",preview["text"])
            self.assertNotIn("Braided adapter",preview["text"])
            self.assertNotIn("Test cabinet",preview["text"])
            self.assertTrue(eve.locator("#print-report").is_hidden())
            if (Path(__file__).resolve().parents[1]/"reports.js").is_file():
                for format_ in ("csv","xlsx","xml","pdf","docx","json"):
                    eve.locator("#report-format").select_option(format_)
                    with eve.expect_download() as downloaded:
                        eve.locator("#report-download").click()
                    result=downloaded.value; raw=Path(result.path()).read_bytes()
                    self.assertTrue(result.suggested_filename.endswith("."+format_))
                    self.assertGreater(len(raw),20)
                    if format_ in ("csv","xml","json"):
                        self.assertIn(b"Charger",raw)
                        self.assertNotIn(b"Braided adapter",raw)
                        self.assertNotIn(b"Test cabinet",raw)
                    print("Verified team download:",format_)
            else:
                print("Shared formatter not staged: six download assertions skipped.")
            context=browser.new_context()
            context.grant_permissions(["clipboard-read", "clipboard-write"])
            # Pull the opaque ID through the authorised browser session, not through a signed-out link.
            record_id=front.evaluate("""async()=>{const r=await fetch('/team/api/records');
                const data=await r.json();return data.records.find(x=>x.title==='Braided adapter, two-browser test').id}""")
            link=self.origin+"/team/?record="+record_id
            pending=context.new_page();pending.goto(link)
            self.assertFalse(pending.locator("#linked").is_visible())
            self.assertNotIn("Braided adapter",pending.locator("body").inner_text())
            pending.get_by_label("Username").fill("evening")
            pending.get_by_label("Passphrase").fill(PASSWORD)
            pending.get_by_role("button",name="Sign in").click()
            pending.locator("#linked-title").get_by_text("Braided adapter, two-browser test",exact=True).wait_for()
            outside.goto(link)
            outside.locator("#linked-title").get_by_text("Record unavailable",exact=True).wait_for()
            self.assertNotIn("Braided adapter",outside.locator("body").inner_text())
            outside.locator("#refresh").click()
            outside.get_by_text("0 shown").wait_for()
            self.assertEqual(outside.get_by_text("Braided adapter, two-browser test",exact=True).count(),0)
            front.get_by_role("button",name="Edit Braided adapter, two-browser test").click()
            front.locator("#photo-file").set_input_files({"name":"DEMO.jpg","mimeType":"image/jpeg","buffer":self.photo_fixture()})
            front.locator("#photo-save").click()
            front.get_by_text("Choose a photo and explicitly confirm staff-only storage.").wait_for()
            front.locator("#photo-confirm").check()
            front.locator("#photo-save").click()
            front.get_by_text("Staff photo saved.",exact=False).wait_for()
            front.locator("#photo-load").click()
            front.locator("#record-photo").wait_for()
            front.wait_for_function("() => document.querySelector('#record-photo').naturalWidth > 0")
            pending.locator("#linked-photo-load").click()
            pending.wait_for_function("() => document.querySelector('#linked-photo').naturalWidth > 0")
            eve.locator("#refresh").click()
            eve.locator("#refreshed").get_by_text("Last refreshed",exact=False).wait_for()
            eve.get_by_role("button",name="Edit Braided adapter, two-browser test").click()
            front.locator('#edit-form [name=next_action]').fill("Call the duty desk")
            front.locator("#save-edit").click();front.get_by_text("Change saved to shared queue.").wait_for()
            eve.locator('#edit-form [name=next_action]').fill("Stale draft")
            eve.locator("#save-edit").click()
            eve.locator("#conflict").get_by_text("Someone changed",exact=False).wait_for()
            self.assertEqual(eve.locator('#edit-form [name=next_action]').input_value(),"Stale draft")
            eve.locator("#reload-record").click()
            self.assertEqual(eve.locator('#edit-form [name=next_action]').input_value(),"Call the duty desk")
            eve.locator('#edit-form [name=state]').select_option("Returned")
            eve.locator("#save-edit").click();eve.get_by_text("Confirm the outcome before saving.").wait_for()
            eve.locator('#edit-form [name=confirmed]').check()
            eve.locator("#save-edit").click();eve.get_by_text("Change saved to shared queue.").wait_for()
            front.locator("#refresh").click();front.locator("#filter").select_option("closed")
            front.get_by_text("Braided adapter, two-browser test",exact=True).wait_for()
            # Staging from the same origin updates only the draft form, not the shared queue.
            front.evaluate("""sessionStorage.setItem('tendkeep.team-draft',JSON.stringify(
                {summary:'Staged test',location:'Bench',workflow:'Loan',next_action:'Review first',category:'eyewear'}))""")
            front.reload();front.locator("#draft-notice").wait_for()
            self.assertEqual(front.locator('#record-form [name=title]').input_value(),"Staged test")
            self.assertEqual(front.locator('#record-form [name=category]').input_value(),"eyewear")
            self.assertEqual(front.get_by_text("Staged test",exact=True).count(),0)
            self.assertEqual(len([c for c in front_ctx.cookies() if c["httpOnly"] and c["secure"]]),1)
            front.locator("#signout").click();front.locator("#login").wait_for()
            self.assertFalse(front.locator("#board").is_visible())
            self.assertEqual(front.locator("#records li").count(),0)
            front_ctx.close();eve_ctx.close();browser.close()


if __name__=="__main__":
    unittest.main(verbosity=2)
