"""Run offline in a disposable container with no user volumes."""
import json
import subprocess
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def start(command, status):
    process = subprocess.Popen([sys.executable, *command])
    for _ in range(60):
        try:
            with urlopen("http://127.0.0.1:8099/", timeout=1) as r:
                assert status == r.status and b"web/app.js" in r.read()
                return process
        except HTTPError as exc:
            assert exc.code == status
            return process
        except URLError:
            if process.poll() is not None:
                raise RuntimeError("Startup failed")
            time.sleep(.1)
    raise RuntimeError("Startup timed out")


def stop(process):
    process.terminate()
    process.wait(timeout=5)


if Path("/data/atelier.sqlite3").exists():
    raise RuntimeError("Use a fresh container without a mounted volume.")
stop(start(["server.py"], 403))
print("Ingress check passed")
with Path("/data/options.json").open("x") as options:
    json.dump({"language":"en"}, options)
command = ["-c", "from app import create_app; from waitress import serve; "
           "serve(create_app('/data', source='127.0.0.1'),host='127.0.0.1',port=8099)"]
server = start(command, 200)
url = "http://127.0.0.1:8099/api/projects"
with urlopen("http://127.0.0.1:8099/", timeout=5) as r:
    assert b'<html lang="en"' in r.read()
with urlopen("http://127.0.0.1:8099/web/i18n.js", timeout=5) as r:
    assert b"messages" in r.read()
data = {"base": 0, "title": "Banc de test", "kind": "Mixte", "stage": "Conception"}
body = ('--test\r\nContent-Disposition: form-data; name="data"\r\n\r\n' +
        json.dumps(data) + '\r\n--test--\r\n').encode()
headers = {"Content-Type": "multipart/form-data; boundary=test", "X-Makerbase": "1"}
with urlopen(Request(url, data=body, headers=headers), timeout=5) as response:
    first = json.load(response)
    assert first["title"] == data["title"]
stop(server)
server = start(command, 200)
with urlopen(url, timeout=5) as response:
    assert json.load(response) == [first]
stop(server)
print("English startup, HTTP and restart persistence passed")
