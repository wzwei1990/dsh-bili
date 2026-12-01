/**
 * B 站 cookie 健康检查（2026-12-01）。
 *
 * SESSDATA 过期后接口会静默返回未登录数据，用户往往等到"字幕/搜索全空"才发现。
 * 这里定时打一次 /x/web-interface/nav，只看登录态，失败只记 warn，不阻塞任何功能。
 */
export type CookieHealthState = 'ok' | 'invalid' | 'unknown'

export interface CookieHealthResult {
  state: CookieHealthState
  /** B 站返回的 code（0=成功） */
  code?: number
  /** 失效原因（B 站 message 或网络错误） */
  message?: string
}

/** 从 nav 响应判断登录态（纯函数，便于测试） */
export function parseNavPayload(payload: unknown): CookieHealthResult {
  if (payload === null || typeof payload !== 'object') return { state: 'unknown', message: 'nav 响应不是对象' }
  const data = payload as { code?: unknown; message?: unknown; data?: { isLogin?: unknown } | null }
  const code = typeof data.code === 'number' ? data.code : undefined
  if (code !== 0) {
    return { state: 'invalid', ...(code === undefined ? {} : { code }), message: typeof data.message === 'string' ? data.message : 'B 站返回非 0 code' }
  }
  if (data.data === null || data.data === undefined) return { state: 'invalid', code, message: 'nav 没有 data' }
  return data.data.isLogin === true ? { state: 'ok', code } : { state: 'invalid', code, message: 'isLogin=false' }
}

/** 请求 nav 接口判断 cookie 是否还有效 */
export async function checkBiliCookieHealth(cookie: string, timeoutMs = 10_000): Promise<CookieHealthResult> {
  if (cookie.trim() === '') return { state: 'unknown', message: '未配置 cookie' }
  try {
    const response = await fetch('https://api.bilibili.com/x/web-interface/nav', {
      headers: {
        Cookie: cookie,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Referer: 'https://www.bilibili.com/',
      },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) return { state: 'unknown', message: 'HTTP ' + String(response.status) }
    return parseNavPayload(await response.json())
  } catch (error) {
    return { state: 'unknown', message: error instanceof Error ? error.message : String(error) }
  }
}

/** 从 amagi 作品详情响应判断抖音侧健康度（纯函数） */
export function parseDouyinHealth(payload: unknown): CookieHealthResult {
  if (payload === null || typeof payload !== 'object') return { state: 'unknown', message: '响应不是对象' }
  const body = payload as { success?: unknown; error?: { code?: unknown; kind?: unknown; message?: unknown } }
  if (body.success === true) return { state: 'ok' }
  const code = typeof body.error?.code === 'string' ? body.error.code : undefined
  const message = typeof body.error?.message === 'string' ? body.error.message : '抖音探针失败'
  if (code === 'COOKIE_EXPIRED') return { state: 'invalid', ...(code === undefined ? {} : { code: 0 }), message }
  // SIGNATURE_REFUSED / 网络失败等不等于 cookie 失效，标 unknown 避免误报
  return { state: 'unknown', message: (code === undefined ? '' : code + ': ') + message }
}

/** 用 amagi 解析一个固定作品，检查抖音 cookie/签名链路 */
export async function checkDouyinCookieHealth(baseUrl: string, cookie: string, probeAwemeId: string, timeoutMs = 20_000): Promise<CookieHealthResult> {
  if (baseUrl.trim() === '') return { state: 'unknown', message: '未配置 amagiBaseUrl' }
  if (probeAwemeId.trim() === '') return { state: 'unknown', message: '未配置抖音探针作品 id' }
  try {
    const response = await fetch(baseUrl.replace(/\/+$/, '') + '/amagi/douyin/work', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ aweme_id: probeAwemeId.trim(), cookie }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) return { state: 'unknown', message: 'HTTP ' + String(response.status) }
    return parseDouyinHealth(await response.json())
  } catch (error) {
    return { state: 'unknown', message: error instanceof Error ? error.message : String(error) }
  }
}
