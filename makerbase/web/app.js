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
const euro = (c) => (c / 100).toLocaleString(locale(), { style: 'currency', currency: 'EUR' })
const when = (s) =>
  new Date(s).toLocaleString(locale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
const size = (n) =>
  n < 1048576
    ? Math.ceil(n / 1024) + (language === 'en' ? ' KiB' : ' Kio')
    : (n / 1048576).toLocaleString(locale(), { maximumFractionDigits: 1 }) +
      (language === 'en' ? ' MiB' : ' Mio')
const plural = (n, s) => n + ' ' + s + ((language === 'en' ? n !== 1 : n > 1) ? 's' : '')
const money = (p) => (p.price == null ? '—' : euro(p.price))
const need = (p) => Math.max(0, p.need - p.have)
const total = (parts, fn) => parts.reduce((s, p) => s + fn(p), 0)
const budget = (parts, qty) => {
  const unknown = parts.some((p) => p.price == null && qty(p))
  if (unknown && !parts.some((p) => p.price != null && qty(p))) return t('unpriced')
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
  choices
    .map(
      (x) =>
        `<option value="${esc(x)}" ${x === selected ? 'selected' : ''}>${esc(choices === stages ? stageName(x) : kindName(x))}</option>`,
    )
    .join('')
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
  const res = await fetch(url, {
    ...params,
    headers: { 'X-Makerbase': '1', 'X-Makerbase-Language': language, ...params.headers },
  })
  const data = await res.json().catch(() => ({ error: t('unexpected') }))
  if (!res.ok || data.error) throw Error(data.error || t('requestFailed'))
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
    `<h2>${title}</h2><p>${text}</p><div class="row end">${button('close', '', t('cancel'), 'secondary')}${button(action, '', label, 'primary')}</div>`,
  )
function confirmAction(title, text, label) {
  return new Promise((resolve) => {
    openDialog(
      `<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row end"><button type="button" class="secondary" id="no">${t('cancel')}</button><button type="button" class="primary" id="yes">${esc(label)}</button></div>`,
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
    `<div class="bar wrap"><button type="button" data-a="home" class="brand" aria-label="${t('homeLabel')}"><img src="web/mark.svg" width="32" height="32" alt="">Makerbase</button>
 <nav><button data-a="home" class="${page !== 'buy' ? 'on' : ''}">${icon('grid')}${t('jobs')}</button><button data-a="buy" class="${page === 'buy' ? 'on' : ''}">${icon('cart')}${t('shop')}${count ? `<b class="count">${count}</b>` : ''}</button></nav>
 <span class="languages" role="group" aria-label="${t('language')}">${['fr', 'en'].map((code) => `<button type="button" lang="${code}" data-a="language" data-val="${code}" aria-pressed="${language === code}" aria-label="${code === 'fr' ? 'Français' : 'English'}">${code.toUpperCase()}</button>`).join('')}</span>
 <div class="row">${tool('theme', dark ? 'sun' : 'moon', dark ? t('light') : t('dark'))}${page !== 'edit' ? button('new', 'plus', t('newProject'), page === 'detail' || !projects.length ? 'secondary' : 'primary') : ''}</div></div>`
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
// Shared title block for cards, list rows and project details.
function cartouche(p) {
  return `<div class="cartouche"><span class="type" title="${esc(kindName(p.kind))}">${icon(kindIcon(p.kind))}<span>${esc(kindName(p.kind))}</span></span>
    <span class="phase">${esc(stageName(p.stage))}</span><span class="revision" aria-label="Version ${p.rev}">v${p.rev}</span></div>`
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
  if (!required) return `<span class="stock">${t('noParts')}</span>`
  const missing = total(p.parts, need)
  const available = required - missing
  return `<span class="stock">
    <span><b>${available}</b> ${t('of')} <b>${required}</b> ${t('inStock')}</span>
    <span class="${missing ? 'warn' : 'ok'}">${missing ? `<b>${missing}</b> ${t('toBuy')}` : t('complete')}</span>
    <progress aria-label="${t('available')}" max="${required}" value="${available}" class="${missing ? '' : 'full'}"></progress>
 </span>`
}
function card(p) {
  return `<button type="button" class="card panel" data-a="open" data-val="${p.id}">
    ${art(p)}${cartouche(p)}
    <div class="body">
     <h2>${esc(p.title)}</h2>
     <p>${esc(p.purpose || p.description || p.style || t('noDescription'))}</p>
     <div class="cardfoot">${stock(p)}<span class="filecount" title="${plural(p.files.length, t('file'))}" aria-label="${plural(p.files.length, t('file'))}">${icon('clip')}${p.files.length}</span></div>
    </div></button>`
}
function home() {
  const types = [...new Set(projects.map((p) => p.kind))].sort((a, b) =>
    kindName(a).localeCompare(kindName(b), locale()),
  )
  if (!types.includes(category)) category = ''
  const filters = `<div class="filters"><label class="search">${icon('search')}<input id="query" type="search" placeholder="${t('search')}" aria-label="${t('searchLabel')}" value="${esc(search)}"></label>
 <select aria-label="${t('filterStage')}" id="stage"><option value="">${t('allStages')}</option>${options(stages, stage)}</select>
 <div class="switch">${tool('grid', 'grid', t('grid'), '', list ? '' : 'selected')}${tool('list', 'list', t('list'), '', list ? 'selected' : '')}</div></div>`
  go(
    'home',
    `<div class="heading"><h1>${t('myProjects')} <small id="count"></small></h1>${projects.length ? filters : ''}</div>` +
      (projects.length
        ? `<div class="chips" role="group" aria-label="${t('kind')}">${['', ...types].map((c) => button('cat', '', kindName(c) || t('all'), c === category ? 'active' : '', c)).join('')}</div>
 <div id="results"></div>`
        : `<section class="panel empty welcome"><div class="art plan">${drawing('Mécanique', true)}${drawing('Mixte')}${drawing('Électronique', true)}</div>
 <h2>${t('first')}</h2><p>${t('welcome')}</p>${button('new', 'plus', t('create'), 'primary')}</section>`),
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
          kindName(p.kind),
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
    `<div class="empty"><h2>${t('noResults')}</h2>${button('reset', '', t('clear'), 'secondary')}</div>`
}
async function openProject(id, section = 'parts') {
  const history = await request(api + '/' + id + '/history')
  if (!history.length) throw Error(t('deleted'))
  versions = history
  current = history[0]
  tab = section
  projects = projects.map((p) => (p.id === id ? current : p))
  detail()
}
const saveLink = (p) =>
  `<a class="secondary" download href="${base(p)}/export?lang=${language}">${icon('download')}${t('export')}</a>`
function detail() {
  const p = current,
    past = p.rev !== versions[0].rev
  const controls = past
    ? button('latest', 'clock', t('latest'), 'secondary') +
      button('restore', 'clock', t('restore'), 'primary')
    : button('edit', 'edit', t('edit'), 'primary')
  go(
    'detail',
    `<div class="heading tight">${button('home', 'arrow', t('myProjects'), 'back')}<div class="row">${saveLink(p)}${controls}</div></div>
 ${past ? `<div class="banner">Version v${p.rev} · ${t('readOnly')}</div>` : ''}
 <section class="hero panel"><div class="plate">${art(p, true)}${cartouche(p)}</div><div class="overview">
 <h1>${esc(p.title)}</h1>${p.style ? `<span class="style">${esc(p.style)}</span>` : ''}
 ${p.purpose ? `<h3>${t('purpose')}</h3><p>${esc(p.purpose)}</p>` : ''}
 ${p.description ? `<h3>Description</h3><p>${esc(p.description)}</p>` : ''}
 <small>${esc(p.tag)}${p.tag ? ' · ' : ''}${when(p.saved)}</small>
 </div></section>
 <div class="tabs">${[
   ['parts', t('parts'), p.parts.length],
   ['files', t('files'), p.files.length],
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
        ? `<a href="${esc(r.url)}" rel="noopener noreferrer" target="_blank" title="${t('link')}">${esc(r.name)} ${icon('external')}</a>`
        : esc(r.name)
      const amount = r.price === null ? '—' : euro(r.price * left)
      return `<tr class="part">
      <th scope="row">${name}</th>
      <td class="quantity">${r.have} / ${r.need}<span> ${t('inStock')}</span></td>
      <td class="missing ${left ? 'warn' : 'ok'}">${left ? `${left}<span> ${t('toBuy')}</span>` : t('complete')}</td>
      <td class="unit">${money(r)}<span> ${t('perUnit')}</span></td>
      <td class="amount">${shopping ? button('received', 'check', t('received'), 'secondary', project.id + ':' + i) : `<span>${t('remaining')} </span>${amount}`}</td>
    </tr>`
    })
    .join('')
  return `<div class="panel nomenclature"><table aria-label="${t('partsFor')} ${esc(project.title)}">
    <thead><tr><th scope="col">${t('partName')}</th><th scope="col">${t('haveNeed')}</th>
    <th scope="col">${t('buy')}</th><th scope="col">${t('unitPrice')}</th><th scope="col">${shopping ? t('delivery') : t('remaining')}</th></tr></thead>
    <tbody>${rows}</tbody></table></div>`
}
const empty = (text, action = '') => `<div class="empty panel"><p>${text}</p>${action}</div>`
const notes = (parts) => (parts.some((p) => p.price == null) ? `<small>${t('partial')}</small>` : '')
function section() {
  const p = current,
    editable = p === versions[0]
  let html = ''
  if (tab === 'parts') {
    const parts = p.parts
    html = parts.length
      ? `<div class="row spread metrics">${stock(p)}<span>${t('total')} <b>${budget(parts, (r) => r.need)}</b></span><span>${t('budget')} <b>${budget(parts, need)}</b></span></div>
   ${partsTable(p)}${notes(parts)}`
      : empty(
          t('noPartsVersion'),
          editable ? button('addparts', 'plus', t('addParts'), 'secondary') : '',
        )
  } else if (tab === 'files') {
    html = p.files.length
      ? `<div class="documents">${p.files
          .map(
            (f, i) => `<article class="panel document">
   ${f.preview ? `<button data-a="view" data-val="${i}" class="thumb"><img src="${path(p, i)}" alt="${t('enlarge')}"></button>` : icon(f.kind === 'model' ? 'box' : 'file')}
   <div><b>${esc(f.name)}</b><small>${f.kind === 'model' ? t('model') : f.kind === 'photo' ? 'Photo' : 'Document'} · ${size(f.size)}</small></div>
   <a aria-label="${t('download')} ${esc(f.name)}" class="tool" download href="${path(p, i, 'original')}">${icon('download')}</a></article>`,
          )
          .join('')}</div>`
      : empty(t('noFiles'), editable ? button('addfiles', 'upload', t('attach'), 'secondary') : '')
  } else {
    html = `<div class="panel">${versions
      .map(
        (
          v,
          i,
        ) => `<div class="history" ${v === p ? 'aria-current="true"' : ''}><div class="v">v${v.rev}</div><div class="grow">
   <b>${esc(v.tag || versionMemo(v) || (v.rev === 1 ? t('created') : t('updated')))}</b>
   ${v.tag && v.memo ? `<p>${esc(versionMemo(v))}</p>` : ''}
   <small>${when(v.saved)} · ${plural(v.parts.length, t('reference'))} · ${plural(v.files.length, t('file'))}</small>
   <div class="diff">${changes(v, versions[i + 1])}</div></div>
   ${v === p ? `<span class="viewing">${t('viewing')}</span>` : button('revision', '', t('view'), 'secondary', i)}</div>`,
      )
      .join('')}</div>`
  }
  for (const control of main.querySelectorAll('.tabs button')) {
    control.setAttribute('aria-pressed', control.dataset.val === tab)
  }
  $('#section').innerHTML = html
}
function versionMemo(v) {
  if (v.restored) return t('restoreMemo', v.restored)
  if (Number.isInteger(v.received)) return t('receivedMemo', v.parts[v.received].name)
  return v.memo
}
function changes(a, b) {
  if (!b) return ''
  const labels = {
    title: t('name'),
    kind: 'Type',
    style: 'Style',
    stage: t('stage'),
    description: 'Description',
    purpose: t('purpose'),
    parts: t('parts'),
    files: t('files'),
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
    `<div class="heading"><h1>${t('shoppingList')}</h1></div>` +
      (groups.length
        ? `<div class="metrics row spread"><span>${plural(total(all, need), t('part'))} · ${plural(all.length, t('reference'))} · ${plural(groups.length, t('project'))}</span><span>${t('budget')} <b>${budget(all, need)}</b></span></div>
 ${groups.map((p) => `<div class="shop"><div class="row spread">${button('open', 'box', p.title, 'back', p.id)}<b>${budget(p.parts, need)}</b></div>${partsTable(p, true)}</div>`).join('')}${notes(all)}<small>${t('shopNote')}</small>`
        : empty(t('nothingToBuy'), button('home', 'arrow', t('myProjects'), 'secondary'))),
  )
}
function lightbox(i) {
  const f = current.files[i]
  modal.innerHTML = `<div class="row spread"><b>${esc(f.name)}</b>${tool('close', 'close', t('close'))}</div><img class="big" src="${path(current, i)}" alt="${t('preview')}">
 <a class="secondary" download href="${path(current, i, 'original')}">${icon('download')}${t('original')}</a>`
  modal.showModal()
}

function edit(p, anchor) {
  draft = {
    id: p?.id,
    base: p?.rev || 0,
    files: p ? p.files.map((f, i) => ({ ...f, source: f.preview ? path(p, i) : '' })) : [],
  }
  dirty = false
  renderEditor(p)
  if (anchor) $(anchor).scrollIntoView()
  if (anchor === '#partbox') addRow()
}

// A language change keeps the original form controls and pending uploads.
function renderEditor(p, previous = null) {
  const rows = previous
    ? rowForm().repeat(previous.querySelectorAll('.partedit').length)
    : p?.parts.map(rowForm).join('') || ''
  const custom = p && !kinds.includes(p.kind)
  go(
    'edit',
    `<form id="editor">
 <div class="heading"><h1>${p ? t('editProject') : t('newProject')}</h1>
 ${p ? `<span class="version">v${p.rev} → v${p.rev + 1}</span>` : ''}</div>
 <section class="panel formbox"><h2>${t('details')}</h2><div class="fields">
 <label class="wide">${t('projectName')} *<input name="title" required maxlength="120" value="${esc(p?.title)}" placeholder="${t('example')}"></label>
 <label>${t('kind')}<select id="kind" name="kind">${options(kinds, custom ? 'Autre' : p?.kind || 'Mixte')}</select></label>
 <label>${t('stage')}<select name="stage">${options(stages, p?.stage)}</select></label>
 <label class="wide" id="customrow" ${custom || p?.kind === 'Autre' ? '' : 'hidden'}>${t('custom')}<input name="custom" maxlength="60" placeholder="${t('robotics')}" value="${custom ? esc(p.kind) : ''}"></label>
 <label class="wide">Style<input name="style" maxlength="180" value="${esc(p?.style)}" placeholder="${t('styleHint')}"></label>
 <label class="wide">${t('purposeLabel')}<textarea rows="2" name="purpose" maxlength="1000" placeholder="${t('purposeHint')}">${esc(p?.purpose)}</textarea></label>
 <label class="wide">Description<textarea rows="4" name="description" maxlength="10000" placeholder="${t('descriptionHint')}">${esc(p?.description)}</textarea></label></div></section>
 <section class="panel formbox" id="partbox"><div class="row spread"><h2>${t('parts')}</h2>${button('part', 'plus', t('addPart'), 'secondary')}</div>
 <p>${t('partsHint')}</p>
 <div id="rows">${rows}</div><div class="row spread" id="subtotal"></div></section>
 <section class="panel formbox" id="filebox"><h2>${t('attachments')}</h2>
 <p>${t('uploadsHint')}</p>
 <label class="drop" id="drop">${icon('upload')}<b>${t('drop')}</b><small>${t('limits')}</small><input type="file" id="uploads" multiple></label>
 <div id="attachments"></div></section>
 <section class="panel formbox"><h2>Version ${draft.base + 1}</h2>
 <div class="fields"><label>${t('tag')}<input name="tag" maxlength="80" placeholder="${t('tagHint')}"></label>
 <label>${t('memo')}<textarea name="memo" rows="2" maxlength="1000" placeholder="${t('memoHint')}"></textarea></label></div></section>
 <div id="actions"><div>${p ? button('delete', 'trash', t('delete'), 'danger') : ''}</div><div class="row">${button('cancel', '', t('cancel'), 'secondary')}<button type="submit" class="primary">${icon('check')}${p ? t('save') : t('createProject')}</button></div></div></form>`,
  )
  if (previous) {
    const controls = 'input, textarea, select'
    const old = previous.querySelectorAll(controls)
    $('#editor')
      .querySelectorAll(controls)
      .forEach((input, i) => {
        const field = old[i]
        if (input.tagName === 'SELECT') {
          input.value = field.value
        } else {
          field.setCustomValidity('')
          if (input.hasAttribute('placeholder')) field.placeholder = input.placeholder
          input.replaceWith(field)
        }
      })
    $('#customrow').hidden = $('#kind').value !== 'Autre'
  }
  showFiles()
  summary()
}
function rowForm(r = { need: 1, have: 0, price: null }) {
  return `<div class="partedit"><label class="partname">${t('partLabel')} *<input required maxlength="160" data-k="name" placeholder="${t('screw')}" value="${esc(r.name)}"></label>
 <label>${t('required')}<input type="number" min="1" max="99999" required data-k="need" value="${r.need}"></label>
 <label>${t('stock')}<input type="number" min="0" max="99999" required data-k="have" value="${r.have}"></label>
 <label>${t('price')}<input type="number" min="0" max="999999.99" step="0.01" data-k="price" placeholder="—" value="${r.price === null ? '' : r.price / 100}"></label>
 ${tool('delpart', 'trash', t('removePart'))}
 <label class="url">${t('purchase')}<input type="url" maxlength="2048" placeholder="https://…" data-k="url" value="${esc(r.url)}"></label>
 <div class="row"><small class="balance"></small>${button('have', '', t('allStock'), 'link')}</div></div>`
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
    row.querySelector('.balance').textContent = need(r) ? need(r) + ' ' + t('toBuy') : t('complete')
    return r
  })
}
function summary() {
  const rows = parts()
  $('#subtotal').innerHTML = rows.length
    ? `<span>${t('budget')} <b>${budget(rows, need)}</b></span>${notes(rows)}`
    : ''
}
async function addFiles(incoming) {
  for (const file of incoming) {
    if (!file.size || file.size > 64 * 1048576) {
      toast(file.name + ' · ' + t('invalidFile'), true)
      continue
    }
    const previous = draft.files.findIndex((f) => f.name.toLowerCase() === file.name.toLowerCase())
    if (
      previous >= 0 &&
      !(await confirmAction(t('replaceQuestion'), t('replaceNote', file.name), t('replace')))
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
 <div class="grow"><b>${esc(f.name)}</b><small>${size(f.size)}${f === top ? ' · ' + t('cover') : ''}</small></div>
 ${f.kind === 'photo' && f !== top ? tool('cover', 'star', t('setCover'), i) : ''}
 ${tool('remove', 'close', t('removeFile'), i)}</div>`,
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
  if (total(data.files, (f) => f.file?.size || 0) >= 128 * 1048576) throw Error(t('split'))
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
    action.textContent = t('saving')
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
    toast(t('saved', p.rev))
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
function switchLanguage(code) {
  if (code === language || !['fr', 'en'].includes(code)) return
  const top = window.scrollY
  language = code
  document.documentElement.lang = code
  try {
    localStorage.setItem('makerbase.language', code)
  } catch {}
  if (page === 'edit') renderEditor(draft.id ? current : null, $('#editor'))
  else if (page === 'detail') detail()
  else if (page === 'buy') buying()
  else home()
  window.scrollTo(0, top)
  $(`.languages [data-val="${code}"]`).focus({ preventScroll: true })
}
async function act(a, v, b) {
  if (a === 'language') return switchLanguage(v)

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
    if (dirty && !(await confirmAction(t('leaveQuestion'), t('lose'), t('leave')))) return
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
      warn(t('restoreQuestion', current.rev), t('restoreNote'), 'confirmrestore', t('restore'))
      break
    case 'confirmrestore': {
      const p = await json(api + '/' + current.id + '/restore/' + current.rev, { base: versions[0].rev })
      modal.close()
      updated(p)
      versions.unshift(p)
      current = p
      tab = 'versions'
      detail()
      toast(t('restored', p.rev))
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
      const have = row.querySelector('[data-k=have]')
      have.value = row.querySelector('[data-k=need]').value
      have.setCustomValidity('')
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
        t('confirmDelivery'),
        esc(p.title) + ' · ' + need(r) + ' × ' + esc(r.name) + '. ' + t('deliveryNote'),
        'confirmreceived',
        t('confirm'),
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
          received: Number(index),
          memo: '',
          parts: rows,
        }),
      })
      updated(next)
      modal.close()
      buying()
      toast(t('stockUpdated'))
      break
    }
    case 'delete':
      openDialog(
        `<h2>${t('deleteQuestion')}</h2><p>${t('deleteNote')}</p><label>${esc(t('enter', current.title))}<input id="confirmname"></label><div class="row end">${button('close', '', t('cancel'), 'secondary')}${button('confirmdelete', 'trash', t('delete'), 'danger')}</div>`,
      )
      break
    case 'confirmdelete':
      if ($('#confirmname').value !== current.title) {
        $('#confirmname').setCustomValidity(t('exactName'))
        $('#confirmname').reportValidity()
        return
      }
      await json(api + '/' + current.id, { base: draft.base, title: current.title }, 'DELETE')
      modal.close()
      discard()
      projects = projects.filter((p) => p.id !== current.id)
      home()
      toast(t('projectDeleted'))
      break
  }
}
async function perform(fn) {
  if (busy) return
  busy = true
  try {
    await fn()
  } catch (err) {
    const text = err instanceof TypeError ? t('network') : err.message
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
document.addEventListener(
  'invalid',
  (e) => {
    const field = e.target
    if (!field.closest('#editor')) return
    const code = field.validity.valueMissing
      ? 'fillRequired'
      : field.type === 'number'
        ? 'invalidNumber'
        : field.type === 'url'
          ? 'invalidLink'
          : 'invalidInput'
    field.setCustomValidity(t(code))
  },
  true,
)
document.addEventListener('input', (e) => {
  if (e.target.closest('#editor')) e.target.setCustomValidity('')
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
