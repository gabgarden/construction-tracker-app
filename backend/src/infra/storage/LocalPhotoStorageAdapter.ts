import { promises as fs } from 'node:fs';
import path from 'node:path';
import { PhotoStoragePort } from '../../domain/ports/ExternalPorts.js';

export class LocalPhotoStorageAdapter implements PhotoStoragePort {
  constructor(private readonly baseDir: string) {}

  async save(key: string, buffer: Buffer, _mimeType: string): Promise<void> {
    await fs.mkdir(this.baseDir, { recursive: true });
    const safeKey = path.basename(key);
    await fs.writeFile(path.join(this.baseDir, safeKey), buffer);
  }

  async read(key: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const safeKey = path.basename(key);
    const fullPath = path.join(this.baseDir, safeKey);
    try {
      const buffer = await fs.readFile(fullPath);
      const ext = path.extname(safeKey).toLowerCase();
      const mimeType =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : 'image/jpeg';
      return { buffer, mimeType };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    const safeKey = path.basename(key);
    try {
      await fs.unlink(path.join(this.baseDir, safeKey));
    } catch {
      // ignore if already deleted
    }
  }
}
