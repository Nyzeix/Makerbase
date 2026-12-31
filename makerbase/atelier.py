"""Validate files and generate previews while preserving originals."""
import hashlib
import io
import re
import zipfile
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageOps

from i18n import STAGES

try:
    from pillow_heif import register_heif_opener
except ImportError:  # The development environment may lack the optional codec.
    pass
else:
    register_heif_opener(thumbnails=False)

MIB = 1024**2
PHOTOS = {"jpg", "jpeg", "png", "webp", "heic", "heif", "avif"}
MODELS = {"fcstd", "step", "stp", "stl", "obj", "3mf", "iges", "igs", "dxf", "scad", "f3d"}
DOCUMENTS = {"pdf", "zip", "csv", "txt", "md", "svg", "kicad_pcb", "kicad_sch", "kicad_pro", "ino", "gbr"}


class Invalid(Exception):
    def __init__(self, code, status=400, **values):
        super().__init__(code)
        self.code = code
        self.values = values
        self.status = status


def field(record, key, limit, required=False):
    value = record.get(key, "")
    if not isinstance(value, str) or len(value) > limit or "\0" in value:
        raise Invalid("field", key=key, limit=limit)
    if required and not value.strip():
        raise Invalid("required")
    return value.strip()


def number(value, lower, upper):
    if type(value) is not int or not lower <= value <= upper:
        raise Invalid("number", lower=lower, upper=upper)
    return value


def items(data, key, limit):
    rows = data.get(key, [])
    if not isinstance(rows, list) or len(rows) > limit or not all(isinstance(r, dict) for r in rows):
        raise Invalid("list", key=key, limit=limit)
    return rows


def part(raw):
    url = field(raw, "url", 2048)
    if url:
        try:
            address = urlsplit(url)
            valid = (address.scheme in ("http", "https") and address.hostname
                     and address.username is None and not re.search(r"[\s\\\x00-\x1f]", url))
            _ = address.port
        except ValueError:
            valid = False
        if not valid:
            raise Invalid("url")
    cents = raw.get("price")
    return {"name": field(raw, "name", 160, True), "url": url,
            "need": number(raw.get("need"), 1, 99999), "have": number(raw.get("have"), 0, 99999),
            "price": None if cents is None else number(cents, 0, 99999999)}


def project(data):
    stage = field(data, "stage", 40, True)
    if stage not in STAGES:
        raise Invalid("stage")
    return {"title": field(data, "title", 120, True), "kind": field(data, "kind", 60, True),
            "stage": stage, "style": field(data, "style", 180),
            "description": field(data, "description", 10000), "purpose": field(data, "purpose", 1000),
            "parts": [part(row) for row in items(data, "parts", 400)],
            "tag": field(data, "tag", 80), "memo": field(data, "memo", 1000)}


def thumbnail(data, model=False):
    formats = ["PNG"] if model else ["JPEG", "PNG", "WEBP", "HEIF", "AVIF"]
    with Image.open(io.BytesIO(data), formats=formats) as image:
        if image.width * image.height > (4_000_000 if model else 52_000_000):
            raise Invalid("resolution")
        image.thumbnail((1400, 1400))
        thumb = ImageOps.exif_transpose(image).convert("RGBA")
        bg = Image.new("RGB", thumb.size, "#f2f3ef")
        bg.paste(thumb, mask=thumb.getchannel("A"))
        out = io.BytesIO()
        bg.save(out, "JPEG", quality=86)
        return out.getvalue()


def freecad_thumbnail(data):
    # Only read the embedded thumbnail in memory.
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            with archive.open("thumbnails/Thumbnail.png") as png:
                raw = png.read(2 * MIB + 1)
                if len(raw) <= 2 * MIB:
                    return thumbnail(raw, model=True)
    except Exception:
        # A missing preview does not prevent downloading the model.
        return None


def store(db, upload):
    name = (upload.filename or "").strip()
    if (not name or name.startswith(".") or re.search(r'[/\\:\x00-\x1f]', name)
            or len(name.encode()) > 230):
        raise Invalid("filename")
    ext = Path(name).suffix.lower()[1:]
    if ext not in PHOTOS | MODELS | DOCUMENTS:
        raise Invalid("format", name=name)
    raw = upload.read(64 * MIB + 1)
    if not 0 < len(raw) <= 64 * MIB:
        raise Invalid("size", name=name)
    kind = "photo" if ext in PHOTOS else "model" if ext in MODELS else "document"
    digest = hashlib.sha256(raw).hexdigest()
    key = f"{kind}-{digest}"
    row = db.execute("SELECT preview IS NOT NULL FROM blobs WHERE key=?", (key,)).fetchone()
    if row:
        available = bool(row[0])
    else:
        preview = None
        if kind == "photo":
            try:
                preview = thumbnail(raw)
            except Invalid:
                raise
            except Exception as exc:
                raise Invalid("photo", name=name) from exc
        elif ext == "fcstd":
            preview = freecad_thumbnail(raw)
        db.execute("INSERT INTO blobs VALUES (?,?,?)", (key, raw, preview))
        available = preview is not None
    return {"key": key, "name": name, "size": len(raw), "kind": kind, "preview": available}


def attachments(db, raw, current, uploads):
    kept = {(f["key"], f["name"]): f for f in current.get("files", [])}
    files, names = [], set()
    for entry in items(raw, "files", 80):
        if "upload" in entry:
            index = number(entry["upload"], 0, len(uploads) - 1)
            file = store(db, uploads[index])
        else:
            file = kept.get((field(entry, "key", 100), field(entry, "name", 240)))
            if file is None:
                raise Invalid("attachment")
        if file["name"].casefold() in names:
            raise Invalid("duplicate")
        names.add(file["name"].casefold())
        files.append(file)
    return files
