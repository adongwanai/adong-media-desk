// 自动读取的结果怎么算读到、怎么记、怎么合并、怎么写成操作。read-merge.js 全是纯函数，这里只用合成的平台结果，不读网络、不碰工作区。
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergeSource, resultOps, resultRow, SOURCE_RANK, succeeded } from '../src/read-merge.js'

// 用本机时区的中午，算出来的「当天」不随机器时区变
const FETCHED = new Date(2026, 10, 13, 12, 0).toISOString()
const DAY = '2026-11-13'
const BV = 'BV1GJ411x7h7'

const base = (extra = {}) => ({ platform: 'B站', name: null, followers: null, stats: {}, latest: null, top: null, ...extra })

test('succeeded：读到主数字（0 也算）或作品的数就算读到；公开来源只有账号级数字不算', () => {
  assert.equal(succeeded(base({ followers: 10 })), true)
  assert.equal(succeeded(base({ followers: 0 })), true)
  assert.equal(succeeded(base({ posts: [{ title: 't', views: 1 }] })), true)
  assert.equal(succeeded(base()), false)
  assert.equal(succeeded(base({ posts: [] })), false)
  assert.equal(succeeded(base({ stats: { likes: 5 }, latest: { title: 'v' } })), false)
})

test('succeeded：创作后台来源读到账号级数字或最新一条也算读到', () => {
  assert.equal(succeeded(base({ source: 'backstage', stats: { likes: 5 } })), true)
  assert.equal(succeeded(base({ source: 'backstage', latest: { title: 'v' } })), true)
  assert.equal(succeeded(base({ source: 'backstage' })), false)
  assert.equal(succeeded(base({ source: 'backstage', stats: undefined })), false)
})

test('resultRow：读到的记数、读到了哪些项、来源；公开来源不写 source，没有的字段不出现', () => {
  assert.deepEqual(resultRow(base({ followers: 10, stats: { likes: 5, works: 3 }, latest: { title: 'v' } })), {
    platform: 'B站', ok: true, followers: 10, got: ['likes', 'works', 'latest'],
  })
  assert.deepEqual(resultRow(base({ source: 'backstage', followers: 21844, followersApprox: true, posts: [{}, {}, {}] })), {
    platform: 'B站', ok: true, followers: 21844, followersApprox: true, source: 'backstage', posts: 3,
  })
})

test('resultRow：没读到的记原因、要不要重新登录、待确认的数；原因都截到 300 字', () => {
  const long = '跳'.repeat(500)
  const row = resultRow(base({
    platform: '小红书', error: long, backstageError: long, postsError: long, needLogin: true,
    pending: { followers: 9000, previous: 100, reason: long, extra: '不记' },
  }))
  assert.equal(row.ok, false)
  assert.equal('followers' in row, false)
  assert.equal(row.needLogin, true)
  for (const key of ['error', 'backstageError', 'postsError']) assert.equal(row[key].length, 300, key)
  assert.deepEqual(Object.keys(row.pending), ['followers', 'previous', 'reason'])
  assert.equal(row.pending.reason.length, 300)
  // 非字符串的原因先转成字符串
  assert.equal(resultRow(base({ error: new Error('超时') })).error, 'Error: 超时')
})

test('resultOps：主数字写成 log_followers，日期用读取时间的本机日期；来源优先用 followersSource，约数带 approx', () => {
  const ops = resultOps([
    base({ followers: 10 }),
    base({ platform: '抖音', followers: 20000, followersApprox: true, followersSource: 'backstage', source: 'public' }),
  ], FETCHED)
  assert.deepEqual(ops, [
    { op: 'log_followers', platform: 'B站', followers: 10, date: DAY, fetchedAt: FETCHED, source: 'public' },
    { op: 'log_followers', platform: '抖音', followers: 20000, date: DAY, fetchedAt: FETCHED, source: 'backstage', approx: true },
  ])
})

test('resultOps：账号级数字、最新一条、最多的一条任一有就写 log_account_stats，统计周期和约数项照带', () => {
  const ops = resultOps([
    base({ source: 'backstage', stats: { likes: 5 }, period: '近 7 天', approx: ['likes'] }),
    base({ platform: 'YouTube', top: { title: '最多', url: 'https://example.com/top' } }),
    base({ platform: '小红书', stats: {}, approx: [] }),
  ], FETCHED)
  assert.deepEqual(ops, [
    { op: 'log_account_stats', platform: 'B站', date: DAY, fetchedAt: FETCHED, source: 'backstage', stats: { likes: 5 }, latest: undefined, top: undefined, period: '近 7 天', approx: ['likes'] },
    { op: 'log_account_stats', platform: 'YouTube', date: DAY, fetchedAt: FETCHED, source: 'public', stats: {}, latest: undefined, top: { title: '最多', url: 'https://example.com/top' } },
  ])
})

test('resultOps：作品至少有一个整数计数才写 add_metric；标题对上唯一一条内容就挂上，日期用发布时间', () => {
  const items = [{ id: 'i1', title: '我把 Agent 接进了日报' }, { id: 'i2', title: '重名' }, { id: 'i3', title: '重名' }]
  const ops = resultOps([base({
    source: 'backstage',
    posts: [
      { title: '我把 Agent 接进了日报', url: `https://www.bilibili.com/video/${BV}`, at: '2026-11-10T08:00:00.000Z', views: 120, likes: 3 },
      { title: '重名', views: 7 },
      { title: '只有小数', views: 1.5 },
      { title: '只有文字', views: '1万' },
      { title: '没有计数' },
    ],
  })], FETCHED, items)
  assert.deepEqual(ops, [
    { op: 'add_metric', replace: true, platform: 'B站', itemId: 'i1', workId: BV, title: '我把 Agent 接进了日报', date: '2026-11-10T08:00:00.000Z', fetchedAt: FETCHED, views: 120, likes: 3 },
    { op: 'add_metric', replace: true, platform: 'B站', itemId: null, title: '重名', date: FETCHED, fetchedAt: FETCHED, views: 7 },
  ])
})

test('resultOps：列表页给的作品 ID 优先于链接里取的；作品的 id 字段不写进操作', () => {
  const [op] = resultOps([base({ posts: [{ id: 'row-1', title: 't', url: `https://www.bilibili.com/video/${BV}`, workId: 'BVfromlist', comments: 0 }] })], FETCHED)
  assert.equal(op.workId, 'BVfromlist')
  assert.equal('id' in op, false)
  assert.equal('url' in op, false)
  assert.equal(op.comments, 0)
})

test('resultOps：没有结果、什么都没读到时不写任何操作；不传内容列表时作品都不挂', () => {
  assert.deepEqual(resultOps([], FETCHED), [])
  assert.deepEqual(resultOps([base({ error: '跳到登录页' })], FETCHED), [])
  const [op] = resultOps([base({ posts: [{ title: '我把 Agent 接进了日报', views: 1 }] })], FETCHED)
  assert.equal(op.itemId, null)
})

test('mergeSource：已有结果里没有的平台直接加在后面；不改传进来的数组', () => {
  const rows = [base({ followers: 10 })]
  const extra = [base({ platform: '视频号', source: 'backstage', followers: 5 })]
  const merged = mergeSource(rows, extra)
  assert.deepEqual(merged.map(row => row.platform), ['B站', '视频号'])
  assert.equal(rows.length, 1)
  assert.deepEqual(mergeSource(rows, []), rows)
  assert.notEqual(mergeSource(rows, []), rows)
})

test('mergeSource：创作后台没读到、公开来源读到了：保留公开的结果，后台的原因记在 backstageError，要登录照记', () => {
  const low = base({ followers: 10, stats: { likes: 5 } })
  const [row] = mergeSource([low], [base({ source: 'backstage', error: '登录过期', needLogin: true })])
  assert.deepEqual(row, { ...low, backstageError: '登录过期', needLogin: true })
  // 没标来源的那组按 public 记原因
  const [plain] = mergeSource([low], [base({ error: '超时' })])
  assert.equal(plain.publicError, '超时')
})

test('mergeSource：两边都读到时合成一条，后台有的用后台的，后台没有的项沿用公开的', () => {
  const low = base({ name: '公开名', followers: 10, followersApprox: true, stats: { likes: 5, works: 3 }, latest: { title: '公开最新' }, top: { title: '公开最多' }, posts: [{ title: 'p', views: 1 }] })
  const high = base({ source: 'backstage', followers: 12, stats: { likes: 6, plays: 100 }, posts: [] })
  const [row] = mergeSource([low], [high])
  assert.equal(row.name, '公开名')
  assert.equal(row.followers, 12)
  assert.equal(row.followersSource, 'backstage')
  assert.equal(row.followersApprox, false)
  assert.deepEqual(row.stats, { likes: 6, works: 3, plays: 100 })
  assert.deepEqual(row.latest, { title: '公开最新' })
  assert.deepEqual(row.top, { title: '公开最多' })
  // 后台没读到作品：沿用公开的作品列表
  assert.deepEqual(row.posts, [{ title: 'p', views: 1 }])
  assert.equal(row.source, 'backstage')
  assert.equal(row.error, null)
})

test('mergeSource：后台没读到主数字时沿用公开的，来源和约数标记也跟着公开的', () => {
  const low = base({ followers: 10, followersApprox: true, followersSource: 'public' })
  const high = base({ source: 'backstage', stats: { likes: 1 }, posts: [{ title: 'q', views: 2 }] })
  const [row] = mergeSource([low], [high])
  assert.equal(row.followers, 10)
  assert.equal(row.followersSource, 'public')
  assert.equal(row.followersApprox, true)
  assert.deepEqual(row.posts, [{ title: 'q', views: 2 }])
  // 公开那条没写 followersSource 时按它自己的来源记
  const [noSource] = mergeSource([base({ followers: 10 })], [high])
  assert.equal(noSource.followersSource, 'public')
})

test('mergeSource：两边都没读到时算没读到，原因先用后台的，后台没写原因再用公开的', () => {
  const [both] = mergeSource([base({ error: '公开超时' })], [base({ source: 'backstage', error: '后台超时' })])
  assert.equal(succeeded(both), false)
  assert.equal(both.error, '后台超时')
  const [onlyLow] = mergeSource([base({ error: '公开超时' })], [base({ source: 'backstage' })])
  assert.equal(onlyLow.error, '公开超时')
})

test('SOURCE_RANK：从 read-merge.js 也能拿到，创作后台比公开来源可靠', () => {
  assert.ok(SOURCE_RANK.backstage > SOURCE_RANK.public)
})
