import 'server-only';
import {
  aiMessagesPageSchema,
  assetSchema,
  conversationSchema,
  briefSchema,
  creativesPageSchema,
  searchResultsSchema,
  activityPageSchema,
  notificationsPageSchema,
  type FileUrls,
  type ListActivity,
  creditEntriesPageSchema,
  usageSchema,
  workspacePlanSchema,
  brandKitSchema,
  deletedPieceSchema,
  documentSchema,
  documentVersionDetailSchema,
  documentVersionSchema,
  errorSchema,
  fileUrlSchema,
  fileUrlsSchema,
  homeSchema,
  membersSchema,
  meSchema,
  pieceSchema,
  projectSchema,
  reviewSchema,
  threadSchema,
  type ProjectState,
} from '@trazzo/contracts';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import type { z } from 'zod';
import { apiUrl } from './env';
import { readToken } from './session';

/** `code` is the one of the API: the web has a text for each. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`The API answered ${status} ${code}`);
  }
}

type Options = {
  method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: object;
  /** For a session that has just started, when the cookies are not back yet. */
  token?: string;
  /** The link of a client, instead of a session. */
  share?: string;
};

/** Asks the API as the person who is using the web. */
export async function api<T extends z.ZodType>(
  path: string,
  answer: T,
  { method, body, token, share }: Options = {},
): Promise<z.infer<T>> {
  const session = share ? null : (token ?? (await readToken()));
  if (!session && !share) redirect('/login');
  // The API counts by address: without this, everyone would share ours.
  const address = (await headers()).get('x-forwarded-for');
  const response = await fetch(`${apiUrl()}/api/v1${path}`, {
    method,
    headers: {
      authorization: share ? `Share ${share}` : `Bearer ${session}`,
      ...(address && { 'x-forwarded-for': address }),
      ...(body && { 'content-type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  // Not for a session that has just started: that one should have worked.
  if (response.status === 401 && !token && !share) redirect('/login');
  // What does not exist, and what is not for them, look the same.
  if (response.status === 404 && !method) notFound();
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const { data: error } = errorSchema.safeParse(data);
    throw new ApiError(response.status, error?.code ?? 'unknown');
  }
  return answer.parse(data);
}

/** The person and their workspaces, asked once for each page. */
export const getMe = cache(() => api('/me', meSchema));

/** The workspace of the address, if it is one of theirs. */
export async function getWorkspace(id: string) {
  const { profile, workspaces } = await getMe();
  const workspace = workspaces.find((workspace) => workspace.id === id);
  if (!workspace) notFound();
  return { profile, workspace, workspaces };
}

export const getHome = (workspaceId: string) =>
  api(`/workspaces/${workspaceId}/home`, homeSchema);

export const getProjects = cache(
  (workspaceId: string, state: ProjectState = 'active') =>
    api(
      `/workspaces/${workspaceId}/projects?state=${state}`,
      projectSchema.array(),
    ),
);

export const getProject = cache((id: string) =>
  api(`/projects/${id}`, projectSchema),
);

export const getPieces = (projectId: string) =>
  api(`/projects/${projectId}/pieces`, pieceSchema.array());

/** For whoever can edit, while the project is active. */
export const getDeletedPieces = (projectId: string) =>
  api(`/projects/${projectId}/deleted-pieces`, deletedPieceSchema.array());

export const getPiece = cache((id: string) =>
  api(`/pieces/${id}`, pieceSchema),
);

/** Only a text or a brief has one. */
export const getDocument = (pieceId: string) =>
  api(`/pieces/${pieceId}/document`, documentSchema);

export const getVersions = (pieceId: string) =>
  api(`/pieces/${pieceId}/document/versions`, documentVersionSchema.array());

export const getVersion = (id: string) =>
  api(`/document-versions/${id}`, documentVersionDetailSchema);

export const getAssets = (pieceId: string) =>
  api(`/pieces/${pieceId}/assets`, assetSchema.array());

export const getReviews = (pieceId: string) =>
  api(`/pieces/${pieceId}/reviews`, reviewSchema.array());

export const getThreads = (pieceId: string) =>
  api(`/pieces/${pieceId}/threads`, threadSchema.array());

export const getBriefs = (workspaceId: string) =>
  api(`/workspaces/${workspaceId}/briefs`, briefSchema.array());

export const getCreatives = (
  workspaceId: string,
  { format, cursor }: { format?: string; cursor?: string },
) => {
  const query = new URLSearchParams({ limit: '24' });
  if (format) query.set('format', format);
  if (cursor) query.set('cursor', cursor);
  return api(`/workspaces/${workspaceId}/assets?${query}`, creativesPageSchema);
};

export const search = (workspaceId: string, words: string) =>
  api(
    `/workspaces/${workspaceId}/search?${new URLSearchParams({ q: words })}`,
    searchResultsSchema,
  );

export const getActivity = (
  workspaceId: string,
  filters: Omit<ListActivity, 'limit'>,
) => {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(filters))
    if (value) query.set(name, value);
  return api(
    `/workspaces/${workspaceId}/activity?${query}`,
    activityPageSchema,
  );
};

export const getNotifications = (cursor?: string) =>
  api(
    `/me/notifications?${new URLSearchParams(cursor ? { cursor } : {})}`,
    notificationsPageSchema,
  );

/** How many, for the menus. */
export const getUnread = cache(
  async () =>
    (await api('/me/notifications?limit=1', notificationsPageSchema)).unread,
);

/** The invitations only come for an owner. */
export const getMembersAndInvitations = cache((workspaceId: string) =>
  api(`/workspaces/${workspaceId}/members`, membersSchema),
);

export const getMembers = async (workspaceId: string) =>
  (await getMembersAndInvitations(workspaceId)).members;

export const getBrandKits = (workspaceId: string) =>
  api(`/workspaces/${workspaceId}/brand-kits`, brandKitSchema.array());

/** The ones of this person: nobody else sees them. */
export const getConversations = (projectId: string) =>
  api(`/projects/${projectId}/conversations`, conversationSchema.array());

/** The newest first. */
export const getChatMessages = (conversationId: string) =>
  api(`/conversations/${conversationId}/messages`, aiMessagesPageSchema);

/** For whoever can edit. */
export const getUsage = (workspaceId: string) =>
  api(`/workspaces/${workspaceId}/usage`, usageSchema);

/** Only for owners, and what follows too. */
export const getPlan = (workspaceId: string) =>
  api(`/workspaces/${workspaceId}/plan`, workspacePlanSchema);

export const getCreditEntries = (workspaceId: string, cursor?: string) =>
  api(
    `/workspaces/${workspaceId}/usage/entries?${new URLSearchParams(
      cursor ? { cursor } : {},
    )}`,
    creditEntriesPageSchema,
  );

/** For a while only. Null when the files are not available. */
export const getFileUrl = (id: string, share?: string) =>
  addressOf(`${share ? '/shared' : ''}/files/${id}/url`, share);

/** For the images of a page: they are all asked for in one go. */
export function getImageUrl(id: string) {
  const next = imagesOfPage();
  next.ids.add(id);
  // Whoever comes in this same turn joins. What comes later, in the next one.
  next.urls ??= Promise.resolve().then(() => {
    const ids = [...next.ids];
    next.ids.clear();
    next.urls = undefined;
    return askForImages(ids);
  });
  return next.urls.then((urls) => urls[id] ?? null);
}

const imagesOfPage = cache(
  (): { ids: Set<string>; urls?: Promise<FileUrls> } => ({ ids: new Set() }),
);

async function askForImages(ids: string[]): Promise<FileUrls> {
  try {
    // The API takes a hundred at most.
    const some = api(
      `/files/urls?ids=${ids.slice(0, 100).join()}`,
      fileUrlsSchema,
    );
    const rest = ids.length > 100 ? askForImages(ids.slice(100)) : {};
    return { ...(await some), ...(await rest) };
  } catch {
    // Without them there is an icon. The rest of the page says what is wrong.
    return {};
  }
}

export const getPhotoUrl = (profileId: string) =>
  addressOf(`/people/${profileId}/photo`);

async function addressOf(path: string, share?: string) {
  try {
    return (await api(path, fileUrlSchema, { share })).url;
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}
