import { notFound } from 'next/navigation';

/** Any address without a page, so the notice is in the right language. */
export default function UnknownPage() {
  notFound();
}
