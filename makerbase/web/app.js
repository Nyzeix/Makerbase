'use strict'
const $ = (q) => document.querySelector(q),
  main = $('main'),
  modal = $('#modal')
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const stages = ['Idée', 'Conception', 'Prototype', 'Assemblage', 'Terminé', 'Archivé']
const euro = (c) => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
const when = (s) =>
  new Date(s).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
const size = (n) =>
  n < 1048576
    ? Math.ceil(n / 1024) + ' Kio'
    : (n / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mio'
const plural = (n, s) => n + ' ' + s + (n > 1 ? 's' : '')
const money = (p) => (p.price == null ? '—' : euro(p.price))
const need = (p) => Math.max(0, p.need - p.have)
const total = (parts, fn) => parts.reduce((s, p) => s + fn(p), 0)
const budget = (parts, qty) => {
  const unknown = parts.some((p) => p.price == null && qty(p))
  if (unknown && !parts.some((p) => p.price != null && qty(p))) return 'À chiffrer'
  return euro(total(parts, (p) => (p.price || 0) * qty(p))) + (unknown ? '*' : '')
}
const key = (q) =>
  q
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
const api = 'api/projects'
const base = (p) => `${api}/${p.id}/${p.rev}`
const path = (p, i, mode = 'preview') => `${base(p)}/files/${i}/${mode}`
const button = (a, i, t, c = '', val = '') =>
  `<button type="button" class="${c}" data-a="${a}" data-val="${esc(val)}">${i ? icon(i) : ''}${esc(t)}</button>`
const tool = (a, i, t, val = '', c = '') =>
  `<button type="button" data-a="${a}" data-val="${esc(val)}" aria-label="${esc(t)}" title="${esc(t)}" class="tool ${c}">${icon(i)}</button>`
const options = (choices, selected) =>
  choices.map((x) => `<option ${x === selected ? 'selected' : ''}>${esc(x)}</option>`).join('')
let projects = [],
  versions = [],
  current,
  tab = 'parts',
  page = 'home',
  category = '',
  stage = '',
  search = '',
  list = false,
  draft,
  dirty = false,
  busy = false,
  timer,
  opened = 0,
  focusProject
let dark = matchMedia('(prefers-color-scheme: dark)').matches
try {
  dark = JSON.parse(localStorage.getItem('makerbase.dark') ?? dark)
} catch {}
const theme = () => (document.documentElement.dataset.theme = dark ? 'dark' : 'light')
theme()
function toast(t, bad = false) {
  const el = $('#toast')
  clearTimeout(timer)
  el.textContent = t
  el.classList.toggle('bad', bad)
  el.hidden = false
  timer = setTimeout(() => (el.hidden = true), bad ? 7000 : 3300)
}
async function request(url, params = {}) {
  const res = await fetch(url, { ...params, headers: { 'X-Makerbase': '1', ...params.headers } })
  const data = await res
    .json()
    .catch(() => ({ error: 'Réponse inattendue. Vérifie la connexion et la taille des fichiers.' }))
  if (!res.ok || data.error) throw Error(data.error || 'Échec de la requête.')
  return data
}
const json = (url, body, method = 'POST') =>
  request(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const openDialog = (html) => {
  modal.innerHTML = html
  modal.showModal()
}
const warn = (title, text, action, label) =>
  openDialog(
    `<h2>${title}</h2><p>${text}</p><div class="row end">${button('close', '', 'Annuler', 'secondary')}${button(action, '', label, 'primary')}</div>`,
  )
function confirmAction(title, text, label) {
  return new Promise((resolve) => {
    openDialog(
      `<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row end"><button type="button" class="secondary" id="no">Annuler</button><button type="button" class="primary" id="yes">${esc(label)}</button></div>`,
    )
    modal.returnValue = ''
    modal.addEventListener('close', () => resolve(modal.returnValue === 'accept'), { once: true })
    $('#no').onclick = () => modal.close()
    $('#yes').onclick = () => modal.close('accept')
  })
}
function header() {
  const count = total(
    projects.filter((p) => p.stage !== 'Archivé'),
    (p) => p.parts.filter(need).length,
  )
  $('#head').innerHTML =
    `<div class="bar wrap"><button type="button" data-a="home" class="brand" aria-label="Makerbase, mes projets"><img src="web/mark.svg" width="32" height="32" alt="">Makerbase</button>
 <nav><button data-a="home" class="${page !== 'buy' ? 'on' : ''}">${icon('grid')}Projets</button><button data-a="buy" class="${page === 'buy' ? 'on' : ''}">${icon('cart')}Achats${count ? `<b class="count">${count}</b>` : ''}</button></nav>
 <div class="row">${tool('theme', dark ? 'sun' : 'moon', dark ? 'Thème clair' : 'Thème sombre')}${page !== 'edit' ? button('new', 'plus', 'Nouveau projet', page === 'detail' || !projects.length ? 'secondary' : 'primary') : ''}</div></div>`
}
function go(next, html) {
  $('#toast').hidden = true
  page = next
  header()
  main.innerHTML = html
  for (const control of main.querySelectorAll('.chips button, .switch button')) {
    control.setAttribute('aria-pressed', control.matches('.active, .selected'))
  }
  window.scrollTo(0, 0)
  document.title = (next === 'detail' ? current.title + ' · ' : '') + 'Makerbase'
}
// Même cartouche au bas de la vue du projet pour la grille, la liste et la fiche.
function cartouche(p) {
  return `<div class="cartouche"><span class="type" title="${esc(p.kind)}">${icon(kindIcon(p.kind))}<span>${esc(p.kind)}</span></span>
    <span class="phase">${esc(p.stage)}</span><span class="revision" aria-label="Version ${p.rev}">v${p.rev}</span></div>`
}
function art(p, interactive = false) {
  const i = p.files.findIndex((f) => f.kind === 'photo')
  const html =
    i < 0
      ? drawing(p.kind)
      : `<img class="cover" src="${path(p, i)}" alt="${esc(p.files[i].name)}" loading="lazy">`
  const c = i < 0 ? 'art plan' : 'art'
  return interactive && i >= 0
    ? `<button type="button" data-a="view" data-val="${i}" class="${c}">${html}${icon('zoom')}</button>`
    : `<div class="${c}">${html}</div>`
}
function stock(p) {
  const required = total(p.parts, (part) => part.need)
  if (!required) return '<span class="stock">Aucune pièce renseignée</span>'
  const missing = total(p.parts, need)
  const available = required - missing
  return `<span class="stock">
    <span><b>${available}</b> sur <b>${required}</b> en stock</span>
    <span class="${missing ? 'warn' : 'ok'}">${missing ? `<b>${missing}</b> à acheter` : 'Au complet'}</span>
    <progress aria-label="Pièces disponibles" max="${required}" value="${available}" class="${missing ? '' : 'full'}"></progress>
 </span>`
}
function card(p) {
  return `<button type="button" class="card panel" data-a="open" data-val="${p.id}">
    ${art(p)}${cartouche(p)}
    <div class="body">
     <h2>${esc(p.title)}</h2>
     <p>${esc(p.purpose || p.description || p.style || 'Description à compléter')}</p>
     <div class="cardfoot">${stock(p)}<span class="filecount" title="${plural(p.files.length, 'fichier')}" aria-label="${plural(p.files.length, 'fichier')}">${icon('clip')}${p.files.length}</span></div>
    </div></button>`
}
function home() {
  const types = [...new Set(projects.map((p) => p.kind))].sort((a, b) => a.localeCompare(b, 'fr'))
  if (!types.includes(category)) category = ''
  const filters = `<div class="filters"><label class="search">${icon('search')}<input id="query" type="search" placeholder="Projet ou pièce" aria-label="Rechercher un projet ou une pièce" value="${esc(search)}"></label>
 <select aria-label="Filtrer par étape" id="stage"><option value="">Toutes les étapes</option>${options(stages, stage)}</select>
 <div class="switch">${tool('grid', 'grid', 'Grille', '', list ? '' : 'selected')}${tool('list', 'list', 'Liste', '', list ? 'selected' : '')}</div></div>`
  go(
    'home',
    `<div class="heading"><h1>Mes projets <small id="count"></small></h1>${projects.length ? filters : ''}</div>` +
      (projects.length
        ? `<div class="chips" role="group" aria-label="Type de projet">${['', ...types].map((c) => button('cat', '', c || 'Tous', c === category ? 'active' : '', c)).join('')}</div>
 <div id="results"></div>`
        : `<section class="panel empty welcome"><div class="art plan">${drawing('Mécanique', true)}${drawing('Mixte')}${drawing('Électronique', true)}</div>
 <h2>Ton premier montage</h2><p>Réunis tes plans, tes photos et tes pièces. Tu pourras retrouver chaque version du montage.</p>${button('new', 'plus', 'Créer un projet', 'primary')}</section>`),
  )
  if (projects.length) results()
}
function results() {
  const found = projects.filter(
    (p) =>
      (!stage || stage === p.stage) &&
      (!category || category === p.kind) &&
      key(
        [
          p.title,
          p.kind,
          p.purpose,
          p.description,
          p.style,
          ...p.parts.map((x) => x.name),
          ...p.files.map((x) => x.name),
        ].join(' '),
      ).includes(key(search.trim())),
  )
  $('#count').textContent = found.length
  $('#results').className = list ? 'list' : 'cards'
  $('#results').innerHTML =
    found.map(card).join('') ||
    `<div class="empty"><h2>Aucun résultat</h2>${button('reset', '', 'Effacer les filtres', 'secondary')}</div>`
}
async function openProject(id, section = 'parts') {
  const history = await request(api + '/' + id + '/history')
  if (!history.length) throw Error('Ce projet a été supprimé.')
  versions = history
  current = history[0]
  tab = section
  projects = projects.map((p) => (p.id === id ? current : p))
  detail()
}
const saveLink = (p) =>
  `<a class="secondary" download href="${base(p)}/export">${icon('download')}Exporter le ZIP</a>`
function detail() {
  const p = current,
    past = p.rev !== versions[0].rev
  const controls = past
    ? button('latest', 'clock', 'Version actuelle', 'secondary') +
      button('restore', 'clock', 'Restaurer', 'primary')
    : button('edit', 'edit', 'Modifier', 'primary')
  go(
    'detail',
    `<div class="heading tight">${button('home', 'arrow', 'Mes projets', 'back')}<div class="row">${saveLink(p)}${controls}</div></div>
 ${past ? `<div class="banner">Version v${p.rev} · Lecture seule</div>` : ''}
 <section class="hero panel"><div class="plate">${art(p, true)}${cartouche(p)}</div><div class="overview">
 <h1>${esc(p.title)}</h1>${p.style ? `<span class="style">${esc(p.style)}</span>` : ''}
 ${p.purpose ? `<h3>Utilité</h3><p>${esc(p.purpose)}</p>` : ''}
 ${p.description ? `<h3>Description</h3><p>${esc(p.description)}</p>` : ''}
 <small>${esc(p.tag)}${p.tag ? ' · ' : ''}${when(p.saved)}</small>
 </div></section>
 <div class="tabs">${[
   ['parts', 'Pièces', p.parts.length],
   ['files', 'Fichiers', p.files.length],
   ['versions', 'Versions', versions.length],
 ]
   .map(([v, n, c]) => button('tab', '', n + ' (' + c + ')', tab === v ? 'on' : '', v))
   .join('')}</div><div id="section"></div>`,
  )
  section()
}
function partsTable(project, shopping = false) {
  const rows = project.parts
    .map((r, i) => {
      const left = need(r)
      if (shopping && !left) return ''
      const name = r.url
        ? `<a href="${esc(r.url)}" rel="noopener noreferrer" target="_blank" title="Ouvrir le lien d’achat">${esc(r.name)} ${icon('external')}</a>`
        : esc(r.name)
      const amount = r.price === null ? '—' : euro(r.price * left)
      return `<tr class="part">
      <th scope="row">${name}</th>
      <td class="quantity">${r.have} / ${r.need}<span> en stock</span></td>
      <td class="missing ${left ? 'warn' : 'ok'}">${left ? `${left}<span> à acheter</span>` : 'Au complet'}</td>
      <td class="unit">${money(r)}<span> / u.</span></td>
      <td class="amount">${shopping ? button('received', 'check', 'Reçu', 'secondary', project.id + ':' + i) : `<span>À prévoir </span>${amount}`}</td>
    </tr>`
    })
    .join('')
  return `<div class="panel nomenclature"><table aria-label="Pièces pour ${esc(project.title)}">
    <thead><tr><th scope="col">Référence</th><th scope="col">En stock / requis</th>
    <th scope="col">À acheter</th><th scope="col">Prix unitaire</th><th scope="col">${shopping ? 'Réception' : 'À prévoir'}</th></tr></thead>
    <tbody>${rows}</tbody></table></div>`
}
const empty = (text, action = '') => `<div class="empty panel"><p>${text}</p>${action}</div>`
const notes = (parts) =>
  parts.some((p) => p.price == null)
    ? '<small>* Les totaux excluent les prix non renseignés.</small>'
    : ''
function section() {
  const p = current,
    editable = p === versions[0]
  let html = ''
  if (tab === 'parts') {
    const parts = p.parts
    html = parts.length
      ? `<div class="row spread metrics">${stock(p)}<span>Coût total <b>${budget(parts, (r) => r.need)}</b></span><span>Budget restant <b>${budget(parts, need)}</b></span></div>
   ${partsTable(p)}${notes(parts)}`
      : empty(
          'Aucune pièce dans cette version',
          editable ? button('addparts', 'plus', 'Ajouter des pièces', 'secondary') : '',
        )
  } else if (tab === 'files') {
    html = p.files.length
      ? `<div class="documents">${p.files
          .map(
            (f, i) => `<article class="panel document">
   ${f.preview ? `<button data-a="view" data-val="${i}" class="thumb"><img src="${path(p, i)}" alt="Agrandir"></button>` : icon(f.kind === 'model' ? 'box' : 'file')}
   <div><b>${esc(f.name)}</b><small>${f.kind === 'model' ? 'Modèle' : f.kind === 'photo' ? 'Photo' : 'Document'} · ${size(f.size)}</small></div>
   <a aria-label="Télécharger ${esc(f.name)}" class="tool" download href="${path(p, i, 'original')}">${icon('download')}</a></article>`,
          )
          .join('')}</div>`
      : empty(
          'Aucun fichier dans cette version',
          editable ? button('addfiles', 'upload', 'Joindre un fichier', 'secondary') : '',
        )
  } else {
    html = `<div class="panel">${versions
      .map(
        (
          v,
          i,
        ) => `<div class="history" ${v === p ? 'aria-current="true"' : ''}><div class="v">v${v.rev}</div><div class="grow">
   <b>${esc(v.tag || v.memo || (v.rev === 1 ? 'Création du projet' : 'Mise à jour'))}</b>
   ${v.tag && v.memo ? `<p>${esc(v.memo)}</p>` : ''}
   <small>${when(v.saved)} · ${plural(v.parts.length, 'référence')} · ${plural(v.files.length, 'fichier')}</small>
   <div class="diff">${changes(v, versions[i + 1])}</div></div>
   ${v === p ? '<span class="viewing">Affichée</span>' : button('revision', '', 'Consulter', 'secondary', i)}</div>`,
      )
      .join('')}</div>`
  }
  for (const control of main.querySelectorAll('.tabs button')) {
    control.setAttribute('aria-pressed', control.dataset.val === tab)
  }
  $('#section').innerHTML = html
}
function changes(a, b) {
  if (!b) return ''
  const labels = {
    title: 'Nom',
    kind: 'Type',
    style: 'Style',
    stage: 'Étape',
    description: 'Description',
    purpose: 'Utilité',
    parts: 'Pièces',
    files: 'Fichiers',
  }
  return Object.keys(labels)
    .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
    .map((k) => `<span>${labels[k]}</span>`)
    .join('')
}
function buying() {
  const groups = projects.filter((p) => p.stage !== 'Archivé' && p.parts.some(need)),
    all = groups.flatMap((p) => p.parts.filter(need))
  go(
    'buy',
    `<div class="heading"><h1>Liste d’achats</h1></div>` +
      (groups.length
        ? `<div class="metrics row spread"><span>${plural(total(all, need), 'pièce')} · ${plural(all.length, 'référence')} · ${plural(groups.length, 'projet')}</span><span>Budget restant <b>${budget(all, need)}</b></span></div>
 ${groups.map((p) => `<div class="shop"><div class="row spread">${button('open', 'box', p.title, 'back', p.id)}<b>${budget(p.parts, need)}</b></div>${partsTable(p, true)}</div>`).join('')}${notes(all)}<small>Les projets archivés sont exclus. « Reçu » complète le stock et crée une version.</small>`
        : empty('Aucune pièce à acheter', button('home', 'arrow', 'Mes projets', 'secondary'))),
  )
}
function lightbox(i) {
  const f = current.files[i]
  modal.innerHTML = `<div class="row spread"><b>${esc(f.name)}</b>${tool('close', 'close', 'Fermer')}</div><img class="big" src="${path(current, i)}" alt="Aperçu">
 <a class="secondary" download href="${path(current, i, 'original')}">${icon('download')}Télécharger l’original</a>`
  modal.showModal()
}

function edit(p, anchor) {
  draft = {
    id: p?.id,
    base: p?.rev || 0,
    files: p ? p.files.map((f, i) => ({ ...f, source: f.preview ? path(p, i) : '' })) : [],
  }
  dirty = false
  const custom = p && !kinds.includes(p.kind)
  go(
    'edit',
    `<form id="editor">
 <div class="heading"><h1>${p ? 'Modifier le projet' : 'Nouveau projet'}</h1>
 ${p ? `<span class="version">v${p.rev} → v${p.rev + 1}</span>` : ''}</div>
 <section class="panel formbox"><h2>Fiche du projet</h2><div class="fields">
 <label class="wide">Nom du projet *<input name="title" required maxlength="120" value="${esc(p?.title)}" placeholder="Boîtier Raspberry Pi 5"></label>
 <label>Type de projet<select id="kind" name="kind">${options(kinds, custom ? 'Autre' : p?.kind || 'Mixte')}</select></label>
 <label>Étape<select name="stage">${options(stages, p?.stage)}</select></label>
 <label class="wide" id="customrow" ${custom || p?.kind === 'Autre' ? '' : 'hidden'}>Type personnalisé<input name="custom" maxlength="60" placeholder="Ex. Robotique" value="${custom ? esc(p.kind) : ''}"></label>
 <label class="wide">Style<input name="style" maxlength="180" value="${esc(p?.style)}" placeholder="Compact, industriel, aluminium noir…"></label>
 <label class="wide">À quoi sert ce projet ?<textarea rows="2" name="purpose" maxlength="1000" placeholder="Protéger la carte et améliorer le refroidissement.">${esc(p?.purpose)}</textarea></label>
 <label class="wide">Description<textarea rows="4" name="description" maxlength="10000" placeholder="Dimensions, contraintes, étapes de fabrication…">${esc(p?.description)}</textarea></label></div></section>
 <section class="panel formbox" id="partbox"><div class="row spread"><h2>Pièces</h2>${button('part', 'plus', 'Ajouter une pièce', 'secondary')}</div>
 <p>Indique ce que tu as déjà. Les quantités manquantes apparaîtront dans Achats.</p>
 <div id="rows">${p?.parts.map(rowForm).join('') || ''}</div><div class="row spread" id="subtotal"></div></section>
 <section class="panel formbox" id="filebox"><h2>Photos, modèles et documents</h2>
 <p>La première photo sert de couverture. Tu peux aussi joindre tes plans FreeCAD, STEP, STL, KiCad, PDF ou ZIP.</p>
 <label class="drop" id="drop">${icon('upload')}<b>Choisir ou déposer des fichiers</b><small>64 Mio par fichier · 128 Mio par enregistrement</small><input type="file" id="uploads" multiple></label>
 <div id="attachments"></div></section>
 <section class="panel formbox"><h2>Version ${draft.base + 1}</h2>
 <div class="fields"><label>Repère de version<input name="tag" maxlength="80" placeholder="Ex. Prototype B"></label>
 <label>Note de version<textarea name="memo" rows="2" maxlength="1000" placeholder="Ce qui change…"></textarea></label></div></section>
 <div id="actions"><div>${p ? button('delete', 'trash', 'Supprimer', 'danger') : ''}</div><div class="row">${button('cancel', '', 'Annuler', 'secondary')}<button type="submit" class="primary">${icon('check')}${p ? 'Enregistrer la version' : 'Créer le projet'}</button></div></div></form>`,
  )
  showFiles()
  summary()
  if (anchor) $(anchor).scrollIntoView()
  if (anchor === '#partbox') addRow()
}
function rowForm(r = { need: 1, have: 0, price: null }) {
  return `<div class="partedit"><label class="partname">Pièce *<input required maxlength="160" data-k="name" placeholder="Vis M3 × 12" value="${esc(r.name)}"></label>
 <label>Requis<input type="number" min="1" max="99999" required data-k="need" value="${r.need}"></label>
 <label>En stock<input type="number" min="0" max="99999" required data-k="have" value="${r.have}"></label>
 <label>Prix unit. (€)<input type="number" min="0" max="999999.99" step="0.01" data-k="price" placeholder="—" value="${r.price === null ? '' : r.price / 100}"></label>
 ${tool('delpart', 'trash', 'Retirer la pièce')}
 <label class="url">Lien d’achat<input type="url" maxlength="2048" placeholder="https://…" data-k="url" value="${esc(r.url)}"></label>
 <div class="row"><small class="balance"></small>${button('have', '', 'Tout en stock', 'link')}</div></div>`
}
function addRow() {
  $('#rows').insertAdjacentHTML('beforeend', rowForm())
  dirty = true
  summary()
  $('#rows .partedit:last-child input').focus()
}
function parts() {
  return [...document.querySelectorAll('.partedit')].map((row) => {
    const value = (k) => row.querySelector(`[data-k="${k}"]`).value
    const r = {
      name: value('name'),
      url: value('url'),
      need: Number(value('need')),
      have: Number(value('have')),
      price: value('price') === '' ? null : Math.round(Number(value('price')) * 100),
    }
    row.querySelector('.balance').textContent = need(r) ? need(r) + ' à acheter' : 'Au complet'
    return r
  })
}
function summary() {
  const rows = parts()
  $('#subtotal').innerHTML = rows.length
    ? `<span>Budget restant <b>${budget(rows, need)}</b></span>${notes(rows)}`
    : ''
}
async function addFiles(incoming) {
  for (const file of incoming) {
    if (!file.size || file.size > 64 * 1048576) {
      toast(file.name + ' · fichier vide ou supérieur à 64 Mio.', true)
      continue
    }
    const previous = draft.files.findIndex((f) => f.name.toLowerCase() === file.name.toLowerCase())
    if (
      previous >= 0 &&
      !(await confirmAction(
        'Remplacer le fichier ?',
        '« ' +
          file.name +
          ' » sera remplacé dans la nouvelle version. Les versions enregistrées restent intactes.',
        'Remplacer',
      ))
    )
      continue
    const photo = /\.(jpg|jpeg|png|webp|heic|heif|avif)$/i.test(file.name)
    const f = {
      file,
      name: file.name,
      size: file.size,
      kind: photo ? 'photo' : 'file',
      source: photo && !/\.hei[cf]$/i.test(file.name) ? URL.createObjectURL(file) : '',
    }
    if (previous >= 0) {
      revoke(draft.files[previous])
      draft.files[previous] = f
    } else draft.files.push(f)
    dirty = true
  }
  showFiles()
}
function revoke(f) {
  if (f?.file && f.source) URL.revokeObjectURL(f.source)
}
function discard() {
  draft?.files.forEach(revoke)
  draft = null
  dirty = false
}
function showFiles() {
  const top = draft.files.find((f) => f.kind === 'photo')
  $('#attachments').innerHTML = draft.files
    .map(
      (f, i) => `<div class="attachment row">
 ${f.source ? `<img src="${esc(f.source)}" alt="">` : icon('file')}
 <div class="grow"><b>${esc(f.name)}</b><small>${size(f.size)}${f === top ? ' · Couverture' : ''}</small></div>
 ${f.kind === 'photo' && f !== top ? tool('cover', 'star', 'Choisir comme couverture', i) : ''}
 ${tool('remove', 'close', 'Retirer le fichier', i)}</div>`,
    )
    .join('')
}
function payload(data) {
  const form = new FormData(),
    files = data.files.map((f) => {
      if (f.file) {
        const upload = form.getAll('files').length
        form.append('files', f.file)
        return { upload }
      }
      return { name: f.name, key: f.key }
    })
  if (total(data.files, (f) => f.file?.size || 0) >= 128 * 1048576)
    throw Error('Enregistre tes fichiers en plusieurs fois (128 Mio par envoi).')
  form.append('data', JSON.stringify({ ...data, files }))
  return form
}
function updated(p) {
  projects = [p, ...projects.filter((x) => x.id !== p.id)]
}
async function save(form) {
  const values = Object.fromEntries(new FormData(form))
  if (values.kind === 'Autre' && values.custom.trim()) values.kind = values.custom
  const action = form.querySelector('button[type=submit]')
  const old = action.innerHTML
  try {
    action.textContent = 'Enregistrement…'
    form.inert = true
    const p = await request(api + (draft.id ? '/' + draft.id : ''), {
      method: 'POST',
      body: payload({ ...values, ...draft, parts: parts() }),
    })
    discard()
    updated(p)
    reset()
    versions = [p, ...(p.rev === 1 ? [] : versions)]
    current = p
    tab = 'parts'
    detail()
    toast('Version ' + p.rev + ' enregistrée')
  } finally {
    form.inert = false
    action.innerHTML = old
  }
}
function reset() {
  category = ''
  stage = ''
  search = ''
}
async function refresh() {
  projects = await request(api)
  home()
}
async function act(a, v, b) {
  if (a === 'theme') {
    dark = !dark
    theme()
    header()
    try {
      localStorage.setItem('makerbase.dark', JSON.stringify(dark))
    } catch {}
    return
  }
  if (page === 'edit' && ['home', 'buy', 'cancel'].includes(a)) {
    if (
      dirty &&
      !(await confirmAction(
        'Quitter le projet ?',
        'Les modifications non enregistrées seront perdues.',
        'Quitter',
      ))
    )
      return
    const existing = draft.id
    discard()
    if (a === 'cancel') {
      if (existing) detail()
      else home()
      return
    }
  }
  switch (a) {
    case 'home':
    case 'reset':
      reset()
      await refresh()
      break
    case 'new':
      edit(null)
      break
    case 'edit':
      edit(current)
      break
    case 'addparts':
      edit(current, '#partbox')
      break
    case 'addfiles':
      edit(current, '#filebox')
      break
    case 'open':
      await openProject(v)
      break
    case 'cat':
      category = v
      home()
      break
    case 'grid':
    case 'list':
      list = a === 'list'
      home()
      break
    case 'buy':
      projects = await request(api)
      buying()
      break
    case 'tab':
      tab = v
      document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b))
      section()
      break
    case 'view':
      lightbox(+v)
      break
    case 'latest':
    case 'revision':
      current = versions[+v || 0]
      tab = 'parts'
      detail()
      break
    case 'close':
      modal.close()
      break
    case 'restore':
      warn(
        'Restaurer la version ' + current.rev + ' ?',
        'Une nouvelle version reprendra toute la fiche, les pièces et les fichiers de cette version. Les autres versions resteront disponibles.',
        'confirmrestore',
        'Restaurer',
      )
      break
    case 'confirmrestore': {
      const p = await json(api + '/' + current.id + '/restore/' + current.rev, { base: versions[0].rev })
      modal.close()
      updated(p)
      versions.unshift(p)
      current = p
      tab = 'versions'
      detail()
      toast('Version restaurée en v' + p.rev)
      break
    }
    case 'part':
      addRow()
      break
    case 'delpart':
      b.closest('.partedit').remove()
      summary()
      dirty = true
      break
    case 'have': {
      const row = b.closest('.partedit')
      row.querySelector('[data-k=have]').value = row.querySelector('[data-k=need]').value
      dirty = true
      summary()
      break
    }
    case 'remove':
      revoke(draft.files.splice(+v, 1)[0])
      dirty = true
      showFiles()
      break
    case 'cover':
      draft.files.unshift(draft.files.splice(+v, 1)[0])
      dirty = true
      showFiles()
      break
    case 'received': {
      const [id, index] = v.split(':'),
        p = projects.find((x) => x.id === id),
        r = p.parts[index]
      focusProject = { p, index }
      warn(
        'Confirmer la réception ?',
        esc(p.title) +
          ' · ' +
          need(r) +
          ' × ' +
          esc(r.name) +
          '. Le stock sera mis à jour dans une nouvelle version.',
        'confirmreceived',
        'Confirmer',
      )
      break
    }
    case 'confirmreceived': {
      const { p, index } = focusProject
      const rows = p.parts.map((r, i) => (i === +index ? { ...r, have: r.need } : r))
      const next = await request(api + '/' + p.id, {
        method: 'POST',
        body: payload({
          ...p,
          base: p.rev,
          tag: '',
          memo: 'Réception · ' + rows[index].name,
          parts: rows,
        }),
      })
      updated(next)
      modal.close()
      buying()
      toast('Stock mis à jour')
      break
    }
    case 'delete':
      openDialog(
        `<h2>Supprimer le projet ?</h2><p>Toutes les versions et leurs fichiers seront supprimés définitivement. Pour les conserver, choisis plutôt l’étape « Archivé ».</p><label>Recopie « ${esc(current.title)} »<input id="confirmname"></label><div class="row end">${button('close', '', 'Annuler', 'secondary')}${button('confirmdelete', 'trash', 'Supprimer', 'danger')}</div>`,
      )
      break
    case 'confirmdelete':
      if ($('#confirmname').value !== current.title) {
        $('#confirmname').setCustomValidity('Recopie le nom exact du projet.')
        $('#confirmname').reportValidity()
        return
      }
      await json(api + '/' + current.id, { base: draft.base, title: current.title }, 'DELETE')
      modal.close()
      discard()
      projects = projects.filter((p) => p.id !== current.id)
      home()
      toast('Projet supprimé')
      break
  }
}
async function perform(fn) {
  if (busy) return
  busy = true
  try {
    await fn()
  } catch (err) {
    const text =
      err instanceof TypeError
        ? 'Connexion interrompue. Vérifie l’état du projet avant de réessayer.'
        : err.message
    if (modal.open) modal.close()
    toast(text, true)
  } finally {
    busy = false
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]')
  if (b) perform(() => act(b.dataset.a, b.dataset.val, b))
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  perform(() => save(e.target))
})
document.addEventListener('input', (e) => {
  if (e.target.id === 'query') {
    search = e.target.value
    results()
  }
  if (e.target.id === 'confirmname') e.target.setCustomValidity('')
  if (e.target.closest('#editor')) {
    dirty = true
    if (e.target.closest('#rows')) summary()
  }
})
document.addEventListener('change', (e) => {
  const t = e.target
  if (t.id === 'kind') $('#customrow').hidden = t.value !== 'Autre'
  if (t.id === 'stage') {
    stage = t.value
    results()
  }
  if (t.id === 'uploads') {
    const batch = Array.from(t.files)
    t.value = ''
    perform(() => addFiles(batch))
  }
})
document.addEventListener('dragover', (e) => {
  if (e.target.closest('.drop')) e.preventDefault()
})
document.addEventListener('drop', (e) => {
  if (e.target.closest('.drop')) {
    e.preventDefault()
    const batch = Array.from(e.dataTransfer.files)
    perform(() => addFiles(batch))
  }
})
window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault()
    e.returnValue = ''
  }
})
header()
perform(refresh)
