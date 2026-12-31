# Makerbase · Carnet de fabrication

Dans l’atelier, on ouvre un projet pour reconnaître le montage, retrouver la bonne révision et savoir quelles pièces préparer. Les photos et les dessins isométriques servent à repérer les projets. Sous chaque visuel, un cartouche inspiré des plans de fabrication réunit le type, l’étape et la version.

![Fiche d’un boîtier de démonstration en bleu de Prusse](fiche-sombre.png)

## La planche à dessin

Le thème clair reprend le quadrillage bistre du [papier millimétré Canson](https://fr.canson.com/pochette-papier-millimetre) sur un fond ivoire. Le thème sombre reprend le trait clair sur bleu de Prusse des tirages de plans, comme [cette coupe de moteur Maserati de 1938](https://tile.loc.gov/storage-services/master/pnp/habshaer/in/in0500/in0543/data/in0543data.pdf#page=18). Le [schéma radio de Charles Apgar](https://commons.wikimedia.org/wiki/File:Charles_Apgar_audion_circuit.png) a servi de référence pour le tracé des composants.

La trame est dessinée en CSS. Un carreau mesure 8 pixels CSS, avec deux niveaux de renfort à 40 et 80 pixels. Les couleurs sont plus légères derrière les textes. Les champs, les tableaux et les photos gardent un fond uni. Les dessins sont des SVG originaux intégrés à l’application. La page ne télécharge aucune de ces références.

## Principes de l’interface

| Élément | Règle |
| --- | --- |
| Espacement | Pas de 4 px. Le quadrillage s’arrête au cadre du plan. Une marge unie de 8 px sépare le cadre du bord de la fiche. |
| Couleur | Bleu cobalt sur ivoire, bleu pâle sur bleu de Prusse. L’ocre signale les quantités manquantes et le vert un stock complet. |
| Icônes | Pictogrammes au trait de 1,5 unité dans une boîte de 16 px. Les dessins des pièces ont leur propre échelle. |
| Libellés | « Ton premier montage » ouvre le carnet vide. Les quantités en stock et à acheter restent distinctes de l’étape du projet. |
| Typographie | Space Grotesk pour le texte. JetBrains Mono pour les révisions, quantités et prix. Graisses de 400 à 600. |
| Mise en page | La première planche réunit trois dessins sur ordinateur et conserve l’éclaté sur téléphone. La grille, la liste et la fiche gardent le même cartouche. La nomenclature aligne les chiffres à droite et replace les libellés auprès des valeurs sur téléphone. |
| Détails | Les traits fins séparent les cellules. Les axes et les hachures restent cantonnés aux dessins. Le clavier dispose d’un contour de focus et la version consultée est identifiée dans l’historique. |
| Visuels | La photo choisie apparaît sur la carte et en entier dans la fiche. Sans photo, le type détermine le dessin. La roue dentée avec coupe du moyeu, le circuit avec filtre RC et l’éclaté du boîtier illustrent des catégories. Seuls les plans du projet font foi pour les dimensions. |
| Mouvement | Transitions de 140 ms pour les commandes. Les cartes restent fixes au survol. Le réglage de réduction des animations est respecté. |

## Couleurs de référence

| Usage | Clair | Sombre |
| --- | --- | --- |
| Fond | `#F9F5E9` | `#0C273F` |
| Papier du dessin | `#FFFBF0` | `#103958` |
| Encre du dessin | `#214766` | `#E4F4FF` |
| Fiche | `#FFFEF9` | `#112E48` |
| Texte | `#182B3A` | `#F3F9FF` |
| Texte secondaire | `#3E4D59` | `#C6D9E7` |
| Indications discrètes | `#4D575E` | `#B2C9DA` |
| Sélection et liens | `#2046C9` | `#A6D4FF` |
| Pièces à acheter | `#873D09` | `#FFC286` |
| Stock complet | `#066047` | `#7DE6BD` |

[Premier lancement](vide.png) · [Grille claire](atelier.png) · [Grille sombre](sombre.png) · [Achats sur ordinateur](achats-sombre.png) · [Achats sur téléphone](achats.png) · [Fiche mobile](mobile-fiche.png)

Les captures sont issues du parcours de test avec des données fictives. Les illustrations isométriques sont tracées en SVG dans [art.js](../makerbase/web/art.js). Les styles et les thèmes sont définis dans [style.css](../makerbase/web/style.css).

Méthode de revue inspirée d’[Unslop](https://heydamir.design/unslop) de Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), adaptée à Makerbase.
