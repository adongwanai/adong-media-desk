// 按标题把数据挂到工作台内容上：titleMatcher 只在标题完全一样且只对上一条时给 id。纯函数，用合成的内容列表。
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { titleMatcher } from '../src/title-match.js'

test('titleMatcher：灵感标题或成稿标题完全一样、只对上一条时返回那条的 id', () => {
  const owner = titleMatcher([
    { id: 'i1', title: '我把 Agent 接进了日报' },
    { id: 'i2', title: '灵感原题', production: { title: '成稿改过的标题' } },
  ])
  assert.equal(owner('我把 Agent 接进了日报'), 'i1')
  assert.equal(owner('灵感原题'), 'i2')
  assert.equal(owner('成稿改过的标题'), 'i2')
})

test('titleMatcher：对不上、大小写或标点不同都不挂，返回 null', () => {
  const owner = titleMatcher([{ id: 'i1', title: 'Claude Code 一周体验' }])
  assert.equal(owner('claude code 一周体验'), null)
  assert.equal(owner('Claude Code 一周体验！'), null)
  assert.equal(owner('完全不相干'), null)
})

test('titleMatcher：同名的不止一条就不挂，灵感标题和别人的成稿标题撞了也算同名', () => {
  const owner = titleMatcher([
    { id: 'i1', title: '重名' },
    { id: 'i2', title: '重名' },
    { id: 'i3', title: '原题 A' },
    { id: 'i4', title: '原题 B', production: { title: '原题 A' } },
  ])
  assert.equal(owner('重名'), null)
  assert.equal(owner('原题 A'), null)
  assert.equal(owner('原题 B'), 'i4')
})

test('titleMatcher：同一条的灵感标题和成稿标题一样时只算一次，不会把自己当成重名', () => {
  const owner = titleMatcher([{ id: 'i1', title: '同一个标题', production: { title: '同一个标题' } }])
  assert.equal(owner('同一个标题'), 'i1')
})

test('titleMatcher：内容里的标题先去掉首尾空白再登记；空标题和只有空白的标题不登记', () => {
  const owner = titleMatcher([
    { id: 'i1', title: '  前后有空格  ' },
    { id: 'i2', title: '', production: { title: '   ' } },
    { id: 'i3' },
  ])
  assert.equal(owner('前后有空格'), 'i1')
  assert.equal(owner(''), null)
  assert.equal(owner('   '), null)
})

test('titleMatcher：查的标题不做去空白，带首尾空格查不到', () => {
  // 现有行为：只有登记一侧 trim，调用方（client/import-table.js）自己先 trim 了要查的标题
  const owner = titleMatcher([{ id: 'i1', title: '前后有空格' }])
  assert.equal(owner(' 前后有空格 '), null)
})

test('titleMatcher：没有内容（undefined、null、空数组）时谁都不挂；查 undefined、null 也是 null', () => {
  for (const items of [undefined, null, []]) {
    const owner = titleMatcher(items)
    assert.equal(owner('任何标题'), null)
    assert.equal(owner(undefined), null)
    assert.equal(owner(null), null)
  }
})

test('titleMatcher：数字标题按字符串登记，查的时候要用字符串', () => {
  const owner = titleMatcher([{ id: 'i1', title: 2026 }])
  assert.equal(owner('2026'), 'i1')
  assert.equal(owner(2026), null)
})
