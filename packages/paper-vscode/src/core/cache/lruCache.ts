export class LruCache<TKey, TValue> {
  private readonly map = new Map<TKey, TValue>();

  constructor(private readonly maxSize: number) {
    if (!Number.isInteger(maxSize) || maxSize < 1) {
      throw new Error(`Invalid LRU cache size: ${maxSize}`);
    }
  }

  get(key: TKey): TValue | undefined {
    const value = this.map.get(key);
    if (value === undefined) {
      return undefined;
    }

    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  set(key: TKey, value: TValue): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    }

    this.map.set(key, value);
    this.trim();
  }

  clear(): void {
    this.map.clear();
  }

  delete(key: TKey): void {
    this.map.delete(key);
  }

  has(key: TKey): boolean {
    return this.map.has(key);
  }

  get size(): number {
    return this.map.size;
  }

  private trim(): void {
    while (this.map.size > this.maxSize) {
      const oldestKey = this.map.keys().next().value as TKey | undefined;
      if (oldestKey === undefined) {
        break;
      }
      this.map.delete(oldestKey);
    }
  }
}
