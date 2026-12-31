"""Lance un atelier jetable sous un préfixe comme celui d’Ingress."""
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


def examples(app):
    client = app.test_client()
    for title, kind, stage, purpose, name, need, have, price in SAMPLE:
        data = dict(title=title, kind=kind, purpose=purpose, stage=stage, base=0,
                    parts=[dict(name=name, need=need, have=have, price=price,
                                url="https://example.org/catalogue")])
        r = client.post('/api/projects', data={'data': json.dumps(data)},
                        headers={'X-Makerbase': '1'})
        assert r.status_code == 201, r.data


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        app = create_app(folder, source="127.0.0.1")
        if "--empty" not in sys.argv:
            examples(app)
        prefix = "/api/hassio_ingress/atelier-test"
        server = make_server("127.0.0.1", 0, DispatcherMiddleware(Response(status=404), {prefix: app}))
        print(f"http://127.0.0.1:{server.server_port}{prefix}/", flush=True)
        server.serve_forever()
