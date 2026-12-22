import { notFound, redirect } from 'next/navigation';
import { getMe } from '@/server/api';

// It shows nothing: it only knows where to go once it knows who asks.
export const instant = false;

export default async function Home() {
  const { workspaces } = await getMe();
  if (workspaces.length === 0) notFound();
  redirect(`/w/${workspaces[0].id}`);
}
