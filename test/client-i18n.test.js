import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { EN } from '../client/en/index.js'

const CJK = /[㐀-鿿]/

test('client 里写死的 t() 中文都在英文词典里，改了中文原文要同步改词典的 key', async () => {
  const dir = new URL('../client/', import.meta.url)
  const files = (await readdir(dir, { recursive: true }))
    .filter(file => /\.jsx?$/.test(file) && !file.startsWith('en/'))
  const missing = []
  for (const file of files) {
    const text = await readFile(new URL(file, dir), 'utf8')
    // 只看第一个参数是整段字符串字面量的调用；拼接出来的、带 ${} 的模板字符串查不了
    for (const [, quote, raw] of text.matchAll(/(?<![\w$.])t\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1\s*[,)]/g)) {
      if (quote === '`' && raw.includes('${')) continue
      const key = raw.replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n')
      if (CJK.test(key) && !Object.hasOwn(EN, key)) missing.push(`${file}: ${key}`)
    }
  }
  assert.deepEqual(missing, [])
})
