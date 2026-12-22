import type { Plan } from '@trazzo/contracts';

/** What fits in each plan. The credits of the month live in the database. */
export const PLANS: Record<Plan, { people: number; activeProjects: number }> = {
  free: { people: 1, activeProjects: 3 },
  team: { people: 10, activeProjects: Infinity },
};
