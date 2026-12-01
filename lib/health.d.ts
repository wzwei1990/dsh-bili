/**
 * B 站 cookie 健康检查（2026-12-01）。
 *
 * SESSDATA 过期后接口会静默返回未登录数据，用户往往等到"字幕/搜索全空"才发现。
 * 这里定时打一次 /x/web-interface/nav，只看登录态，失败只记 warn，不阻塞任何功能。
 */
export type CookieHealthState = 'ok' | 'invalid' | 'unknown';
export interface CookieHealthResult {
    state: CookieHealthState;
    /** B 站返回的 code（0=成功） */
    code?: number;
    /** 失效原因（B 站 message 或网络错误） */
    message?: string;
}
/** 从 nav 响应判断登录态（纯函数，便于测试） */
export declare function parseNavPayload(payload: unknown): CookieHealthResult;
/** 请求 nav 接口判断 cookie 是否还有效 */
export declare function checkBiliCookieHealth(cookie: string, timeoutMs?: number): Promise<CookieHealthResult>;
/** 从 amagi 作品详情响应判断抖音侧健康度（纯函数） */
export declare function parseDouyinHealth(payload: unknown): CookieHealthResult;
/** 用 amagi 解析一个固定作品，检查抖音 cookie/签名链路 */
export declare function checkDouyinCookieHealth(baseUrl: string, cookie: string, probeAwemeId: string, timeoutMs?: number): Promise<CookieHealthResult>;
