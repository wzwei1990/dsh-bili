import type { StoryboardOutcome, StoryboardService } from './services.js';
export interface XAnalysis {
    platform: 'x';
    id: string;
    url: string;
    title: string;
    uploader?: string;
    durationSec?: number;
    width?: number;
    height?: number;
    videoPath: string;
    audioPath?: string;
    storyboard?: StoryboardOutcome;
    storyboardError?: string;
}
export interface XOptions {
    /** yt-dlp 路径（空=自动探测） */
    ytdlpPath?: string;
    /** 归档目录（默认 ./x-videos） */
    dir?: string;
    /** Netscape cookies.txt（受保护内容需要） */
    cookiesFile?: string;
    /** 直接使用浏览器 Cookie Header（不写 cookies.txt） */
    cookieHeader?: string;
    /** ffmpeg 路径（空=自动探测） */
    ffmpegPath?: string;
    /** X 音频输出目录（默认 <dir>/../audio） */
    audioDir?: string;
    /** 分镜服务（传了才抽帧） */
    storyboard?: StoryboardService;
    log?: (level: 'debug' | 'info' | 'warn', message: string) => void;
}
export declare function isXUrl(input: string): boolean;
export declare function xStatusId(input: string): string | undefined;
/** 把浏览器 Cookie Header 转成 Netscape cookies.txt。 */
export declare function cookieHeaderToNetscape(header: string, domain?: string): string;
export declare function analyzeX(input: string, options?: XOptions): Promise<XAnalysis>;
