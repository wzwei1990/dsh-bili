/**
 * 今日头条解析（yt-dlp + ffmpeg，无签名依赖）。
 *
 * yt-dlp 2026.10 起内置 toutiao extractor，可直接拿到标题/时长/分辨率/直链；
 * 产出与抖音一致的分析素材：元数据 + 视频 + 16k 音频 + 9 帧分镜。
 */
import { mkdir, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { resolveStoryboardDeps, runBinary } from './deps.js';
import { mediaStem } from './naming.js';
import { downloadWithYtDlp, resolveYtDlp, ytdlpArgs } from './ytdlp.js';
const TOUTIAO_HOST_SUFFIXES = ['toutiao.com'];
export function isToutiaoUrl(input) {
    try {
        const host = new URL(input.trim()).hostname.toLowerCase();
        return TOUTIAO_HOST_SUFFIXES.some(suffix => host === suffix || host.endsWith('.' + suffix));
    }
    catch {
        return false;
    }
}
export function extractToutiaoUrl(text) {
    const match = text.match(/https?:\/\/[^\s"'<>]+/g) ?? [];
    for (const url of match) {
        const trimmed = url.replace(/[),，。；;]+$/, '');
        if (isToutiaoUrl(trimmed))
            return trimmed;
    }
    return undefined;
}
function defaultRoot() {
    const home = process.env.DSH_HOME;
    const base = home !== undefined && home !== '' ? home : join(homedir(), '.dsh');
    return join(base, 'dsh-bili', 'toutiao');
}
async function ytdlpBin(options) {
    if (options.ytdlpPath !== undefined && options.ytdlpPath !== '')
        return options.ytdlpPath;
    const found = await resolveYtDlp();
    if (found === undefined)
        throw new Error('没有找到 yt-dlp：头条解析需要它（请安装 yt-dlp 或在设置里填 ytdlpPath）');
    return found.path;
}
/** yt-dlp -J 拿元数据（不下载） */
export async function probeToutiao(url, options = {}) {
    const bin = await ytdlpBin(options);
    const args = ['-J', '--no-playlist', '--no-warnings'];
    if (options.cookiesFile !== undefined && options.cookiesFile !== '')
        args.unshift('--cookies', options.cookiesFile);
    const output = await runBinary(bin, ytdlpArgs(bin, args.concat([url])), 60_000);
    const line = output.trim().split(/\r?\n/).filter(item => item.startsWith('{')).pop();
    if (line === undefined)
        throw new Error('yt-dlp 没有返回可解析的元数据（链接可能需要登录/cookies）');
    let json;
    try {
        json = JSON.parse(line);
    }
    catch {
        throw new Error('yt-dlp 元数据不是合法 JSON');
    }
    return {
        ...(json.id === undefined ? {} : { id: String(json.id) }),
        title: String(json.title ?? '头条视频'),
        uploader: String(json.uploader ?? json.channel ?? ''),
        durationSec: Number(json.duration ?? 0),
        ...(json.width === undefined ? {} : { width: Number(json.width) }),
        ...(json.height === undefined ? {} : { height: Number(json.height) }),
        ...(json.fps === undefined ? {} : { fps: Number(json.fps) }),
        ...(json.thumbnail === undefined ? {} : { thumbnail: String(json.thumbnail) }),
        webpageUrl: String(json.webpage_url ?? url),
        ...(json.ext === undefined ? {} : { ext: String(json.ext) }),
    };
}
async function extractAudio(ffmpeg, videoPath, audioPath) {
    await runBinary(ffmpeg, ['-y', '-i', videoPath, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', audioPath], 120_000);
}
/** 解析一个头条视频链接：元数据 + 下载 + 音频 + 分镜。 */
export async function buildToutiaoAnalysis(input, options = {}) {
    const log = options.log ?? (() => undefined);
    const url = extractToutiaoUrl(input) ?? (isToutiaoUrl(input) ? input.trim() : undefined);
    if (url === undefined)
        throw new Error('没找到头条链接（支持 toutiao.com / m.toutiao.com）');
    const root = options.rootDir ?? defaultRoot();
    const meta = await probeToutiao(url, options);
    const id = meta.id ?? String(Date.now());
    const stem = mediaStem(id, meta.title);
    const videosDir = join(root, 'videos');
    const audioDir = join(root, 'audio');
    const storyboardsDir = join(root, 'storyboards');
    await mkdir(videosDir, { recursive: true });
    const bin = await ytdlpBin(options);
    log('info', '头条解析：下载视频（≤' + String(options.maxHeight ?? 720) + 'p）');
    const downloaded = await downloadWithYtDlp(url, {
        bin,
        dir: videosDir,
        maxHeight: options.maxHeight ?? 720,
        maxDurationSec: options.maxDurationSec ?? 1800,
        ...(options.cookiesFile === undefined ? {} : { cookiesFile: options.cookiesFile }),
        timeoutMs: 300_000,
    });
    const videoPath = join(videosDir, stem + '.mp4');
    if (downloaded.filePath !== videoPath) {
        await rm(videoPath, { force: true }).catch(() => undefined);
        await rename(downloaded.filePath, videoPath);
    }
    let audioPath;
    try {
        const deps = await resolveStoryboardDeps({ ffmpegPath: options.ffmpegPath ?? '' });
        if (deps.ffmpeg === undefined)
            throw new Error('没有找到 ffmpeg');
        const wav = join(audioDir, stem + '.wav');
        await mkdir(audioDir, { recursive: true });
        await extractAudio(deps.ffmpeg.path, videoPath, wav);
        audioPath = wav;
    }
    catch (error) {
        log('warn', '头条解析：抽音频失败（仍可看分镜）: ' + (error instanceof Error ? error.message : String(error)));
    }
    let storyboard;
    if (options.storyboard !== undefined) {
        try {
            storyboard = await options.storyboard.build(videoPath);
            const target = join(storyboardsDir, stem + '.png');
            await mkdir(storyboardsDir, { recursive: true });
            await rm(target, { force: true }).catch(() => undefined);
            await rename(storyboard.imagePath, target);
            storyboard = { ...storyboard, imagePath: target };
        }
        catch (error) {
            log('warn', '头条解析：分镜生成失败: ' + (error instanceof Error ? error.message : String(error)));
        }
    }
    return {
        meta,
        videoPath,
        ...(audioPath === undefined ? {} : { audioPath }),
        ...(storyboard === undefined ? {} : { storyboard }),
    };
}
