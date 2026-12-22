import { HttpStatus } from '@nestjs/common';
import { StorageClient } from '@supabase/storage-js';
import { AppError } from '../errors/app-error.js';

export const LINK_SECONDS = 60 * 60;

/** Where the files live. Files never go through the API itself. */
export abstract class FileStorage {
  /** False while its key is missing. */
  abstract readonly ready: boolean;
  /** An address where the browser can upload this file, once. */
  abstract uploadUrl(path: string): Promise<string>;
  /** An address that shows the file for one hour. */
  abstract viewUrl(path: string, downloadAs?: string): Promise<string>;
  /** The real size and first bytes, or null if nothing was uploaded. */
  abstract inspect(
    path: string,
  ): Promise<{ sizeBytes: number; head: Uint8Array } | null>;
  abstract put(path: string, data: Uint8Array, type: string): Promise<void>;
  abstract remove(paths: string[]): Promise<void>;
}

const BUCKET = 'files';
const HEAD_BYTES = 1024;

export class SupabaseStorage extends FileStorage {
  readonly ready = true;
  private readonly bucket;

  constructor(supabaseUrl: string, secretKey: string) {
    super();
    const headers = { apikey: secretKey, Authorization: `Bearer ${secretKey}` };
    this.bucket = new StorageClient(`${supabaseUrl}/storage/v1`, headers).from(
      BUCKET,
    );
  }

  async uploadUrl(path: string) {
    const { data, error } = await this.bucket.createSignedUploadUrl(path);
    if (error) throw error;
    return data.signedUrl;
  }

  async viewUrl(path: string, downloadAs?: string) {
    const options = { download: downloadAs };
    const { data, error } = await this.bucket.createSignedUrl(
      path,
      LINK_SECONDS,
      options,
    );
    if (error) throw error;
    return data.signedUrl;
  }

  async inspect(path: string) {
    const { data: exists } = await this.bucket.exists(path);
    if (!exists) return null;
    const { data, error } = await this.bucket.info(path);
    if (error) throw error;
    const res = await fetch(await this.viewUrl(path), {
      headers: { Range: `bytes=0-${HEAD_BYTES - 1}` },
    });
    const { value } = (await res.body?.getReader().read()) ?? {};
    return { sizeBytes: data.size ?? 0, head: value ?? new Uint8Array() };
  }

  async put(path: string, data: Uint8Array, contentType: string) {
    // Again over the same path: a job that is retried does not fail here.
    const options = { contentType, upsert: true };
    const { error } = await this.bucket.upload(path, data, options);
    if (error) throw error;
  }

  async remove(paths: string[]) {
    const { error } = await this.bucket.remove(paths);
    if (error) throw error;
  }
}

/** While there is no key: everything else works, files say why they do not. */
export class MissingStorage extends FileStorage {
  readonly ready = false;
  uploadUrl = unavailable;
  viewUrl = unavailable;
  inspect = unavailable;
  put = unavailable;
  remove = unavailable;
}

function unavailable(): Promise<never> {
  return Promise.reject(
    new AppError(
      HttpStatus.SERVICE_UNAVAILABLE,
      'files.unavailable',
      'SUPABASE_SECRET_KEY is missing',
    ),
  );
}
