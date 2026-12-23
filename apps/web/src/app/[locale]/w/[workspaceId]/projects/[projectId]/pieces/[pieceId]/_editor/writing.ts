import { createContext } from 'react';

/** To say if this person is writing: their own changes need no refresh. */
export const WritingContext = createContext<(writing: boolean) => void>(
  () => {},
);
