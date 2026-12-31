"""Save the project, parts and documents in one transaction."""
import csv
import io
import json
import sqlite3
import tempfile
import uuid
import zipfile
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from flask import Flask, g, jsonify, request, send_file, render_template
from werkzeug.exceptions import HTTPException

from i18n import KINDS, STAGES, LANGUAGES, default_language, export_record, message
from atelier import Invalid, MIB, attachments, field, number, project

SCHEMA = """
CREATE TABLE IF NOT EXISTS revisions (
  pid TEXT NOT NULL, rev INTEGER NOT NULL, snapshot TEXT NOT NULL,
  PRIMARY KEY (pid, rev)
);
CREATE TABLE IF NOT EXISTS blobs (
  key TEXT PRIMARY KEY, content BLOB NOT NULL, preview BLOB
);
CREATE TABLE IF NOT EXISTS links (
  pid TEXT, rev INTEGER, key TEXT REFERENCES blobs(key),
  PRIMARY KEY (pid, rev, key),
  FOREIGN KEY (pid, rev) REFERENCES revisions(pid, rev) ON DELETE CASCADE
);
"""


def database():
    if "db" not in g:
        g.db = sqlite3.connect(g.path, timeout=15)
        g.db.execute("PRAGMA foreign_keys=ON")
    return g.db


def get(pid, rev=None):
    query = "SELECT snapshot FROM revisions WHERE pid=?"
    row = (database().execute(query + " ORDER BY rev DESC LIMIT 1", (pid,)) if rev is None
           else database().execute(query + " AND rev=?", (pid, rev))).fetchone()
    if not row:
        raise Invalid("missingProject", 404)
    return json.loads(row[0])


def begin(pid, payload):
    if not isinstance(payload, dict):
        raise Invalid("invalidRecord")
    database().execute("BEGIN IMMEDIATE")
    before = get(pid) if pid else {"rev": 0}
    if number(payload.get("base"), 0, 2**31 - 1) != before["rev"]:
        raise Invalid("conflict", 409)
    return before


def snapshot(pid, base, data):
    rev = base + 1
    data.update(id=pid, rev=rev, saved=datetime.now(timezone.utc).isoformat())
    db = database()
    db.execute("INSERT INTO revisions VALUES (?,?,?)", (pid, rev, json.dumps(data, ensure_ascii=False)))
    db.executemany("INSERT OR IGNORE INTO links VALUES (?,?,?)",
                   ((pid, rev, f["key"]) for f in data["files"]))
    db.commit()
    return jsonify(data), 201


def bom(data, english):
    out = io.StringIO()
    writer = csv.writer(out, delimiter="," if english else ";")
    writer.writerow(["Part", "Required", "In stock", "To buy", "Unit price EUR", "Link"] if english else
                    ["Pièce", "Nécessaire", "En stock", "À acheter", "Prix unitaire EUR", "Lien"])
    for p in data["parts"]:
        name = p["name"]
        if name.startswith(("=", "+", "-", "@")):
            name = "'" + name
        price = "" if p["price"] is None else f'{p["price"]/100:.2f}'
        if not english:
            price = price.replace(".", ",")
        writer.writerow([name, p["need"], p["have"], max(0, p["need"]-p["have"]), price, p["url"]])
    return out.getvalue().encode("utf-8-sig")


def create_app(folder, source="172.30.32.2"):
    app = Flask(__name__, static_folder="web", static_url_path="/web")
    app.config.update(MAX_CONTENT_LENGTH=128*MIB, MAX_FORM_MEMORY_SIZE=2*MIB, MAX_FORM_PARTS=85)
    language = default_language(folder)
    path = Path(folder) / "atelier.sqlite3"
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db:
        db.executescript(SCHEMA)

    @app.before_request
    def ingress():
        requested = request.headers.get("X-Makerbase-Language", request.args.get("lang"))
        g.language = requested if requested in LANGUAGES else language
        if request.remote_addr != source:
            raise Invalid("ingress", 403)
        if request.method not in ("GET", "HEAD") and request.headers.get("X-Makerbase") != "1":
            raise Invalid("denied", 403)
        g.path = path

    @app.after_request
    def headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Cache-Control"] = "private, no-store"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; "
            "object-src 'none'; base-uri 'none'; form-action 'none'")
        return response

    @app.teardown_appcontext
    def close(_):
        if "db" in g:
            g.db.close()  # Closing the connection also rolls back incomplete writes.

    @app.errorhandler(Exception)
    def error(exc):
        if isinstance(exc, Invalid):
            return jsonify(error=message(exc.code, g.language, **exc.values)), exc.status
        if isinstance(exc, HTTPException):
            code = "large" if exc.code == 413 else "request"
            return jsonify(error=message(code, g.language)), exc.code
        app.logger.error("Internal error (%s)", type(exc).__name__)
        return jsonify(error=message("internal", g.language)), 500

    @app.get("/")
    def index():
        return render_template("index.html", language=language, terms={"kinds": KINDS, "stages": STAGES})

    @app.get("/api/projects")
    def projects():
        rows = database().execute("""SELECT snapshot FROM revisions JOIN
            (SELECT pid, MAX(rev) AS rev FROM revisions GROUP BY pid) USING(pid,rev)""")
        return jsonify(sorted((json.loads(s) for s, in rows), key=lambda x: x["saved"], reverse=True))

    @app.post("/api/projects", defaults={"pid": None})
    @app.post("/api/projects/<pid>")
    def save(pid):
        try:
            raw = json.loads(request.form["data"])
        except (ValueError, KeyError) as exc:
            raise Invalid("invalidData") from exc
        before = begin(pid, raw)
        data = project(raw)
        if "received" in raw:
            index = number(raw["received"], 0, len(data["parts"]) - 1)
            data.update(received=index, memo=message("received", g.language, name=data["parts"][index]["name"]))
        data["files"] = attachments(database(), raw, before, request.files.getlist("files"))
        return snapshot(pid or uuid.uuid4().hex, before["rev"], data)

    @app.get("/api/projects/<pid>/history")
    def history(pid):
        rows = database().execute("SELECT snapshot FROM revisions WHERE pid=? ORDER BY rev DESC", (pid,))
        return jsonify([json.loads(r) for r, in rows])

    @app.post("/api/projects/<pid>/restore/<int:rev>")
    def restore(pid, rev):
        before = begin(pid, request.get_json())
        data = get(pid, rev)
        data.pop("received", None)
        data.update(tag="", memo=message("restore", g.language, rev=rev), restored=rev)
        return snapshot(pid, before["rev"], data)

    @app.delete("/api/projects/<pid>")
    def remove(pid):
        raw = request.get_json()
        current = begin(pid, raw)
        if field(raw, "title", 120) != current["title"]:
            raise Invalid("wrongName")
        db = database()
        db.execute("DELETE FROM revisions WHERE pid=?", (pid,))
        db.execute("DELETE FROM blobs WHERE NOT EXISTS (SELECT 1 FROM links WHERE links.key=blobs.key)")
        db.commit()
        return jsonify(ok=True)

    @app.get("/api/projects/<pid>/<int:rev>/files/<int:i>/<mode>")
    def download(pid, rev, i, mode):
        data = get(pid, rev)
        if i >= len(data["files"]) or mode not in ("preview", "original"):
            raise Invalid("fileMissing", 404)
        item = data["files"][i]
        preview = mode == "preview"
        column = "preview" if preview else "content"
        row = database().execute(f"SELECT {column} FROM blobs WHERE key=?", (item["key"],)).fetchone()
        if not row or not row[0]:
            raise Invalid("noPreview", 404)
        return send_file(io.BytesIO(row[0]), mimetype="image/jpeg" if preview else "application/octet-stream",
                         as_attachment=not preview, download_name=("preview.jpg" if g.language == "en" else "apercu.jpg") if preview else item["name"])

    @app.get("/api/projects/<pid>/<int:rev>/export")
    def export(pid, rev):
        db = database()
        db.execute("BEGIN")
        data = get(pid, rev)
        english = g.language == "en"
        out = tempfile.SpooledTemporaryFile(max_size=4*MIB)
        with zipfile.ZipFile(out, "w") as archive:
            archive.writestr("project.json" if english else "projet.json",
                             json.dumps(export_record(data, g.language), ensure_ascii=False, indent=2))
            archive.writestr("parts.csv" if english else "pieces.csv", bom(data, english))
            for item in data["files"]:
                raw, = db.execute("SELECT content FROM blobs WHERE key=?", (item["key"],)).fetchone()
                archive.writestr(("files/" if english else "fichiers/") + item["name"], raw)
        out.seek(0)
        db.commit()
        return send_file(out, mimetype="application/zip", as_attachment=True,
                         download_name=f"makerbase-{pid[:8]}-v{rev}.zip")

    return app
