// Playwright + Chromium. Aucune connexion au Pi.
const { chromium } = require('playwright')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const path = require('node:path')
const assert = require('node:assert/strict')
const dir = process.argv[2]
async function main() {
  const proc = spawn('python3', ['-B', path.join(__dirname, 'preview.py'), '--empty'], {
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  let browser
  try {
    const url = await Promise.race([
      once(proc.stdout, 'data').then(([s]) => s.toString().trim()),
      once(proc, 'exit').then(() => {
        throw Error('Échec serveur')
      }),
    ])
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
    const page = await browser.newPage({ viewport: { width: 1250, height: 800 }, colorScheme: 'light' })
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('request', (r) => {
      if (r.url().startsWith('http') && new URL(r.url()).origin !== new URL(url).origin)
        errors.push('Requête externe')
    })
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()])
    })
    page.on('dialog', (d) => d.accept())
    const el = (q) => page.locator(q),
      click = (a) => el(`[data-a="${a}"]`).first().click()
    const fill = (name, val) => el(`[name="${name}"]`).fill(val)
    const shot = async (label) => {
      await page.mouse.move(0, 0)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(120)
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        'débordement ' + label,
      )
      // La trame s’arrête au filet, y compris sur les plans sans cartouche.
      const bounded = await el('.plan').evaluateAll((plans) =>
        plans.every((plan) => {
          const paper = getComputedStyle(plan)
          const frame = getComputedStyle(plan, '::after')
          const clipped = paper.backgroundClip
            .split(',')
            .every((layer) => layer.trim() === 'content-box')
          return frame.display === 'none' || (clipped && paper.padding === frame.inset)
        }),
      )
      assert.ok(bounded, 'quadrillage hors cadre dans ' + label)
      if (dir) await page.screenshot({ path: path.join(dir, label + '.png'), fullPage: true })
    }
    await page.goto(url)
    await el('.welcome').waitFor()
    const paper = () =>
      page.evaluate(() => {
        const body = getComputedStyle(document.body)
        const plan = getComputedStyle(document.querySelector('.plan'))
        return [body.backgroundImage, plan.backgroundImage, body.backgroundColor, plan.backgroundColor]
      })
    await shot('vide')
    const light = await paper()
    assert.ok(light.slice(0, 2).every((layer) => layer !== 'none'))
    await click('theme')
    const dark = await paper()
    assert.ok(dark.every((v, i) => v !== light[i] && v !== 'none'))
    await shot('vide-sombre')
    await page.setViewportSize({ width: 390, height: 844 })
    await shot('vide-mobile')
    await page.setViewportSize({ width: 1250, height: 800 })
    await click('theme')
    async function create(title, kind, stage, purpose, name, need, have, price, model) {
      await click('new')
      await fill('title', title)
      await el('#kind').selectOption({ label: kind })
      await el('[name=stage]').selectOption({ label: stage })
      await fill('purpose', purpose)
      await click('part')
      await el('[data-k=name]').fill(name)
      await el('[data-k=need]').fill(need)
      await el('[data-k=have]').fill(have)
      await el('[data-k=price]').fill(price)
      await el('[data-k=url]').fill('https://example.org/produit?id=2&ref=vis')
      if (model) {
        await fill('style', 'Compact · Noir mat')
        await fill(
          'description',
          'Prévoir une fixation pour un ventilateur de 40 mm et un accès libre aux ports du Pi.',
        )
        await el('#uploads').setInputFiles({
          name: 'Boîtier.FCStd',
          mimeType: 'application/octet-stream',
          buffer: Buffer.from('modele1'),
        })
        await fill('tag', 'Maquette')
      }
      await el('button[type=submit]').click()
      await el('.hero').waitFor()
      if (model) {
        await el('#toast').waitFor({ state: 'hidden' })
        await shot('fiche')
      }
      await click('home')
      await el('.card').first().waitFor()
    }
    await create(
      'Station météo',
      'Électronique',
      'Prototype',
      'Mesurer la température et l’humidité de la serre avec un ESP32.',
      'Sonde BME280',
      '4',
      '3',
      '8.75',
    )
    await create(
      'Réducteur planétaire',
      'Mécanique',
      'Conception',
      'Ajuster la vitesse de rotation du plateau de prise de vue.',
      'Roulement 608',
      '8',
      '2',
      '1.85',
    )
    await create(
      'Boîtier Raspberry Pi 5',
      'Mixte',
      'Assemblage',
      'Accueillir le SSD NVMe et améliorer la circulation de l’air.',
      'Vis M2,5',
      '12',
      '8',
      '0.20',
      true,
    )
    await page.reload()
    await el('.card').last().waitFor()
    const dimensions = async (label) => {
      const result = await page.evaluate(() => {
        const all = (q) => [...document.querySelectorAll(q)]
        const cut = all(
          '.cartouche,.phase,.revision,.filecount,.part,.part td,.part th,.stock,.chips button,.tabs button',
        )
          .filter((node) => node.scrollWidth > node.clientWidth + 1)
          .map((node) => node.className)
        const rows = new Set(all('.chips button').map((node) => node.offsetTop)).size
        return { cut, rows }
      })
      assert.deepEqual(result.cut, [], 'Éléments tronqués dans ' + label)
      assert.ok(result.rows <= 1, 'Répartition des filtres dans ' + label)
    }
    const card = el('.card').first()
    assert.equal(await card.locator('.phase').innerText(), 'Assemblage')
    assert.equal(await card.locator('.revision').innerText(), 'v1')
    assert.match(await card.locator('.stock').innerText(), /8 sur 12 en stock/)
    assert.match(await card.locator('.stock').innerText(), /4 à acheter/)
    assert.equal(await el('.card .diagram .detail').count(), 3)
    assert.deepEqual(await paper(), light)
    await shot('atelier')
    await dimensions('desktop')
    await click('list')
    await shot('liste-bureau')
    await click('grid')
    await click('theme')
    assert.deepEqual(await paper(), dark)
    await shot('sombre')
    await click('buy')
    await el('table').first().waitFor()
    await shot('achats-sombre')
    await dimensions('achats-sombre')
    assert.equal(await el('tbody .missing').first().innerText(), '4')
    assert.equal(await el('thead th').last().innerText(), 'Réception')
    await click('home')
    await click('open')
    await el('.hero').waitFor()
    await shot('fiche-sombre')
    assert.equal(await el('.hero .revision').innerText(), 'v1')
    assert.equal(await el('.hero .phase').innerText(), 'Assemblage')
    assert.equal(await el('thead th').last().innerText(), 'À prévoir')
    await click('home')
    await el('.card').first().waitFor()
    for (const width of [1081, 960, 801, 681, 320]) {
      await page.setViewportSize({ width, height: 800 })
      await dimensions('cartes-' + width)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await shot('mobile')
    await dimensions('mobile')
    assert.equal(await el('[aria-pressed=true][data-a=grid]').count(), 1)
    await click('list')
    await shot('liste')
    await dimensions('liste')
    await click('grid')
    await click('theme')
    await el('#query').fill('vis')
    assert.equal(await el('.card').count(), 1)
    await click('open')
    await el('.hero').waitFor()
    await shot('mobile-fiche')
    assert.match(await el('tbody .missing').first().innerText(), /4 à acheter/)
    await dimensions('mobile-fiche')
    await click('edit')
    await fill('title', 'Boîtier version B')
    await el('#uploads').setInputFiles([
      { name: 'Boîtier.FCStd', mimeType: 'application/octet-stream', buffer: Buffer.from('modele2') },
      {
        name: 'photo.png',
        mimeType: 'image/png',
        buffer: require('node:fs').readFileSync(path.join(__dirname, '../makerbase/icon.png')),
      },
    ])
    await el('#yes').click()
    await el('.attachment').nth(1).waitFor()
    await fill('memo', 'Deuxième version')
    await shot('mobile-edition')
    await el('button[type=submit]').click()
    await el('.hero .cover').waitFor()
    assert.equal(await el('.hero .plan, .hero .diagram').count(), 0)
    assert.equal(
      await el('.hero .art').evaluate((node) => getComputedStyle(node).backgroundImage),
      'none',
    )
    await el('[data-val=files]').click()
    assert.equal(await el('.document').count(), 2)
    await el('.thumb').click()
    await el('dialog img').waitFor()
    await click('close')
    await click('buy')
    await el('.shop').first().waitFor()
    await shot('achats')
    await dimensions('achats')
    await click('received')
    await click('confirmreceived')
    await el('.shop').nth(2).waitFor({ state: 'detached' })
    await click('home')
    await click('open')
    await el('[data-val=versions]').click()
    await shot('historique')
    assert.equal(await el('.history[aria-current=true] .v').innerText(), 'v3')
    assert.equal(await el('.history').count(), 3)
    await el('[data-a=revision]').last().click()
    await click('restore')
    await click('confirmrestore')
    await el('.history').nth(3).waitFor()
    assert.equal(await el('.hero h1').innerText(), 'Boîtier Raspberry Pi 5')
    await page.reload()
    await click('open')
    await el('[data-val=files]').click()
    assert.equal(await el('.document').count(), 1)
    const [download] = await Promise.all([page.waitForEvent('download'), el('.document a').click()])
    assert.equal(require('node:fs').readFileSync(await download.path(), 'utf8'), 'modele1')
    await page.setViewportSize({ width: 320, height: 680 })
    await shot('petit')
    await click('edit')
    await click('delete')
    await el('#confirmname').fill('Boîtier Raspberry Pi 5')
    await click('confirmdelete')
    await el('.card').first().waitFor()
    assert.equal(await el('.card').count(), 2)
    assert.deepEqual(errors, [])
    console.log('Parcours complet et mises en page validés de 320 à 1250 px.')
  } finally {
    proc.kill()
    await browser?.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
