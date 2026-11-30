import assert from 'node:assert/strict'
import { test } from 'node:test'

import { extractToutiaoUrl, isToutiaoUrl } from '../lib/toutiao.js'

test('头条链接识别：toutiao.com / m.toutiao.com', () => {
  assert.equal(isToutiaoUrl('https://m.toutiao.com/video/7712687932041396243/'), true)
  assert.equal(isToutiaoUrl('https://www.toutiao.com/video/123'), true)
  assert.equal(isToutiaoUrl('https://www.douyin.com/video/1'), false)
})

test('头条链接提取：从分享文案里取出', () => {
  const text = '看看这个 https://m.toutiao.com/video/7712687932041396243/?a=1 ，挺有意思'
  assert.equal(extractToutiaoUrl(text), 'https://m.toutiao.com/video/7712687932041396243/?a=1')
  assert.equal(extractToutiaoUrl('没有链接'), undefined)
})
