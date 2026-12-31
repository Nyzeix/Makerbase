import io
import json
import sqlite3
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "makerbase"))
from app import create_app

ROOT = "/api/projects"
HEADERS = {"X-Makerbase": "1"}
SOURCE = "172.30.32.2"


def fixture():
    return dict(base=0, title="Pi & SSD", kind="Mixte", style="Compact", stage="Prototype",
                purpose="Ventiler", description="Ventilateur 40 mm",
                parts=[dict(name="Vis M3", need=8, have=6, price=20, url="https://example.org/vis")])


def picture(fmt="PNG"):
    out = io.BytesIO()
    Image.new("RGB", (36, 24), "orange").save(out, fmt)
    return out.getvalue()


def model():
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as archive:
        archive.writestr("Document.xml", "<Document/>")
        archive.writestr("thumbnails/Thumbnail.png", picture())
    return data.getvalue()


class MakerbaseTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = folder.name
        self.restart()

    def restart(self):
        self.client = create_app(self.folder).test_client()
        self.client.environ_base["REMOTE_ADDR"] = SOURCE

    def send(self, raw, files=(), url=ROOT, status=201):
        record = dict(raw)
        record["files"] = raw.get("files", []) + [{"upload": i} for i in range(len(files))]
        response = self.client.post(url, headers=HEADERS, data={
            "data": json.dumps(record),
            "files": [(io.BytesIO(content), name) for name, content in files]
        })
        self.assertEqual(status, response.status_code, response.data)
        return response.json

    def count(self):
        db = sqlite3.connect(Path(self.folder) / "atelier.sqlite3")
        try:
            self.assertEqual(("ok",), db.execute("PRAGMA integrity_check").fetchone())
            return db.execute("SELECT COUNT(*) FROM blobs").fetchone()[0]
        finally:
            db.close()

    def test_ingress_and_methods(self):
        with self.client.get("/") as r:
            self.assertEqual(200, r.status_code)
            self.assertIn(b'web/app.js', r.data)
        self.assertEqual(403, self.client.post(ROOT).status_code)
        self.assertEqual(403, self.client.get("/", environ_base={"REMOTE_ADDR": "127.0.0.1"},
                                             headers={"X-Forwarded-For": SOURCE}).status_code)
        self.assertEqual(404, self.client.get(ROOT+"/missing/1/export").status_code)
        self.assertEqual(400, self.client.post(ROOT, headers=HEADERS, data={"data": "bad"}).status_code)

    def test_restore_download_and_restart(self):
        a = self.send(fixture(), [("pi.FCStd", model()), ("face.png", picture())])
        url = ROOT + "/" + a["id"]
        b = self.send(dict(fixture(), title="Autre", base=1, parts=[], tag="B"),
                      [("pi.FCStd", b"v2")], url)
        self.assertEqual(2, b["rev"])
        self.assertFalse(b["files"][0]["preview"])
        self.assertEqual(3, self.count())
        self.restart()
        self.assertEqual([b], self.client.get(ROOT).json)
        self.assertEqual([b, a], self.client.get(url+"/history").json)
        self.assertEqual(model(), self.client.get(url+"/1/files/0/original").data)
        self.assertEqual(b"v2", self.client.get(url+"/2/files/0/original").data)
        for i in [0, 1]:
            with self.client.get(f"{url}/1/files/{i}/preview") as r:
                self.assertEqual(200, r.status_code)
                self.assertEqual("image/jpeg", r.mimetype)
                self.assertEqual((36, 24), Image.open(io.BytesIO(r.data)).size)
        restored = self.client.post(url+"/restore/1", headers=HEADERS, json={"base": 2}).json
        self.assertEqual(3, restored["rev"])
        for attr in ("title", "kind", "style", "description", "purpose", "files", "parts", "stage"):
            self.assertEqual(a[attr], restored[attr])
        self.assertEqual(3, self.count())
        self.restart()
        self.assertEqual([restored, b, a], self.client.get(url+"/history").json)
        with self.client.get(url+"/3/export") as response:
            with zipfile.ZipFile(io.BytesIO(response.data)) as archive:
                self.assertEqual(restored, json.loads(archive.read("projet.json")))
                self.assertIn(b"Vis M3;8;6;2;0,20;https://example.org/vis", archive.read("pieces.csv"))
                self.assertEqual(model(), archive.read("fichiers/pi.FCStd"))
                self.assertEqual(picture(), archive.read("fichiers/face.png"))

    def test_duplicates_and_deletion(self):
        a = self.send(fixture(), [("a.png", picture())])
        b = self.send(fixture(), [("b.png", picture())])
        self.assertEqual(1, self.count())
        for project, remaining in [(a, 1), (b, 0)]:
            url = ROOT + "/" + project["id"]
            self.assertEqual(picture(), self.client.get(url+"/1/files/0/original").data)
            self.assertEqual(400, self.client.delete(url, headers=HEADERS, json={"base": 1, "title": "?"}).status_code)
            self.assertEqual(200, self.client.delete(url, headers=HEADERS,
                                                     json={"base": 1, "title": project["title"]}).status_code)
            self.assertEqual(remaining, self.count())

    def test_conflict(self):
        first = self.send(fixture())
        url = ROOT + "/" + first["id"]
        change = dict(first, base=1)
        self.send(change, url=url)
        self.send(change, url=url, status=409)
        self.assertEqual(409, self.client.post(url+"/restore/1", json={"base": 1}, headers=HEADERS).status_code)
        self.assertEqual(2, len(self.client.get(url+"/history").json))

    def test_reject_incomplete_or_invalid(self):
        self.send(dict(fixture(), kind=" "), status=400)
        for patch in (dict(need=0), dict(have=-1), dict(price=12.34), dict(url="javascript:alert()"),
                      dict(url="https://name:password@example.org"), dict(name=" ")):
            self.send(dict(fixture(), parts=[dict(fixture()["parts"][0], **patch)]), status=400)
        for filename in ("../abs.stl", "image.png", "x.html", "X.PDF"):
            self.send(fixture(), [("x.pdf", b"demo"), (filename, b"broken")], status=400)
        self.assertEqual([], self.client.get(ROOT).json)
        self.assertEqual(0, self.count())

    def test_references(self):
        a = self.send(fixture(), [("abs.FCStd", model())])
        change = dict(a, base=1, memo="Commande de vis")
        b = self.send(change, url=ROOT+"/"+a["id"])
        self.assertEqual(a["files"], b["files"])
        self.send(dict(a, base=0), status=400)

    def test_language_option_and_request_override(self):
        options = Path(self.folder) / "options.json"
        for value in ("{}", "null", "bad", '{"language":"it"}', '{"language":"fr"}'):
            options.write_text(value)
            self.restart()
            self.assertIn(b'<html lang="fr"', self.client.get("/").data)
        options.write_text('{"language":"en"}')
        self.restart()
        self.assertIn(b'<html lang="en"', self.client.get("/").data)
        url = ROOT + "/missing/1/export"
        self.assertEqual(self.client.get(url).json["error"], "Project or version not found.")
        self.assertEqual(self.client.get(url + "?lang=fr").json["error"], "Projet ou version introuvable.")
        headers = dict(HEADERS, **{"X-Makerbase-Language": "fr"})
        r = self.client.post(ROOT, headers=headers, data={"data": "bad"})
        self.assertEqual(r.json["error"], "Données de projet invalides.")
        error = self.send(dict(fixture(), title=""), status=400)
        self.assertIn("required fields", error["error"])
        self.assertIn("120 characters", self.send(dict(fixture(), title="x"*121), status=400)["error"])
        self.assertIn("Unsupported", self.send(fixture(), [("bad.exe", b"test")], status=400)["error"])

    def test_english_export_keeps_originals(self):
        a = self.send(dict(fixture(), stage="Assemblage", memo="Bonjour"), [("pi.FCStd", b"model")])
        url = ROOT + "/" + a["id"]
        with self.client.get(url + "/1/export?lang=en") as r:
            with zipfile.ZipFile(io.BytesIO(r.data)) as z:
                data = json.loads(z.read("project.json"))
                self.assertEqual(data, dict(a, kind="Mixed", stage="Assembly"))
                csv_data = z.read("parts.csv").decode("utf-8-sig")
                self.assertIn("Part,Required,In stock,To buy,Unit price EUR,Link", csv_data)
                self.assertIn("Vis M3,8,6,2,0.20,", csv_data)
                self.assertEqual(z.read("files/pi.FCStd"), b"model")
        self.assertEqual(self.client.get(ROOT).json, [a])
        custom = self.send(dict(fixture(), kind="Conception"))
        with self.client.get(ROOT + "/" + custom["id"] + "/1/export?lang=en") as r:
            with zipfile.ZipFile(io.BytesIO(r.data)) as z:
                self.assertEqual(json.loads(z.read("project.json"))["kind"], "Conception")

    def test_automatic_notes_follow_language(self):
        a = self.send(fixture())
        url = ROOT + "/" + a["id"]
        b = self.send(dict(a, base=1, received=0, parts=[dict(a["parts"][0], have=8)]), url=url)
        self.assertEqual(b["memo"], "Réception · Vis M3")
        with self.client.get(url + "/2/export?lang=en") as r:
            with zipfile.ZipFile(io.BytesIO(r.data)) as z:
                self.assertEqual(json.loads(z.read("project.json"))["memo"], "Received · Vis M3")
        restored = self.client.post(url + "/restore/2?lang=en", headers=HEADERS, json={"base": 2}).json
        self.assertEqual(restored["memo"], "Restored version 2")
        self.assertNotIn("received", restored)
        self.assertEqual(self.client.get(url+"/history").json, [restored, b, a])

    @unittest.skipUnless("HEIF" in Image.SAVE, "HEIC codec supplied by the Docker image")
    def test_iphone_picture(self):
        self.assertTrue(self.send(fixture(), [("test.heic", picture("HEIF"))])["files"][0]["preview"])


if __name__ == "__main__":
    unittest.main()
