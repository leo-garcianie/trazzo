import type { Document } from '@trazzo/contracts';
import { useContext, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { SaveState } from './autosave';
import { KEEP_TURN, Turn } from './turn';
import { WritingContext } from './writing';

/** Keeps the turn while the editor is on the screen. */
export function useTurn(
  document: Document,
  onSaved: () => void,
  onClose: () => void,
) {
  const setWriting = useContext(WritingContext);
  const [state, setState] = useState<SaveState>('saved');
  const [savedAt, setSavedAt] = useState(document.updatedAt);
  const [turn] = useState(() => new Turn(document, setState, setSavedAt));
  const here = useRef(true);

  useEffect(() => {
    const timer = setInterval(() => void turn.keep(), KEEP_TURN / 2);
    return () => clearInterval(timer);
  }, [turn]);

  useEffect(() => {
    if (state === 'saved') return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state]);

  const saved = useEffectEvent(onSaved);
  useEffect(() => {
    if (savedAt !== document.updatedAt) saved();
  }, [savedAt, document]);

  const close = useEffectEvent(onClose);
  useEffect(() => {
    here.current = true;
    setWriting(true);
    return () => {
      here.current = false;
      setWriting(false);
      // Going to another page also gives the turn back. In development, React
      // leaves and comes back at once.
      setTimeout(() => {
        if (!here.current) void turn.leave().then(() => close());
      });
    };
  }, [turn, setWriting]);

  return { state, savedAt, turn };
}
