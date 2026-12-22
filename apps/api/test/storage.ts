import { FileStorage } from './../src/files/file-storage.js';

/** Keeps the files in memory. Upload with `files.set(path, bytes)`. */
export class FakeStorage extends FileStorage {
  ready = true;
  readonly files = new Map<string, Uint8Array>();

  uploadUrl(path: string) {
    return Promise.resolve(`https://storage.test/upload/${path}`);
  }
  viewUrl(path: string, downloadAs?: string) {
    const query = downloadAs ? `?download=${downloadAs}` : '';
    return Promise.resolve(`https://storage.test/view/${path}${query}`);
  }
  inspect(path: string) {
    const file = this.files.get(path);
    return Promise.resolve(
      file ? { sizeBytes: file.length, head: file.slice(0, 1024) } : null,
    );
  }
  put(path: string, data: Uint8Array) {
    this.files.set(path, data);
    return Promise.resolve();
  }
  remove(paths: string[]) {
    paths.forEach((path) => this.files.delete(path));
    return Promise.resolve();
  }
}
