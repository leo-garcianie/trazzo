type Person<Id> = Id extends string ? { id: string; fullName: string } : null;

export function toPerson<Id extends string | null>(
  id: Id,
  fullName: string | null,
) {
  const person = id === null ? null : { id, fullName: fullName ?? '' };
  return person as Person<Id>;
}
