'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/button/button';
import { NewProjectDialog } from './new-project-dialog';

/** The button and its window, which opens over any page. */
export function NewProject({
  workspaceId,
  label,
  className,
  children,
}: {
  workspaceId: string;
  /** When it only has an icon. */
  label?: string;
  /** Instead of looking like a button. */
  className?: string;
  children: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const props = { ref: button, onClick: () => setOpen(true), children };
  return (
    <>
      {className ? (
        <button
          type="button"
          aria-label={label}
          className={className}
          {...props}
        />
      ) : (
        <Button {...props} />
      )}
      {open && (
        <NewProjectDialog
          workspaceId={workspaceId}
          onClose={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      )}
    </>
  );
}
