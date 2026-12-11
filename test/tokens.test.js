// 粗分词 tokens：中文按相邻两字、英文按整词切。纯函数，用手写的合成句子。
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tokens } from '../src/tokens.js'

const list = text => [...tokens(text)]

test('tokens：中文按相邻两字切，英文整词转小写，返回 Set、重复的只留一个', () => {
  const out = tokens('Agent 评测框架 agent AGENT')
  assert.ok(out instanceof Set)
  assert.deepEqual([...out], ['agent', '评测', '测框', '框架'])
  assert.deepEqual(list('大模型大模型'), ['大模', '模型', '型大'])
})

test('tokens：空串、undefined、null、只有空白和标点时是空集；数字等非字符串先转成字符串', () => {
  for (const empty of ['', undefined, null, '   ', '，。！？', '---']) assert.equal(tokens(empty).size, 0, String(empty))
  assert.deepEqual(list(2026), ['2026'])
  assert.deepEqual(list(['Claude', 'Code']), ['claude', 'code'])
})

test('tokens：单个汉字、单个字母或数字切不出词', () => {
  assert.equal(tokens('猫').size, 0)
  assert.deepEqual(list('a b 1 x1'), ['x1'])
  assert.deepEqual(list('我 爱 猫 狗'), [])
})

test('tokens：英文词里可以带 + # . -，下划线和空格把词断开', () => {
  assert.deepEqual(list('c++ 和 c#'), ['c++', 'c#'])
  assert.deepEqual(list('Node.js v1.2 e-mail'), ['node.js', 'v1.2', 'e-mail'])
  assert.deepEqual(list('foo_bar baz'), ['foo', 'bar', 'baz'])
})

test('tokens：中英文混写时各切各的，中文标点把汉字串断开', () => {
  assert.deepEqual(list('GPT4评测'), ['gpt4', '评测'])
  assert.deepEqual(list('我用Claude Code跑了两周'), ['claude', 'code', '我用', '跑了', '了两', '两周'])
  assert.deepEqual(list('中文，标点'), ['中文', '标点'])
})

test('tokens：停用的两字组合（我们、这个、因为……）不收，只滤掉这一对，前后的字照常组词', () => {
  assert.equal(tokens('我们').size, 0)
  assert.deepEqual(list('因为所以'), ['为所'])
  assert.deepEqual(list('我们的工具'), ['们的', '的工', '工具'])
  assert.equal(tokens('这个那个一个什么怎么可以').has('这个'), false)
})

test('tokens：只认基本区汉字（U+4E00–U+9FFF），扩展区汉字和全角字母不切', () => {
  assert.equal(tokens('𠀀𠀁').size, 0)
  assert.deepEqual(list('ＡＩ 全角'), ['全角'])
})

test('tokens：超长文本照样能切，重复出现的词只留一份', () => {
  const long = '自媒体工作台'.repeat(2000) + ' agent'.repeat(2000)
  const out = tokens(long)
  // 「自媒体工作台」循环出现，两两相邻只有 6 种组合（含首尾相接的「台自」），英文只有一个词
  assert.deepEqual([...out].sort(), ['agent', '作台', '体工', '台自', '媒体', '工作', '自媒'].sort())
})
