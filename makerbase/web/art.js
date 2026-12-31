// Pictogrammes et dessins isométriques de l'atelier.
const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  list: 'M4 5h.1M4 12h.1M4 19h.1M9 5h12M9 12h12M9 19h12',
  cart: 'M2 3h3l3 13h11l3-10H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0M20 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  moon: 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2V1M12 23v-1M2 12H1M23 12h-1M4 4l1 1M19 19l1 1M20 4l-1 1M4 20l1-1',
  plus: 'M12 4v16M4 12h16',
  minus: 'M5 12h14',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  chip: 'M5 5h14v14H5z M9 9h6v6H9z M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3',
  box: 'M12 2 2.8 7v10l9.2 5 9.2-5V7z M3 7l9 5 9-5M12 12v10',
  layers: 'M12 2 2 7l10 5 10-5z M2 12l10 5 10-5M2 17l10 5 10-5',
  tool: 'M15 10l-1-4 3-3a6 6 0 0 0-7.5 7.5L3 17a2.8 2.8 0 0 0 4 4l6.5-6.5A6 6 0 0 0 21 7l-3 3z',
  clip: 'M20 12 11 21A6 6 0 0 1 3 12l10-10a4 4 0 0 1 6 6L9 18a2 2 0 1 1-3-3l10-10',
  arrow: 'M20 12H4M11 5l-7 7 7 7',
  right: 'm9 6 6 6-6 6',
  external: 'M14 3h7v7M21 3 10 14M10 5H4v15h15v-6',
  close: 'm5 5 14 14M5 19 19 5',
  check: 'm4 12 5 5L20 6',
  edit: 'M3 21l5-1 13-13-4-4L4 16z M14 6l4 4',
  upload: 'M4 15v5h16v-5M12 16V3M6 9l6-6 6 6',
  download: 'M4 16v4h16v-4M12 3v12M7 10l5 5 5-5',
  clock: 'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l4 2',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  photo: 'M3 4h18v16H3zM4 17l5-5 4 4 3-3 5 5M17 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  file: 'M6 2h8l5 5v15H5V2zM13 2v6h6M9 12h6M9 16h6',
  star: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  zoom: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
}
function icon(name) {
  return (
    '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[name] +
    '"/></svg>'
  )
}
const kinds = [
  'Électronique',
  'Mécanique',
  'Mixte',
  'Impression 3D',
  'Informatique',
  'Menuiserie',
  'Autre',
]
const kindIcon = (k) => ['chip', 'tool', 'layers', 'box', 'grid', 'tool'][kinds.indexOf(k)] || 'box'

// Projection axonométrique, les cotes sont décoratives.
function drawing(kind) {
  const idx = kinds.indexOf(kind),
    board = idx === 0 || idx === 4,
    gear = idx === 1,
    kit = idx === 2
  const p = (x, y, z = 0) => [180 + (x - y) * 0.9, 112 + (x + y) * 0.43 - z]
  const point = (a) => p(...a).join(',')
  const path = (pts, fill = 'none', close = false, extra = '') =>
    `<path d="M${pts.map(point).join('L')}${close ? 'Z' : ''}" fill="${fill}" ${extra}/>`
  const line = (...pts) => path(pts)
  const oval = (x, y, z, r, fill) =>
    `<ellipse cx="${p(x, y, z)[0]}" cy="${p(x, y, z)[1]}" rx="${r * 1.27}" ry="${r * 0.608}" fill="${fill}"/>`
  const white = 'var(--paper)',
    pale = 'var(--pale)',
    shade = 'var(--shade)',
    ink = 'currentColor'
  function prism(x, y, z, w, l, h, t = white, s = shade) {
    return (
      path(
        [
          [x, y + l, z],
          [x + w, y + l, z],
          [x + w, y + l, z + h],
          [x, y + l, z + h],
        ],
        pale,
        true,
      ) +
      path(
        [
          [x + w, y + l, z],
          [x + w, y, z],
          [x + w, y, z + h],
          [x + w, y + l, z + h],
        ],
        s,
        true,
      ) +
      path(
        [
          [x, y, z + h],
          [x + w, y, z + h],
          [x + w, y + l, z + h],
          [x, y + l, z + h],
        ],
        t,
        true,
      )
    )
  }
  function cylinder(z, r, h) {
    return (
      oval(0, 0, z, r, shade) +
      `<rect x="${180 - r * 1.27}" y="${112 - z - h}" width="${2 * r * 1.27}" height="${h}" fill="${shade}" stroke="none"/>` +
      [-1, 1].map((a) => `<path d="M${180 + a * r * 1.27} ${112 - z - h}v${h}"/>`).join('') +
      oval(0, 0, z + h, r, white)
    )
  }
  const frame = kit ? '0 3 360 216' : '0 12 360 196'
  let s = `<svg aria-hidden="true" class="diagram" viewBox="${frame}" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"><g opacity=".43" stroke-dasharray="4 4" stroke-width=".8">${line([-134, 0], [134, 0]) + line([0, -134], [0, 134])}<path d="M180 11v182"/></g>`
  if (gear) {
    const teeth = Array.from({ length: 72 }, (_, i) => {
      const a = (i * Math.PI) / 36,
        r = [54, 64, 64, 54][i % 4]
      return [r * Math.cos(a), r * Math.sin(a)]
    })
    const ring = (z) => teeth.map(([x, y]) => [x, y, z])
    s += cylinder(-29, 39, 14) + path(ring(-14), shade, true)
    for (let i = 0; i < 72; i++) {
      const a = teeth[i],
        b = teeth[(i + 1) % 72]
      if (a[0] - a[1] > b[0] - b[1])
        s += path(
          [
            [...a, -14],
            [...b, -14],
            [...b, 9],
            [...a, 9],
          ],
          b[1] > a[1] ? shade : pale,
          true,
        )
    }
    s += path(ring(9), white, true) + oval(0, 0, 9, 47, pale) + oval(0, 0, 9, 43, white)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      s += oval(33 * Math.cos(a), 33 * Math.sin(a), 9, 6, shade)
    }
    s += cylinder(9, 24, 16) + cylinder(25, 18, 8) + oval(0, 0, 33, 11, ink) + oval(0, 0, 33, 8, shade)
    s +=
      '<path d="M105 64 68 42H30m144 50 61-55h39M95 158h170M95 135v30m170-30v30m-174-3 8-8m162 8 8-8" opacity=".65"/>'
  } else {
    const z = kit ? -5 : board ? 1 : -21
    if (kit) {
      s += prism(-59, -39, -44, 118, 78, 19) + prism(-54, -33, -25, 108, 66, 2, pale)
      for (let i = 0; i < 6; i++) s += prism(-39 + i * 9, 39, -39, 4, 0, 9, shade)
      for (const x of [-47, 47])
        for (const y of [-27, 27])
          s += path(
            [
              [x, y, -24],
              [x, y, 45],
            ],
            'none',
            false,
            'stroke-dasharray="3 3"',
          )
    }
    s += prism(-55, -35, z, 110, 70, 6, pale)
    for (const x of [-48, 48]) for (const y of [-28, 28]) s += oval(x, y, z + 6, 3, white)
    if (kit || board) {
      for (let i = 0; i < 8; i++) {
        let x = -11 + i * 3.4
        s +=
          line([x, 10, z + 6], [x, 14 + i, z + 6], [x + 8, 22 + i, z + 6]) +
          line([x, -8, z + 6], [x, -24, z + 6])
        s += prism(-16, -11 + i * 3, z + 6, 32, 1, 2)
      }
      s += prism(-13, -12, z + 8, 26, 25, 5, shade) + prism(-9, -8, z + 13, 18, 17, 1)
      s += prism(-40, -31, z + 6, 72, 8, 6, ink)
      for (let i = 0; i < 17; i++) s += prism(-38 + i * 4, -29, z + 12, 1, 2, 6)
      for (let i = 0; i < 3; i++)
        s += prism(34, -27 + i * 21, z + 6, 25, 17, 15) + prism(59, -24 + i * 21, z + 9, 0, 11, 8, ink)
      for (let i = 0; i < 4; i++) s += prism(-46, 2 + i * 6, z + 6, 17, 4, 5)
      s += prism(-45, -16, z + 6, 14, 12, 8, shade)
    }
    if (!board) {
      const top = kit ? 44 : 23
      if (!kit) s += prism(-47, -27, z + 6, 94, 54, 34, white, pale)
      s += prism(-58, -38, top, 116, 76, 6)
      for (let i = 0; i < 9; i++) s += prism(-32 + i * 8, -18, top + 6, 3, 36, 0, shade)
      for (const x of [-49, 49]) for (const y of [-29, 29]) s += oval(x, y, top + 6, 2, pale)
    }
    s += `<g opacity=".72">${line([-55, 43, z], [-55, 64, z]) + line([55, 43, z], [55, 64, z]) + line([-59, 55, z], [59, 55, z]) + line([62, 35, z], [83, 35, z]) + line([62, -35, z], [83, -35, z]) + line([74, -39, z], [74, 39, z])}</g>`
  }
  return s + '<path d="M32 89h10m-5-5v10M317 115h10m-5-5v10" opacity=".6"/></svg>'
}
