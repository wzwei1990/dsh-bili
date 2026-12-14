/** B 站官方 videoshot 精灵图 → 9 帧联系表（只用于分镜兜底，不替代原视频）。 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { runBinary } from './deps.js'
import type { StoryboardOutcome } from './services.js'

export interface VideoshotData {
  image?: string[]
  index?: number[]
  img_x_len?: number
  img_y_len?: number
  img_x_size?: number
  img_y_size?: number
}

function withHttps(url: string): string {
  return url.startsWith('//') ? 'https:' + url : url
}

function clock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0')
}

export async function buildBiliVideoshot(input: {
  bvid: string
  title: string
  durationSec: number
  data: VideoshotData
  outDir: string
  ffmpeg: string
  log?: (level: 'debug' | 'info' | 'warn', message: string) => void
}): Promise<StoryboardOutcome> {
  const log = input.log ?? (() => undefined)
  const images = input.data.image ?? []
  const index = input.data.index ?? []
  const xlen = Math.max(1, input.data.img_x_len ?? 10)
  const ylen = Math.max(1, input.data.img_y_len ?? 10)
  const tileW = Math.max(1, input.data.img_x_size ?? 480)
  const tileH = Math.max(1, input.data.img_y_size ?? 270)
  if (images.length === 0 || index.length === 0) throw new Error('videoshot 没有返回图片或时间点')
  const count = Math.min(9, index.length)
  const picks = Array.from({ length: count }, (_, i) => Math.floor(i * (index.length - 1) / Math.max(1, count - 1)))
  const perSheet = xlen * ylen
  const neededSheets = [...new Set(picks.map(p => Math.floor(p / perSheet)))]
  const work = await mkdtemp(join(tmpdir(), 'bili-videoshot-'))
  try {
    const sheets = new Map<number, string>()
    for (const sheet of neededSheets) {
      const url = images[sheet]
      if (url === undefined) throw new Error('videoshot 缺少第 ' + String(sheet + 1) + ' 张精灵图')
      const response = await fetch(withHttps(url), {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.bilibili.com/' },
        signal: AbortSignal.timeout(30_000),
      })
      if (!response.ok) throw new Error('videoshot 精灵图下载失败：HTTP ' + String(response.status))
      const path = join(work, 'sheet-' + String(sheet) + '.jpg')
      await writeFile(path, Buffer.from(await response.arrayBuffer()))
      sheets.set(sheet, path)
    }
    const tiles: string[] = []
    for (let i = 0; i < picks.length; i += 1) {
      const tile = picks[i] as number
      const sheetIndex = Math.floor(tile / perSheet)
      const within = tile % perSheet
      const x = (within % xlen) * tileW
      const y = Math.floor(within / xlen) * tileH
      const sheet = sheets.get(sheetIndex)
      if (sheet === undefined) throw new Error('videoshot 缺精灵图')
      const out = join(work, 'tile-' + String(i) + '.png')
      await runBinary(input.ffmpeg, ['-y', '-loglevel', 'error', '-i', sheet, '-vf', 'crop=' + String(tileW) + ':' + String(tileH) + ':' + String(x) + ':' + String(y), '-frames:v', '1', out], 30_000)
      tiles.push(out)
    }
    const layout = '0_0|w0_0|w0+w0_0|0_h0|w0_h0|w0+w0_h0|0_h0+h0|w0_h0+h0|w0+w0_h0+h0'
    const args: string[] = ['-y', '-hide_banner', '-loglevel', 'error']
    for (const tile of tiles) args.push('-i', tile)
    const filter = tiles.map((_, i) => '[' + String(i) + ':v]scale=640:360[v' + String(i) + ']').join(';')
      + ';' + tiles.map((_, i) => '[v' + String(i) + ']').join('') + 'xstack=inputs=' + String(tiles.length) + ':layout=' + layout + '[out]'
    await mkdir(input.outDir, { recursive: true })
    const target = join(input.outDir, input.bvid + '.png')
    args.push('-filter_complex', filter, '-map', '[out]', '-frames:v', '1', target)
    await runBinary(input.ffmpeg, args, 30_000)
    const timeline = picks.map((p, i) => ({ index: i + 1, atSec: index[p] ?? 0, label: clock(index[p] ?? 0) }))
    log('info', 'B 站分镜：videoshot 兜底成功（' + String(picks.length) + ' 帧）')
    return {
      imagePath: target,
      title: input.title,
      durationSec: input.durationSec,
      width: 1920,
      height: 1080,
      timeline,
      withWaveform: false,
      source: 'bili',
    }
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => undefined)
  }
}
