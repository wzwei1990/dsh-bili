/** 媒体文件命名：稳定 id 在前，标题做可读后缀。 */
export declare function safeSlug(value: string | undefined, max?: number): string;
export declare function mediaStem(id: string, _title?: string): string;
