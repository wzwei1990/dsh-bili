/** 媒体文件命名：稳定 id 在前，标题做可读后缀。 */
export function safeSlug(value, max = 48) {
    if (value === undefined)
        return '';
    return value
        .replace(/[\\/:*?"<>|\r\n\t]+/g, '_')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, max);
}
export function mediaStem(id, _title) {
    // 只用稳定 id：B站 bvid / 抖音 aweme id / X status id
    return id;
}
