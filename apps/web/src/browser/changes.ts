/** If something was changed since the pages that are kept were asked for. */
let changed = false;

export const markChanged = () => {
  changed = true;
};

/** Answers once for each group of changes. */
export function takeChanged() {
  const was = changed;
  changed = false;
  return was;
}
