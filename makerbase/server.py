from waitress import serve

from app import create_app

if __name__ == "__main__":
    print("Makerbase • démarrage sur le port Ingress 8099")
    serve(create_app("/data"), host="0.0.0.0", port=8099, threads=3,
          max_request_body_size=129 * 1024**2, expose_tracebacks=False)
