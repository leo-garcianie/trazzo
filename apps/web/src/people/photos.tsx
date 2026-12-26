'use client';

import { createContext, use, type ReactNode } from 'react';

/** Which photo each one has, by their id. */
export type Photos = Record<string, string | null>;

const PhotosContext = createContext<Promise<Photos> | null>(null);

/** The photos of a workspace. A client is outside of it, and sees initials. */
export function PhotosProvider({
  photos,
  children,
}: {
  photos: Promise<Photos>;
  children: ReactNode;
}) {
  return <PhotosContext value={photos}>{children}</PhotosContext>;
}

/** The address of the photo of someone, if they have one. It can suspend. */
export function usePhoto(id: string) {
  const photos = use(PhotosContext);
  const photo = photos && use(photos)[id];
  return photo ? `/people/${id}/photo?v=${photo}` : null;
}
