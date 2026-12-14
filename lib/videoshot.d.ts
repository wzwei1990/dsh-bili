import type { StoryboardOutcome } from './services.js';
export interface VideoshotData {
    image?: string[];
    index?: number[];
    img_x_len?: number;
    img_y_len?: number;
    img_x_size?: number;
    img_y_size?: number;
}
export declare function buildBiliVideoshot(input: {
    bvid: string;
    title: string;
    durationSec: number;
    data: VideoshotData;
    outDir: string;
    ffmpeg: string;
    log?: (level: 'debug' | 'info' | 'warn', message: string) => void;
}): Promise<StoryboardOutcome>;
