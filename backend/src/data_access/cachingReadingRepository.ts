import { SensorReading } from "../domain/models";
import { ReadingRepository } from "./interfaces";

interface CacheEntry {
  rows: SensorReading[];
  expiresAt: number;
}

export class CachingReadingRepository implements ReadingRepository {
  misses = 0;
  private readonly cache = new Map<number, CacheEntry>();

  constructor(
    private readonly inner: ReadingRepository,
    private readonly ttlMs = 3000,
  ) {}

  save(reading: SensorReading): boolean {
    const inserted = this.inner.save(reading);
    if (inserted) this.cache.clear();
    return inserted;
  }

  latest(limit = 50): SensorReading[] {
    const cached = this.cache.get(limit);
    if (cached && cached.expiresAt > Date.now()) {
      return [...cached.rows];
    }
    this.misses += 1;
    const rows = this.inner.latest(limit);
    this.cache.set(limit, { rows: [...rows], expiresAt: Date.now() + this.ttlMs });
    return [...rows];
  }

  count(): number {
    return this.inner.count();
  }
}
