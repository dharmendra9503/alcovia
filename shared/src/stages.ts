/**
 * Student onboarding stages (Eraser section 03).
 *
 * This file is the ONLY place that defines which stages exist and which moves
 * between them are allowed. `students.current_stage` is a varchar, so adding a
 * stage is a change here (plus its entry/exit jobs), not a database migration.
 */

export const STAGES = {
  PARENT_FORM_PENDING: 'PARENT_FORM_PENDING',
  APP_INSTALL_PENDING: 'APP_INSTALL_PENDING',
  IN_APP_ONBOARDING: 'IN_APP_ONBOARDING',
  ACTIVE: 'ACTIVE',
  CLOSED: 'CLOSED',
} as const;

export type Stage = (typeof STAGES)[keyof typeof STAGES];

export const STAGE_LIST: readonly Stage[] = Object.values(STAGES);

/** Human-readable labels for the admin panel. */
export const STAGE_LABELS: Record<Stage, string> = {
  PARENT_FORM_PENDING: 'Parent form pending',
  APP_INSTALL_PENDING: 'App install pending',
  IN_APP_ONBOARDING: 'In-app onboarding',
  ACTIVE: 'Active',
  CLOSED: 'Closed',
};

/** Stages where the student is waiting on someone, so reminders run. */
export const WAITING_STAGES: readonly Stage[] = [
  STAGES.PARENT_FORM_PENDING,
  STAGES.APP_INSTALL_PENDING,
  STAGES.IN_APP_ONBOARDING,
];

/**
 * Allowed moves. Normal flow is strictly forward, one step at a time.
 * An admin can close a student from any stage. There are no backward moves in v1.
 */
export const ALLOWED_MOVES: Record<Stage, readonly Stage[]> = {
  PARENT_FORM_PENDING: [STAGES.APP_INSTALL_PENDING, STAGES.CLOSED],
  APP_INSTALL_PENDING: [STAGES.IN_APP_ONBOARDING, STAGES.CLOSED],
  IN_APP_ONBOARDING: [STAGES.ACTIVE, STAGES.CLOSED],
  ACTIVE: [STAGES.CLOSED],
  CLOSED: [],
};

export function canMove(from: Stage, to: Stage): boolean {
  return ALLOWED_MOVES[from].includes(to);
}

export function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && (STAGE_LIST as readonly string[]).includes(value);
}
