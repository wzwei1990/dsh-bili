/** 统一媒体保留期清理：只清平台媒体目录，不动 cookies/config/cache。 */
import { readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
export async function cleanupMedia(root, keepDays, log) {
    if (keepDays <= 0)
        return 0;
    const cutoff = Date.now() - keepDays * 86_400_000;
    const targets = [
        join(root, 'bili', 'audio'),
        join(root, 'bili', 'videos'),
        join(root, 'bili', 'storyboards'),
        join(root, 'douyin', 'videos'),
        join(root, 'douyin', 'audio'),
        join(root, 'douyin', 'storyboards'),
        join(root, 'x', 'videos'),
        join(root, 'x', 'audio'),
        join(root, 'x', 'storyboards'),
        join(root, 'toutiao', 'videos'),
        join(root, 'toutiao', 'audio'),
        join(root, 'toutiao', 'storyboards'),
    ];
    let removed = 0;
    for (const dir of targets) {
        let entries = [];
        try {
            entries = await readdir(dir);
        }
        catch {
            continue;
        }
        for (const name of entries) {
            if (name === 'cookie.txt' || name.endsWith('.json'))
                continue;
            const path = join(dir, name);
            try {
                const info = await stat(path);
                if (info.mtimeMs >= cutoff)
                    continue;
                await rm(path, { recursive: true, force: true });
                removed += 1;
            }
            catch {
                // 单个文件失败不影响其它
            }
        }
    }
    if (removed > 0)
        log?.('info', '清理过期媒体 ' + String(removed) + ' 项（保留 ' + String(keepDays) + ' 天）');
    return removed;
}
