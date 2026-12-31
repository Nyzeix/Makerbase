# Makerbase design

The workshop notebook helps makers recognise a build, check its version and see which parts to prepare. The title block below each photo or drawing shows the project type, stage and version.

![A sample enclosure in the dark theme](project-dark.png)

## Drawing board

The light theme takes its brown grid from [Canson graph paper](https://fr.canson.com/pochette-papier-millimetre). The dark theme uses pale lines on Prussian blue, inspired by this [1938 Maserati engine drawing](https://tile.loc.gov/storage-services/master/pnp/habshaer/in/in0500/in0543/data/in0543data.pdf#page=18). [Charles Apgar’s radio circuit](https://commons.wikimedia.org/wiki/File:Charles_Apgar_audion_circuit.png) informed the electronic symbols.

[CSS](../makerbase/web/style.css) draws an 8 px grid with stronger lines every 40 and 80 px. The grid fades behind text. Forms, tables and photos have solid backgrounds. The original [SVG drawings](../makerbase/web/art.js) work offline.

## Interface

- Space elements in multiples of 4 px. Leave an 8 px plain margin around framed drawings.
- Use cobalt or pale blue for actions, ochre for missing parts and green for full stock. Show the quantities in text.
- Use 16 px icons with a 1.5 unit stroke. Set text in Space Grotesk and versions, quantities and prices in JetBrains Mono. Use weights from 400 to 600.
- Show three drawings on the first desktop visit and the exploded view on phones. Right-align quantities in tables and pair values with labels on narrow screens.
- Mark keyboard focus and the selected version. Keep cards still on hover. Use 140 ms transitions for controls and respect reduced motion.
- Show the full cover photo in the project view. Without a photo, illustrate the category with a gear and section view, circuit board or exploded enclosure. Only the original design file gives real dimensions.

## Palette

| Usage | Light | Dark |
| --- | --- | --- |
| Page | `#F9F5E9` | `#0C273F` |
| Drawing paper | `#FFFBF0` | `#103958` |
| Drawing ink | `#214766` | `#E4F4FF` |
| Panel | `#FFFEF9` | `#112E48` |
| Text | `#182B3A` | `#F3F9FF` |
| Secondary text | `#3E4D59` | `#C6D9E7` |
| Muted text | `#4D575E` | `#B2C9DA` |
| Selection and links | `#2046C9` | `#A6D4FF` |
| Missing parts | `#873D09` | `#FFC286` |
| Full stock | `#066047` | `#7DE6BD` |

[First launch](empty.png) · [Light](workshop.png) · [Dark](dark.png) · [Shopping](shopping-dark.png) · [Mobile shopping](shopping.png) · [Mobile project](mobile-project.png)

Screenshots use fictional projects from the browser tests. Design review adapted from [Unslop](https://heydamir.design/unslop) by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
