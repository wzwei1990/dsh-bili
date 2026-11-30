export interface WatchOptions {
    /** cookie 落地文件（~/.dsh/dsh-bili/cookie.txt） */
    cookieFile: string;
    /** 轮询间隔，默认 5000ms */
    intervalMs?: number;
    log: (level: 'info' | 'warn', message: string) => void;
    /**
     * 文件写入成功后回调新 cookie。
     * 只写文件不够：运行中的 BiliClient / SearchClient / CommentClient 都各持一份 cookie，
     * 不热更新的话设置页改完仍然用旧值（实测 doctor 仍报"未登录"），必须重启才生效。
     */
    onCookie?: (cookie: string) => void;
}
export interface CookieWatcher {
    /** 立即同步一次（事件监听用；force=true 跳过 mtime 指纹，只比对内容） */
    sync: (force?: boolean) => void;
    /** 停止轮询 */
    stop: () => void;
}
/**
 * 启动监听：事件触发用 sync()，轮询兜底外部改文件。
 * 首次调用只读基线，不会重复写文件；内容不变直接返回。
 */
export declare function watchProfileCookie(options: WatchOptions): CookieWatcher;
