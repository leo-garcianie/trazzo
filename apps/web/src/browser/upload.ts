import {
  fileSchema,
  uploadSchema,
  type CreateFile,
  type File as Uploaded,
} from '@trazzo/contracts';
import { typeOf } from '@/files/pick-file';
import { ask } from './api';

/**
 * Sends a file to Storage: docs/api.md has the three steps.
 * `onProgress` goes from 0 to 1.
 */
export async function upload(
  file: File,
  { workspaceId, projectId }: { workspaceId: string; projectId?: string },
  onProgress: (part: number) => void,
): Promise<{ data: Uploaded; error: null } | { data: null; error: string }> {
  const announced = {
    name: file.name.slice(-200),
    mimeType: typeOf(file)!,
    sizeBytes: file.size,
    projectId,
  } satisfies CreateFile;
  const path = `/workspaces/${workspaceId}/files`;
  const [{ data: place, error }, size] = await Promise.all([
    ask('POST', path, uploadSchema, announced),
    sizeOf(file),
  ]);
  if (error !== null) return { data: null, error };
  if (!(await put(place.uploadUrl, file, announced.mimeType, onProgress)))
    return { data: null, error: 'unknown' };
  return ask('POST', `/files/${place.fileId}/complete`, fileSchema, size);
}

/** fetch cannot say how much has been sent. */
function put(
  url: string,
  file: File,
  type: string,
  onProgress: (part: number) => void,
) {
  return new Promise<boolean>((done) => {
    const request = new XMLHttpRequest();
    request.upload.onprogress = ({ loaded, total }) =>
      onProgress(loaded / total);
    request.onload = () => done(request.status < 300);
    request.onerror = () => done(false);
    request.open('PUT', url);
    request.setRequestHeader('content-type', type);
    request.send(file);
  });
}

/** Only of what is an image. */
async function sizeOf(file: File) {
  if (!file.type.startsWith('image/')) return {};
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    return width && height ? { width, height } : {};
  } catch {
    // The API will say if it is not an image.
    return {};
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
