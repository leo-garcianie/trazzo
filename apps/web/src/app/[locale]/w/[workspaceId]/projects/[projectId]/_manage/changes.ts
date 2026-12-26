import {
  updateProjectSchema,
  type Cover,
  type Project,
  type UpdateProject,
} from '@trazzo/contracts';
import { differences, readAmount } from '@/projects/differences';

/** What to send. Null if something is not valid. */
export function readChanges(
  project: Project,
  form: FormData,
  cover: Cover,
): UpdateProject | null {
  const get = (name: string) => form.get(name) as string;
  const changes = differences<Record<string, unknown>>(
    {
      name: project.name,
      leadId: project.lead?.id ?? null,
      brandKitId: project.brandKitId,
      dueOn: project.dueOn,
      budgetMinor: project.budget?.amountMinor ?? null,
      cover: project.cover,
    },
    {
      name: get('name').trim(),
      leadId: get('lead') || null,
      brandKitId: get('brandKit') || null,
      dueOn: get('due') || null,
      budgetMinor: readAmount(get('budget')),
      cover,
    },
  );
  if (Object.keys(changes).length === 0) return {};
  return updateProjectSchema.safeParse(changes).data ?? null;
}
