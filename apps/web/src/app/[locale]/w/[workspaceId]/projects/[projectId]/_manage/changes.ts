import {
  updateProjectSchema,
  type Cover,
  type Project,
  type UpdateProject,
} from '@trazzo/contracts';

/**
 * Only what is different: the activity says what changed, and nobody undoes
 * what someone else did meanwhile. Null if something is not valid.
 */
export function readChanges(
  project: Project,
  form: FormData,
  cover: Cover,
): UpdateProject | null {
  const get = (name: string) => form.get(name) as string;
  const now = {
    name: get('name').trim(),
    leadId: get('lead') || null,
    dueOn: get('due') || null,
    budgetMinor: get('budget') ? Math.round(Number(get('budget')) * 100) : null,
    cover,
  };
  const before = {
    name: project.name,
    leadId: project.lead?.id ?? null,
    dueOn: project.dueOn,
    budgetMinor: project.budget?.amountMinor ?? null,
    cover: project.cover,
  };
  const changes = Object.fromEntries(
    Object.entries(now).filter(
      ([key, value]) => value !== before[key as keyof typeof before],
    ),
  );
  if (Object.keys(changes).length === 0) return {};
  return updateProjectSchema.safeParse(changes).data ?? null;
}
