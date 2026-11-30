import type { StoryboardService, StoryboardOutcome } from './services.js';
export declare function isToutiaoUrl(input: string): boolean;
export declare function extractToutiaoUrl(text: string): string | undefined;
export interface ToutiaoMeta {
    id?: string;
    title: string;
    uploader: string;
    durationSec: number;
    width?: number;
    height?: number;
    fps?: number;
    thumbnail?: string;
    webpageUrl: string;
    ext?: string;
}
export interface ToutiaoOptions {
    /** 下载分辨率上限（默认 720） */
    maxHeight?: number;
    /** 最大时长秒数（默认 1800） */
    maxDurationSec?: number;
    /** 缓存根目录（默认 ~/.dsh/dsh-bili/toutiao） */
    rootDir?: string;
    /** ffmpeg 路径（空=自动探测） */
    ffmpegPath?: string;
    /** yt-dlp 路径（空=自动探测） */
    ytdlpPath?: string;
    /** Netscape cookies.txt（部分头条内容需要） */
    cookiesFile?: string;
    /** 分镜服务（不传就不生成分镜图） */
    storyboard?: StoryboardService;
    log?: (level: 'debug' | 'info' | 'warn', message: string) => void;
}
export interface ToutiaoAnalysis {
    meta: ToutiaoMeta;
    videoPath: string;
    audioPath?: string;
    storyboard?: StoryboardOutcome;
}
/** yt-dlp -J 拿元数据（不下载） */
export declare function probeToutiao(url: string, options?: ToutiaoOptions): Promise<ToutiaoMeta>;
/** 解析一个头条视频链接：元数据 + 下载 + 音频 + 分镜。 */
export declare function buildToutiaoAnalysis(input: string, options?: ToutiaoOptions): Promise<ToutiaoAnalysis>;
