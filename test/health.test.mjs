import assert from 'node:assert/strict'
import { test } from 'node:test'

import { parseNavPayload } from '../lib/health.js'

test('nav 登录态：code 0 + isLogin true = ok', () => {
  assert.equal(parseNavPayload({ code: 0, data: { isLogin: true } }).state, 'ok')
})

test('nav 登录态：isLogin false = invalid', () => {
  const result = parseNavPayload({ code: 0, data: { isLogin: false } })
  assert.equal(result.state, 'invalid')
  assert.equal(result.message, 'isLogin=false')
})

test('nav 登录态：非 0 code（如 -101） = invalid 并带 code', () => {
  const result = parseNavPayload({ code: -101, message: '账号未登录', data: null })
  assert.equal(result.state, 'invalid')
  assert.equal(result.code, -101)
  assert.equal(result.message, '账号未登录')
})

test('抖音健康：success true = ok', async () => {
  const { parseDouyinHealth } = await import('../lib/health.js')
  assert.equal(parseDouyinHealth({ success: true }).state, 'ok')
})

test('抖音健康：COOKIE_EXPIRED = invalid', async () => {
  const { parseDouyinHealth } = await import('../lib/health.js')
  const result = parseDouyinHealth({ success: false, error: { code: 'COOKIE_EXPIRED', message: '登录状态已失效' } })
  assert.equal(result.state, 'invalid')
  assert.equal(result.message, '登录状态已失效')
})

test('抖音健康：签名/IP 失败只标 unknown，不误报 cookie', async () => {
  const { parseDouyinHealth } = await import('../lib/health.js')
  const result = parseDouyinHealth({ success: false, error: { code: 'SIGNATURE_REFUSED', message: '平台拒绝了本次请求的签名' } })
  assert.equal(result.state, 'unknown')
})
