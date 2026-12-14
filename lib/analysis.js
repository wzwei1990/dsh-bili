/**
 * B 站视频分析（与抖音 A 档对齐，2026-11-26）。
 *
 * 产出平台中立的素材，不绑定任何下游：
 *   - 元信息（标题/UP/时长/播放/简介）
 *   - 16k 单声道音频（交给 tts_transcribe 做 ASR，解决"没 CC 字幕"）
 *   - 9 帧分镜图（复用 StoryboardService）
 *
 * B 站不需要下载整片：音频直接用 playurl 的 DASH 音频流，分镜也走直连流。
 */
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { mediaStem } from './naming.js';
import { buildBiliVideoshot } from './videoshot.js';
import { resolveStoryboardDeps, runBinary } from './deps.js';
import { fetchBiliPlayUrls } from './amagi.js';
import { rankBiliCandidates } from './cdn.js';
import { cookieHeaderToNetscape } from './xlink.js';
import { downloadWithYtDlp, resolveYtDlp } from './ytdlp.js';
function defaultRoot() {
    const home = process.env.DSH_HOME;
    const base = home !== undefined && home !== '' ? home : join(homedir(), '.dsh');
    return join(base, 'dsh-bili', 'analysis');
}
function ffmpegHeaders(headers) {
    const lines = Object.entries(headers).map(([name, value]) => name + ': ' + value);
    // B 站 CDN 对不带 Range 的 GET 会 403/567（实测 2026-11-26）
    lines.push('Range: bytes=0-');
    return lines.join('\r\n') + '\r\n';
}
/** 抽 playurl 的音频流为 16k 单声道 wav（B 站 CDN 需要 Referer/UA 头） */
async function extractBiliAudio(ffmpeg, audioUrl, headers, output) {
    await runBinary(ffmpeg, ['-y', '-headers', ffmpegHeaders(headers), '-i', audioUrl, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', output], 20_000);
}
/**
 * 分析一个 B 站视频：元信息 + 音频 + 分镜。
 * @param input 链接 / BV / av / 包含链接的一段话
 */
export async function analyzeBili(input, client, options = {}) {
    const log = options.log ?? (() => undefined);
    const root = options.rootDir ?? defaultRoot();
    const audioDir = join(root, 'audio');
    const videosDir = join(root, 'videos');
    await mkdir(audioDir, { recursive: true });
    await mkdir(videosDir, { recursive: true });
    // B 站主链路：yt-dlp 取原视频（要求 720~1080P，cookie 带登录态），避免 amagi 只能给 360P。
    if (options.useYtDlp !== false) {
        let work;
        try {
            const info = await client.resolve(input);
            const stem = mediaStem(info.bvid, info.title);
            const ytdlp = await resolveYtDlp(options.ytdlpPath);
            if (ytdlp === undefined)
                throw new Error('没有找到 yt-dlp');
            let cookieFile;
            if (client.cookieValue.trim() !== '') {
                work = await mkdtemp(join(tmpdir(), 'bili-ytdlp-'));
                cookieFile = join(work, 'cookies.txt');
                await writeFile(cookieFile, cookieHeaderToNetscape(client.cookieValue, '.bilibili.com'), 'utf8');
            }
            const downloaded = await downloadWithYtDlp(input, {
                bin: ytdlp.path,
                dir: videosDir,
                maxHeight: 1080,
                format: 'bv*[height<=1080][height>=720]+ba/b[height<=1080][height>=720]',
                ...(cookieFile === undefined ? {} : { cookiesFile: cookieFile }),
                timeoutMs: 90_000,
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
                await runBinary(deps.ffmpeg.path, ['-y', '-i', videoPath, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav], 120_000);
                audioPath = wav;
            }
            catch (error) {
                log('warn', 'B 站 yt-dlp 主链路：抽音频失败: ' + (error instanceof Error ? error.message : String(error)));
            }
            let storyboard;
            let storyboardError;
            if (options.storyboard !== undefined) {
                try {
                    storyboard = await options.storyboard.buildFromLocalFile(videoPath);
                    const target = join(root, 'storyboards', stem + '.png');
                    await mkdir(join(root, 'storyboards'), { recursive: true });
                    await rm(target, { force: true }).catch(() => undefined);
                    await rename(storyboard.imagePath, target);
                    storyboard = { ...storyboard, imagePath: target };
                }
                catch (error) {
                    storyboardError = error instanceof Error ? error.message : String(error);
                    log('warn', 'B 站 yt-dlp 主链路：分镜失败: ' + storyboardError);
                }
            }
            log('info', 'B 站分析：yt-dlp 主链路完成 ' + info.bvid);
            return {
                platform: 'bili',
                info,
                videoPath,
                ...(audioPath === undefined ? {} : { audioPath }),
                ...(storyboard === undefined ? {} : { storyboard }),
                ...(storyboardError === undefined ? {} : { storyboardError }),
            };
        }
        catch (error) {
            log('warn', 'B 站 yt-dlp 主链路失败，回退现有链路: ' + (error instanceof Error ? error.message : String(error)));
        }
        finally {
            if (work !== undefined)
                await rm(work, { recursive: true, force: true }).catch(() => undefined);
        }
    }
    const stream = await client.streamUrl(input);
    const info = stream.info;
    const stem = mediaStem(info.bvid, info.title);
    let audioPath;
    const audioCandidates = rankBiliCandidates(stream.audioCandidates.length > 0
        ? stream.audioCandidates
        : (stream.audioUrl === undefined ? [] : [stream.audioUrl]));
    if (audioCandidates.length > 0) {
        const deps = await resolveStoryboardDeps({ ffmpegPath: options.ffmpegPath ?? '' });
        if (deps.ffmpeg === undefined) {
            log('warn', 'B 站分析：没有找到 ffmpeg，跳过音频');
        }
        else {
            const wav = join(audioDir, stem + '.wav');
            const audioDeadline = Date.now() + 35_000;
            for (const candidate of audioCandidates.slice(0, 4)) {
                if (Date.now() >= audioDeadline)
                    break;
                try {
                    log('info', 'B 站分析：抽音频 ' + info.bvid);
                    await extractBiliAudio(deps.ffmpeg.path, candidate, stream.headers, wav);
                    audioPath = wav;
                    break;
                }
                catch (error) {
                    log('debug', 'B 站分析：音频候选失败，换下一个: ' + new URL(candidate).host);
                }
            }
            if (audioPath === undefined)
                log('warn', 'B 站分析：抽音频失败（仍可看分镜）');
        }
    }
    else {
        log('warn', 'B 站分析：这条视频没有独立音频流（可能是老旧 durl 格式）');
    }
    let storyboard;
    let storyboardError;
    if (options.storyboard !== undefined) {
        // B 站 CDN 镜像会偶发 403（同一视频换一次流就能过）：失败时重新 playurl 再试
        const directDeadline = Date.now() + 25_000;
        for (let attempt = 0; attempt < 3 && storyboard === undefined; attempt += 1) {
            if (Date.now() >= directDeadline)
                break;
            try {
                const current = attempt === 0 ? stream : await client.streamUrl(input);
                storyboard = await options.storyboard.buildFromBiliStream({
                    info: current.info,
                    url: current.url,
                    ...(current.audioUrl === undefined ? {} : { audioUrl: current.audioUrl }),
                    candidates: current.candidates,
                    audioCandidates: current.audioCandidates,
                    headers: current.headers,
                    maxCandidates: 2,
                    perAttemptTimeoutMs: 12_000,
                    deadlineAt: directDeadline,
                });
            }
            catch (error) {
                storyboardError = error instanceof Error ? error.message : String(error);
                log('warn', 'B 站分析：分镜生成失败（第 ' + String(attempt + 1) + ' 次）: ' + storyboardError.slice(0, 120));
            }
        }
        if (storyboard !== undefined)
            storyboardError = undefined;
    }
    // amagi 兜底：B 站 CDN 会对 DASH 流限流，amagi 的 durl mp4 通常还能取
    let amagiUrls;
    if (options.amagiBaseUrl !== undefined && options.amagiBaseUrl !== '' && (storyboard === undefined || audioPath === undefined)) {
        try {
            const play = await fetchBiliPlayUrls({ avid: info.aid, cid: info.cid }, {
                baseUrl: options.amagiBaseUrl,
                ...(options.amagiBilibiliCookies === undefined ? {} : { cookie: options.amagiBilibiliCookies }),
            });
            amagiUrls = play.urls;
            log('info', 'B 站分析：走 amagi 兜底（' + String(play.urls.length) + ' 段）');
        }
        catch (error) {
            log('warn', 'B 站分析：amagi 兜底失败: ' + (error instanceof Error ? error.message : String(error)));
        }
    }
    if (amagiUrls !== undefined && audioPath === undefined) {
        try {
            const deps = await resolveStoryboardDeps({ ffmpegPath: options.ffmpegPath ?? '' });
            if (deps.ffmpeg !== undefined) {
                const wav = join(audioDir, stem + '.wav');
                await extractBiliAudio(deps.ffmpeg.path, amagiUrls[0], stream.headers, wav);
                audioPath = wav;
            }
        }
        catch (error) {
            log('warn', 'B 站分析：amagi 音频兜底失败: ' + (error instanceof Error ? error.message : String(error)));
        }
    }
    if (amagiUrls !== undefined && storyboard === undefined && options.storyboard !== undefined) {
        try {
            // amagi 给的是完整 mp4：先下载到本地再抽帧（直接对 URL seek 会被 CDN 拒绝）
            const local = join(videosDir, stem + '.mp4');
            const response = await fetch(amagiUrls[0], {
                headers: stream.headers,
                signal: AbortSignal.timeout(90_000),
            });
            if (!response.ok)
                throw new Error('下载 amagi 视频失败：HTTP ' + String(response.status));
            const { writeFile } = await import('node:fs/promises');
            await writeFile(local, Buffer.from(await response.arrayBuffer()));
            storyboard = await options.storyboard.buildFromLocalFile(local);
            storyboardError = undefined;
        }
        catch (error) {
            storyboardError = error instanceof Error ? error.message : String(error);
            log('warn', 'B 站分析：amagi 分镜兜底失败: ' + storyboardError.slice(0, 120));
        }
    }
    if (storyboard === undefined && options.videoshot !== false) {
        try {
            const deps = await resolveStoryboardDeps({ ffmpegPath: options.ffmpegPath ?? '' });
            const data = await client.videoshot(info.bvid, info.cid);
            if (deps.ffmpeg !== undefined && data !== undefined) {
                storyboard = await buildBiliVideoshot({
                    bvid: info.bvid,
                    title: info.title,
                    durationSec: info.durationSec,
                    data,
                    outDir: join(root, 'storyboards'),
                    ffmpeg: deps.ffmpeg.path,
                    log,
                });
                storyboardError = undefined;
            }
        }
        catch (error) {
            log('warn', 'B 站 videoshot 兜底失败: ' + (error instanceof Error ? error.message : String(error)));
        }
    }
    if (storyboard !== undefined) {
        try {
            const target = join(dirname(storyboard.imagePath), stem + '.png');
            if (target !== storyboard.imagePath) {
                await rename(storyboard.imagePath, target);
                storyboard = { ...storyboard, imagePath: target };
            }
        }
        catch {
            // 重命名失败保留原图
        }
    }
    return {
        platform: 'bili',
        info,
        ...(audioPath === undefined ? {} : { audioPath }),
        ...(storyboard === undefined ? {} : { storyboard }),
        ...(storyboardError === undefined ? {} : { storyboardError }),
    };
}
