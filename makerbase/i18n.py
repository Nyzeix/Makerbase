"""Keep stored project values independent of the display language."""
import json
from pathlib import Path

LANGUAGES = ("fr", "en")
# These keys are part of the original project format.
KINDS = {
    "Électronique": "Electronics", "Mécanique": "Mechanical", "Mixte": "Mixed",
    "Impression 3D": "3D printing", "Informatique": "Computing",
    "Menuiserie": "Woodworking", "Autre": "Other",
}
STAGES = {
    "Idée": "Idea", "Conception": "Design", "Prototype": "Prototype",
    "Assemblage": "Assembly", "Terminé": "Completed", "Archivé": "Archived",
}
MESSAGES = {
    "missingProject": ("Projet ou version introuvable.",
               "Project or version not found."),
    "invalidRecord": ("Fiche invalide.",
               "Invalid project."),
    "conflict": ("Une version plus récente existe. Rouvre le projet avant d’enregistrer.",
               "A newer version exists. Reopen the project before saving."),
    "ingress": ("Accès réservé à Home Assistant.",
               "Open Makerbase through Home Assistant."),
    "denied": ("Requête refusée.",
               "Request denied."),
    "invalidData": ("Données de projet invalides.",
               "Invalid project data."),
    "wrongName": ("Le nom saisi ne correspond pas au projet.",
               "The name does not match this project."),
    "fileMissing": ("Fichier absent.",
               "File not found."),
    "noPreview": ("Aperçu indisponible.",
               "Preview unavailable."),
    "field": ("Champ invalide ({key}, maximum {limit} caractères).",
               "Invalid field ({key}, up to {limit} characters)."),
    "required": ("Complète les champs obligatoires.",
               "Fill in all required fields."),
    "number": ("Valeur entière attendue entre {lower} et {upper}.",
               "Enter a whole number between {lower} and {upper}."),
    "list": ("Liste invalide ({key}, maximum {limit} éléments).",
               "Invalid list ({key}, up to {limit} items)."),
    "url": ("Utilise un lien d’achat http:// ou https:// valide, sans identifiants.",
               "Enter a valid http:// or https:// purchase link without credentials."),
    "stage": ("Étape inconnue.",
               "Unknown project stage."),
    "resolution": ("Résolution trop élevée pour l’aperçu (52 Mpx maximum).",
               "This image is too large to preview (52 MP maximum)."),
    "filename": ("Renomme le fichier avec un nom plus court, sans chemin.",
               "Use a shorter file name without a path."),
    "format": ("Format non pris en charge pour {name}. Utilise une archive ZIP.",
               "Unsupported file type for {name}. Use a ZIP archive."),
    "size": ("{name} doit contenir entre 1 octet et 64 Mio.",
               "{name} must be between 1 byte and 64 MiB."),
    "photo": ("Photo illisible ({name}). Essaie un export JPEG.",
               "Cannot read {name}. Try exporting the photo as JPEG."),
    "attachment": ("Ce fichier n’appartient pas à la version actuelle.",
               "This file is not part of the current version."),
    "duplicate": ("Deux fichiers portent le même nom. Renomme l’un des deux.",
               "Two files have the same name. Rename one of them."),
    "large": ("Envoi trop volumineux (128 Mio par sauvegarde).",
               "Upload too large (128 MiB per save)."),
    "request": ("Requête invalide.",
               "Invalid request."),
    "internal": ("Échec du traitement. Vérifie l’espace disponible et réessaie.",
               "Could not complete the request. Check free space and try again."),
    "restore": ("Restauration de la version {rev}",
               "Restored version {rev}"),
    "received": ("Réception · {name}",
               "Received · {name}"),
}


def default_language(folder):
    """Supervisor writes options.json before starting the app."""
    try:
        options = json.loads((Path(folder) / "options.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return "fr"
    return "en" if isinstance(options, dict) and options.get("language") == "en" else "fr"


def message(code, language, **values):
    return MESSAGES[code][LANGUAGES.index(language)].format(**values)


def export_record(data, language):
    """Localize the exported copy only. Never translate user text or filenames."""
    record = dict(data)
    if language == "en":
        record["stage"] = STAGES[data["stage"]]
        record["kind"] = KINDS.get(data["kind"], data["kind"])
    if "restored" in data:
        record["memo"] = message("restore", language, rev=data["restored"])
    elif "received" in data:
        record["memo"] = message("received", language, name=data["parts"][data["received"]]["name"])
    return record
