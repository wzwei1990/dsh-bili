/**
 * 配置面：全部 volatile（改设置不重载插件），与 dsh-napcat 的做法一致。
 */
import z from '@deepseek-ai/schemastery';
export interface ConfigShape {
    /** B 站登录 Cookie 里的 SESSDATA（可选：字幕/更高频接口需要，公开视频信息不需要） */
    sessdata: string;
    /** cookie 文件路径（留空=~/.dsh/dsh-bili/cookie.txt）；文件存在时优先于 sessdata */
    cookieFile: string;
    /** 允许写操作（评论/点赞/投币/弹幕）；默认关闭 */
    allowWrite: boolean;
    /** 每小时最多几次写操作 */
    writePerHour: number;
    /** 命中风控后的冷却分钟数 */
    writeCooldownMinutes: number;
    /** 评论读取缓存（分钟，0=不缓存） */
    commentCacheMinutes: number;
    /** 回复监听最多登记几条 */
    replyWatchMax: number;
    /** 发完评论自动盯它（有人回复就能被 bili_reply_check 抓到） */
    autoWatchOwnComments: boolean;
    /** 监听保留多少天（0=永不过期） */
    replyWatchDays: number;
    /** 单次 HTTP 超时（毫秒） */
    timeoutMs: number;
    /** 字幕正文最多返回多少字符（太长会撑爆上下文，超出截断并在文本里标注） */
    /** 搜索/UP 结果缓存（分钟） */
    searchCacheMinutes: number;
    /** 订阅轮询总开关 */
    /** 轮询间隔（分钟，最小 5） */
    /** 订阅数量上限 */
    /** 默认订阅类型（逗号分隔：video,dynamic） */
    subtitleMaxChars: number;
    /** 是否抽帧做分镜图（默认开；超长视频会跳过） */
    storyboard: boolean;
    /** 分镜帧数（4/9/16） */
    storyboardFrames: number;
    /** 超过这个时长就不抽帧（分钟，0=不限） */
    maxStoryboardMinutes: number;
    /** ffmpeg 路径（空=自动探测） */
    ffmpegPath: string;
    /** yt-dlp 路径（空=自动探测；只用于非 B 站链接） */
    ytdlpPath: string;
    /** 统一媒体根目录（空=工作区/dsh-media） */
    mediaRoot: string;
    /** 媒体保留天数（0=永久；默认 7） */
    mediaKeepDays: number;
    /** 视频信息/字幕缓存有效期（分钟，0=不缓存） */
    cacheTtlMinutes: number;
    /** 抖音下载分辨率上限（默认 720） */
    douyinMaxHeight: number;
    /** 抖音视频最大时长（分钟，超过拒绝） */
    douyinMaxMinutes: number;
    /** amagi 服务地址（抖音解析；空=只用 yt-dlp） */
    amagiBaseUrl: string;
    /** amagi 用的抖音 cookie（随请求下发，可留空） */
    amagiDouyinCookies: string;
    /** amagi 用的 B 站 cookie（随请求下发，可留空） */
    amagiBilibiliCookies: string;
    /** 抖音 cookies.txt（yt-dlp 路径用，可选） */
    douyinCookiesFile: string;
    /** 头条 cookies.txt（yt-dlp 路径用，可选） */
    toutiaoCookiesFile: string;
    /** X 视频归档目录（空=工作区/x-videos） */
    xVideoDir: string;
    /** X cookie 内容（Netscape cookies.txt 文本；保存时同步到 xCookiesFile） */
    xCookies: string;
    /** X cookies.txt（受保护内容需要，可选） */
    xCookiesFile: string;
    /** B 站 cookie 健康检查间隔（分钟，0=关闭） */
    cookieHealthMinutes: number;
    /** 抖音健康检查用的探针作品 id（留空=不检查） */
    douyinHealthProbeId: string;
    /** 日志级别 */
    logLevel: 'debug' | 'info' | 'warn';
}
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    sessdata: z<string, string, "volatile-defined">;
    cookieFile: z<string, string, "volatile-defined">;
    allowWrite: z<boolean, boolean, "volatile-defined">;
    writePerHour: z<number, number, "volatile-defined">;
    writeCooldownMinutes: z<number, number, "volatile-defined">;
    commentCacheMinutes: z<number, number, "volatile-defined">;
    replyWatchMax: z<number, number, "volatile-defined">;
    autoWatchOwnComments: z<boolean, boolean, "volatile-defined">;
    replyWatchDays: z<number, number, "volatile-defined">;
    timeoutMs: z<number, number, "volatile-defined">;
    storyboard: z<boolean, boolean, "volatile-defined">;
    storyboardFrames: z<number, number, "volatile-defined">;
    maxStoryboardMinutes: z<number, number, "volatile-defined">;
    ffmpegPath: z<string, string, "volatile-defined">;
    mediaKeepDays: z<number, number, "volatile-defined">;
    mediaRoot: z<string, string, "volatile-defined">;
    ytdlpPath: z<string, string, "volatile-defined">;
    searchCacheMinutes: z<number, number, "volatile-defined">;
    subtitleMaxChars: z<number, number, "volatile-defined">;
    cacheTtlMinutes: z<number, number, "volatile-defined">;
    douyinMaxHeight: z<number, number, "volatile-defined">;
    douyinMaxMinutes: z<number, number, "volatile-defined">;
    amagiBaseUrl: z<string, string, "volatile-defined">;
    amagiDouyinCookies: z<string, string, "volatile-defined">;
    amagiBilibiliCookies: z<string, string, "volatile-defined">;
    douyinCookiesFile: z<string, string, "volatile-defined">;
    xVideoDir: z<string, string, "volatile-defined">;
    xCookies: z<string, string, "volatile-defined">;
    xCookiesFile: z<string, string, "volatile-defined">;
    toutiaoCookiesFile: z<string, string, "volatile-defined">;
    cookieHealthMinutes: z<number, number, "volatile-defined">;
    douyinHealthProbeId: z<string, string, "volatile-defined">;
    logLevel: z<"debug" | "info" | "warn", "debug" | "info" | "warn", "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    sessdata: z<string, string, "volatile-defined">;
    cookieFile: z<string, string, "volatile-defined">;
    allowWrite: z<boolean, boolean, "volatile-defined">;
    writePerHour: z<number, number, "volatile-defined">;
    writeCooldownMinutes: z<number, number, "volatile-defined">;
    commentCacheMinutes: z<number, number, "volatile-defined">;
    replyWatchMax: z<number, number, "volatile-defined">;
    autoWatchOwnComments: z<boolean, boolean, "volatile-defined">;
    replyWatchDays: z<number, number, "volatile-defined">;
    timeoutMs: z<number, number, "volatile-defined">;
    storyboard: z<boolean, boolean, "volatile-defined">;
    storyboardFrames: z<number, number, "volatile-defined">;
    maxStoryboardMinutes: z<number, number, "volatile-defined">;
    ffmpegPath: z<string, string, "volatile-defined">;
    mediaKeepDays: z<number, number, "volatile-defined">;
    mediaRoot: z<string, string, "volatile-defined">;
    ytdlpPath: z<string, string, "volatile-defined">;
    searchCacheMinutes: z<number, number, "volatile-defined">;
    subtitleMaxChars: z<number, number, "volatile-defined">;
    cacheTtlMinutes: z<number, number, "volatile-defined">;
    douyinMaxHeight: z<number, number, "volatile-defined">;
    douyinMaxMinutes: z<number, number, "volatile-defined">;
    amagiBaseUrl: z<string, string, "volatile-defined">;
    amagiDouyinCookies: z<string, string, "volatile-defined">;
    amagiBilibiliCookies: z<string, string, "volatile-defined">;
    douyinCookiesFile: z<string, string, "volatile-defined">;
    xVideoDir: z<string, string, "volatile-defined">;
    xCookies: z<string, string, "volatile-defined">;
    xCookiesFile: z<string, string, "volatile-defined">;
    toutiaoCookiesFile: z<string, string, "volatile-defined">;
    cookieHealthMinutes: z<number, number, "volatile-defined">;
    douyinHealthProbeId: z<string, string, "volatile-defined">;
    logLevel: z<"debug" | "info" | "warn", "debug" | "info" | "warn", "volatile-defined">;
}>>, "plain">;
export declare const DEFAULTS: ConfigShape;
/** 取活值：volatile 引用调 get()，普通值原样返回。 */
export declare function readVolatile<T>(value: unknown): T | undefined;
/**
 * 配置代理：每次读字段都从 volatile 引用取当前值。
 * 这样设置页保存后**不用重启插件**，amagiBaseUrl / 抖音参数等立即生效。
 */
export declare function resolveConfig(input: Partial<ConfigShape> | undefined, overrides?: Partial<Record<keyof ConfigShape, string | (() => string)>>): ConfigShape;
