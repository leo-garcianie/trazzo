export function toPerson(id: string | null, fullName: string | null) {
  return id === null ? null : { id, fullName: fullName ?? '' };
}
