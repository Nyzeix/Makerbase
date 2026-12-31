"""Serve a temporary workshop behind a simulated Ingress prefix."""
import argparse
import json
import sys
import tempfile
from pathlib import Path

from werkzeug.middleware.dispatcher import DispatcherMiddleware
from werkzeug.serving import make_server
from werkzeug.wrappers import Response

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "makerbase"))
from app import create_app

SAMPLE = [
    ("Station météo", "Électronique", "Prototype", "Mesurer la température et l’humidité de la serre avec un ESP32.", "Sonde BME280", 4, 3, 875),
    ("Réducteur planétaire", "Mécanique", "Conception", "Ajuster la vitesse de rotation du plateau de prise de vue.", "Roulement 608", 8, 2, 185),
    ("Boîtier Raspberry Pi 5", "Mixte", "Assemblage", "Accueillir le SSD NVMe et améliorer la circulation de l’air.", "Vis M2,5", 12, 8, 20),
]


def examples(app, language):
    english = [
        ("Weather station", "Measure greenhouse temperature and humidity with an ESP32.", "BME280 sensor"),
        ("Planetary gearbox", "Control the speed of a turntable for product photos.", "608 bearing"),
        ("Raspberry Pi 5 case", "Make room for an NVMe SSD and improve airflow.", "M2.5 screw"),
    ]
    client = app.test_client()
    for i, (title, kind, stage, purpose, name, need, have, price) in enumerate(SAMPLE):
        if language == "en":
            title, purpose, name = english[i]
        data = dict(title=title, kind=kind, purpose=purpose, stage=stage, base=0,
                    parts=[dict(name=name, need=need, have=have, price=price,
                                url="https://example.org/catalogue")])
        r = client.post('/api/projects', data={'data': json.dumps(data)},
                        headers={'X-Makerbase': '1'})
        assert r.status_code == 201, r.data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--empty", action="store_true")
    parser.add_argument("--language", choices=["en", "fr"], default="fr")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as folder:
        (Path(folder) / "options.json").write_text(json.dumps({"language": args.language}))
        app = create_app(folder, source="127.0.0.1")
        if not args.empty:
            examples(app, args.language)
        prefix = "/api/hassio_ingress/atelier-test"
        server = make_server("127.0.0.1", 0, DispatcherMiddleware(Response(status=404), {prefix: app}))
        print(f"http://127.0.0.1:{server.server_port}{prefix}/", flush=True)
        server.serve_forever()
