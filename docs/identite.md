# Makerbase · Carnet de fabrication

Dans l’atelier, on ouvre un projet pour reconnaître le montage, retrouver la bonne révision et savoir quelles pièces préparer. Les photos et les dessins isométriques servent à repérer les projets. Sous chaque visuel, un cartouche inspiré des plans de fabrication réunit le type, l’étape et la version.

![Fiche d’un boîtier de démonstration en thème graphite](fiche-sombre.png)

## Principes de l’interface

| Élément | Règle |
| --- | --- |
| Espacement | Grille de 4 px. Marges de 32 px sur grand écran, 16 px sur téléphone et 12 px sur les écrans les plus étroits. |
| Couleur | Papier clair ou graphite. Le cobalt guide les actions et la sélection. L’ocre signale les quantités manquantes et le vert un stock complet. |
| Icônes | Pictogrammes au trait de 1,5 unité dans une boîte de 16 px. Les dessins des pièces ont leur propre échelle. |
| Libellés | « 8 sur 12 en stock · 4 à acheter » distingue la disponibilité des pièces de l’étape du projet. |
| Typographie | Space Grotesk pour le texte. JetBrains Mono pour les révisions, quantités et prix. Graisses de 400 à 600. |
| Mise en page | La grille, la liste et la fiche gardent le même cartouche. La nomenclature aligne les chiffres à droite et replace les libellés auprès des valeurs sur téléphone. |
| Détails | Les traits fins séparent les cellules. Le clavier dispose d’un contour de focus et la version consultée est identifiée dans l’historique. |
| Visuels | La photo choisie apparaît sur la carte et en entier dans la fiche. En son absence, le type détermine le dessin sur papier pointé. Les dessins représentent une catégorie, sans dimensions réelles. |
| Mouvement | Transitions de 140 ms pour les commandes. Les cartes restent fixes au survol. Le réglage de réduction des animations est respecté. |

## Couleurs de référence

| Usage | Clair | Sombre |
| --- | --- | --- |
| Fond | `#F6F7FA` | `#11141A` |
| Fiche | `#FFFFFF` | `#1B2029` |
| Texte | `#17202F` | `#F3F6FF` |
| Texte secondaire | `#5F6B7D` | `#ACB6C8` |
| Indications discrètes | `#687281` | `#9AA8BB` |
| Sélection et liens | `#284EEA` | `#9AB3FF` |
| Pièces à acheter | `#A55208` | `#FFB36B` |
| Stock complet | `#097D5A` | `#58D4AB` |

[Grille claire](atelier.png) · [Grille sombre](sombre.png) · [Achats sur ordinateur](achats-sombre.png) · [Achats sur téléphone](achats.png) · [Fiche mobile](mobile-fiche.png)

Les captures sont issues du parcours de test avec des données fictives. Les illustrations isométriques sont tracées en SVG dans [art.js](../makerbase/web/art.js). Les styles et les thèmes sont définis dans [style.css](../makerbase/web/style.css).

Méthode de revue inspirée d’[Unslop](https://heydamir.design/unslop) de Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), adaptée à Makerbase.
