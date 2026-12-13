import { STAGE_LABELS, isStage, type Stage } from '@alcovia/shared/stages.ts';

import { Badge, type BadgeTone } from './ui/index.ts';

const STAGE_TONES: Record<Stage, BadgeTone> = {
  PARENT_FORM_PENDING: 'warning',
  APP_INSTALL_PENDING: 'info',
  IN_APP_ONBOARDING: 'brand',
  ACTIVE: 'success',
  CLOSED: 'neutral',
};

export function StageBadge({ stage }: { stage: string }) {
  if (!isStage(stage)) return <Badge>{stage}</Badge>;
  return <Badge tone={STAGE_TONES[stage]}>{STAGE_LABELS[stage]}</Badge>;
}
