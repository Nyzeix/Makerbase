// Check message coverage without a browser or external dependencies.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const read = (file) => fs.readFileSync(path.join(__dirname, '../makerbase/web', file), 'utf8')
const messages = vm.runInNewContext(read('i18n.js') + '\nmessages', {
  document: { documentElement: { lang: 'fr', dataset: { terms: '{}' } } },
})
const used = [...read('app.js').matchAll(/\bt\('(\w+)'/g)].map((m) => m[1])
for (const key of used) assert.ok(messages[key], key)
for (const [key, pair] of Object.entries(messages)) {
  assert.equal(pair.length, 2, key)
  assert.ok(
    pair.every((s) => typeof s === 'string' && s.trim().length),
    key,
  )
  assert.equal(String(pair[0].match(/\{\d+\}/g)), String(pair[1].match(/\{\d+\}/g)), key)
  assert.ok(used.includes(key) || read('app.js').includes("'" + key + "'"), key)
}
console.log(Object.keys(messages).length + ' bilingual messages checked.')
