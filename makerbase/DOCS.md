# Utiliser Makerbase

## Créer une fiche

Choisis **Nouveau projet**. Décris son style, son utilité et les contraintes de fabrication. Choisis **Mixte** pour un assemblage électronique et mécanique ou **Autre** pour saisir ton propre type. Les filtres reprendront ce type. L’étape **Archivé** conserve la fiche et retire ses pièces de la liste d’achats.

Sous le dessin ou la photo, le cartouche indique le type, l’étape et la version du projet. La barre représente les pièces disponibles pour le montage. Le nombre à acheter est indiqué séparément.

La recherche porte sur le nom, le type, le style, les textes, les pièces et les noms de fichiers. Le bouton lune ou soleil change le thème de ce navigateur.

## Préparer les achats

Ajoute chaque référence avec sa quantité nécessaire et la quantité déjà disponible pour ce projet. Le prix unitaire en euros et le lien d’achat sont facultatifs. Les prix sont saisis manuellement. Le stock est propre à chaque projet.

Avec huit vis requises et six en stock à 0,20 € l’unité, **Achats** annonce deux vis pour 0,40 €. L’astérisque indique un total partiel quand plusieurs prix sont connus et d’autres manquent. Utilise **Reçu** pour compléter le stock de la ligne. Pour une livraison partielle, modifie la quantité en stock dans la fiche.

## Classer les photos et plans

La première photo devient la couverture. Dans le formulaire, choisis l’étoile d’une autre photo pour la mettre en premier. Les photos JPEG, PNG, WebP, HEIC, HEIF et AVIF sont conservées dans leur format d’origine. Les aperçus sont générés localement. Une image peut atteindre 52 mégapixels.

Dépose tes modèles FreeCAD (`.FCStd`), STEP, STL, OBJ, 3MF, DXF ou OpenSCAD dans le même formulaire. L’application lit la miniature d’un fichier FreeCAD si elle est intégrée. Télécharge l’original pour modifier le modèle dans FreeCAD. Sans photo, le dessin de couverture illustre le type de projet. Le dessin et le quadrillage sont indicatifs. Pour les cotes, consulte ton fichier d’origine.

Les fichiers KiCad, les PDF, les ZIP et plusieurs formats de texte sont aussi acceptés. Pour un assemblage avec des références externes, conserve l’arborescence dans une archive ZIP. Une version peut contenir 80 fichiers et 400 références. La limite est de 64 Mio par fichier et 128 Mio par requête, formulaire compris. Si nécessaire, enregistre plusieurs lots successifs.

## Retrouver un prototype

Chaque enregistrement produit une nouvelle version numérotée. Tu peux ajouter un repère comme « Prototype B » et une note. Pour remplacer un modèle, dépose le fichier portant le même nom et confirme le remplacement. L’ancien reste dans les versions précédentes.

Ouvre **Versions → Consulter** pour retrouver la fiche, le stock et les fichiers à une date donnée. **Restaurer** crée une nouvelle version avec le contenu sélectionné, stock compris. Si tu as reçu des pièces depuis, vérifie les quantités après restauration. **Exporter le ZIP** regroupe la fiche JSON, les pièces en CSV et tous les originaux de la version affichée. Les prix du JSON sont exprimés en centimes.

## Protéger tes données

Toutes les personnes ayant accès à l’application partagent le même atelier. Privilégie l’archivage pour conserver l’historique. **Supprimer** demande de recopier le nom du projet et efface toutes ses versions. Le dépôt GitHub contient le code et les exemples de démonstration. Les données de l’atelier restent dans le stockage de l’application. Pense à inclure Makerbase dans tes sauvegardes Home Assistant.
