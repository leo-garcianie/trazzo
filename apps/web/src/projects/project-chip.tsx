import type { Project } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Chip, type ChipTone } from '@/components/chip/chip';
import { projectStatus } from './project-status';

const TONES = {
  draft: 'draft',
  in_review: 'review',
  on_time: 'good',
  late: 'late',
  delivered: 'done',
} satisfies Record<ReturnType<typeof projectStatus>, ChipTone>;

export function ProjectChip({
  project,
  today,
}: {
  project: Project;
  today: string;
}) {
  const t = useTranslations('project.status');
  const status = projectStatus(project, today);
  return <Chip tone={TONES[status]}>{t(status)}</Chip>;
}
