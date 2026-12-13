/** X / Twitter 视频解析：yt-dlp 取元数据 + 下载到固定归档目录。 */
import { copyFile, mkdir, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { join } from 'node:path';
import { runBinary } from './deps.js';
import { mediaStem } from './naming.js';
import { downloadWithYtDlp, resolveYtDlp, ytdlpArgs } from './ytdlp.js';
export function isXUrl(input) {
    return /(?:^https?:\/\/)?(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\//i.test(input.trim());
}
export function xStatusId(input) {
    return /\/status\/(\d+)/.exec(input)?.[1];
}
/** 把浏览器 Cookie Header 转成 Netscape cookies.txt。 */
export function cookieHeaderToNetscape(header, domain = '.x.com') {
    const lines = ['# Netscape HTTP Cookie File'];
    for (const item of header.split(/;\s*/)) {
        const eq = item.indexOf('=');
        if (eq <= 0)
            continue;
        const name = item.slice(0, eq).trim();
        const value = item.slice(eq + 1).trim().replace(/[\t\r\n]/g, '');
        if (name === '' || value === '')
            continue;
        lines.push([domain, 'TRUE', '/', 'TRUE', '0', name, value].join('\t'));
    }
    return lines.join('\n') + '\n';
}
function safeName(value) {
    return value.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 80);
}
export async function analyzeX(input, options = {}) {
    if (!isXUrl(input))
        throw new Error('不是 X/Twitter 链接');
    const url = input.trim();
    const id = xStatusId(url);
    if (id === undefined)
        throw new Error('链接里没有 status id');
    const log = options.log ?? (() => undefined);
    const found = await resolveYtDlp(options.ytdlpPath ?? '');
    if (found === undefined)
        throw new Error('没有找到 yt-dlp（X 解析需要它）');
    const bin = found.path;
    const headerArgs = options.cookieHeader === undefined || options.cookieHeader.trim() === ''
        ? []
        : ['--add-headers', 'Cookie: ' + options.cookieHeader.trim()];
    const metaArgs = ytdlpArgs(bin, ['--no-playlist', '--no-warnings', ...headerArgs, '-J', url]);
    const raw = await runBinary(bin, metaArgs, 90_000);
    const line = raw.split(/\r?\n/).filter((item) => item.trim().startsWith('{')).pop();
    if (line === undefined)
        throw new Error('yt-dlp 没有返回元数据（可能需要登录/cookies）');
    let meta;
    try {
        meta = JSON.parse(line);
    }
    catch {
        throw new Error('yt-dlp 元数据不是合法 JSON');
    }
    const dir = options.dir !== undefined && options.dir !== '' ? options.dir : join(process.cwd(), 'x-videos');
    await mkdir(dir, { recursive: true });
    const tmp = join(dir, '.tmp-' + id);
    await mkdir(tmp, { recursive: true });
    try {
        const downloaded = await downloadWithYtDlp(url, {
            bin,
            dir: tmp,
            maxHeight: 2160,
            ...(options.cookiesFile === undefined || options.cookiesFile === '' ? {} : { cookiesFile: options.cookiesFile }),
            ...(options.cookieHeader === undefined || options.cookieHeader.trim() === '' ? {} : { headers: { Cookie: options.cookieHeader.trim() } }),
        });
        const uploader = typeof meta.uploader_id === 'string' ? meta.uploader_id : (typeof meta.uploader === 'string' ? meta.uploader : 'x');
        const stem = mediaStem(id, typeof meta.title === 'string' ? meta.title : uploader);
        const target = join(dir, stem + '.mp4');
        await copyFile(downloaded.filePath, target);
        log('info', 'X 视频已归档: ' + target);
        let audioPath;
        const audioDir = options.audioDir ?? join(dirname(target), '..', 'audio');
        if (options.ffmpegPath !== undefined || true) {
            try {
                await mkdir(audioDir, { recursive: true });
                const wav = join(audioDir, stem + '.wav');
                const ffmpeg = options.ffmpegPath !== undefined && options.ffmpegPath !== '' ? options.ffmpegPath : 'ffmpeg';
                await runBinary(ffmpeg, ['-y', '-loglevel', 'error', '-i', target, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav], 120_000);
                audioPath = wav;
            }
            catch (error) {
                log('warn', 'X 抽音频失败: ' + (error instanceof Error ? error.message : String(error)));
            }
        }
        let storyboard;
        let storyboardError;
        if (options.storyboard !== undefined) {
            try {
                storyboard = await options.storyboard.buildFromLocalFile(target);
                const image = join(dirname(storyboard.imagePath), stem + '.png');
                if (image !== storyboard.imagePath) {
                    await rename(storyboard.imagePath, image);
                    storyboard = { ...storyboard, imagePath: image };
                }
            }
            catch (error) {
                storyboardError = error instanceof Error ? error.message : String(error);
            }
        }
        return {
            platform: 'x',
            id,
            url,
            title: typeof meta.title === 'string' ? meta.title : id,
            ...(typeof meta.uploader === 'string' ? { uploader: meta.uploader } : {}),
            ...(typeof meta.duration === 'number' ? { durationSec: meta.duration } : {}),
            ...(typeof meta.width === 'number' ? { width: meta.width } : {}),
            ...(typeof meta.height === 'number' ? { height: meta.height } : {}),
            videoPath: target,
            ...(audioPath === undefined ? {} : { audioPath }),
            ...(storyboard === undefined ? {} : { storyboard }),
            ...(storyboardError === undefined ? {} : { storyboardError }),
        };
    }
    finally {
        const { rm } = await import('node:fs/promises');
        await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
    }
}
