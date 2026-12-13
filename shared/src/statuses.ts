/**
 * Every fixed list of values used by the database and the UI.
 *
 * The database stores these as VARCHAR (not SQL ENUM) on purpose: adding a value
 * (e.g. a new channel or job type) is a change here, not a migration. The server
 * validates every value against these lists before writing.
 */

const values = <T extends Record<string, string>>(obj: T) => Object.values(obj) as T[keyof T][];

// ── People ───────────────────────────────────────────────────────────────────
export const STAFF_ROLES = { ADMIN: 'ADMIN', CRO: 'CRO', MENTOR: 'MENTOR' } as const;
export type StaffRole = (typeof STAFF_ROLES)[keyof typeof STAFF_ROLES];

export const PHONE_STATUSES = { UNKNOWN: 'UNKNOWN', VALID: 'VALID', INVALID: 'INVALID' } as const;
export type PhoneStatus = (typeof PHONE_STATUSES)[keyof typeof PHONE_STATUSES];

export const EMAIL_STATUSES = { UNKNOWN: 'UNKNOWN', VALID: 'VALID', BOUNCED: 'BOUNCED' } as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[keyof typeof EMAIL_STATUSES];

// ── Enrollment ───────────────────────────────────────────────────────────────
export const ENROLLMENT_SOURCE_TYPES = { PAYMENT: 'PAYMENT', TRIAL: 'TRIAL' } as const;
export type EnrollmentSourceType = (typeof ENROLLMENT_SOURCE_TYPES)[keyof typeof ENROLLMENT_SOURCE_TYPES];

/** Codes of the rows seeded into `enrollment_sources`. More can be added as rows. */
export const ENROLLMENT_SOURCE_CODES = { RAZORPAY: 'RAZORPAY', ADMIN_TRIAL: 'ADMIN_TRIAL' } as const;

export const ENROLLMENT_PROCESSING_STATUSES = {
  RECEIVED: 'RECEIVED',
  PROCESSED: 'PROCESSED',
  IGNORED: 'IGNORED',
  FAILED: 'FAILED',
} as const;
export type EnrollmentProcessingStatus =
  (typeof ENROLLMENT_PROCESSING_STATUSES)[keyof typeof ENROLLMENT_PROCESSING_STATUSES];

// ── Scheduler ────────────────────────────────────────────────────────────────
export const JOB_STATUSES = {
  PENDING: 'PENDING',
  RUNNING: 'RUNNING',
  DONE: 'DONE',
  CANCELLED: 'CANCELLED',
  FAILED: 'FAILED',
} as const;
export type JobStatus = (typeof JOB_STATUSES)[keyof typeof JOB_STATUSES];

/** One handler per job type lives in server/src/modules/scheduler/handlers/. */
export const JOB_TYPES = {
  SEND_PARENT_FORM_LINK: 'SEND_PARENT_FORM_LINK',
  SEND_APP_LINK: 'SEND_APP_LINK',
  STAGE_REMINDER: 'STAGE_REMINDER',
  SEND_NOTIFICATION: 'SEND_NOTIFICATION',
  RETRY_NOTIFICATION: 'RETRY_NOTIFICATION',
  ESCALATE_TO_CRO: 'ESCALATE_TO_CRO',
  RECONCILE_PAYMENTS: 'RECONCILE_PAYMENTS',
  RECOVER_STUCK_SENDS: 'RECOVER_STUCK_SENDS',
  DAILY_ENGAGEMENT_CHECK: 'DAILY_ENGAGEMENT_CHECK',
} as const;
export type JobType = (typeof JOB_TYPES)[keyof typeof JOB_TYPES];

// ── Notifications ────────────────────────────────────────────────────────────
export const CHANNELS = { SMS: 'SMS', WHATSAPP: 'WHATSAPP', EMAIL: 'EMAIL' } as const;
export type Channel = (typeof CHANNELS)[keyof typeof CHANNELS];
export const CHANNEL_LIST = values(CHANNELS);

export const RECIPIENT_TYPES = { PARENT: 'PARENT', STUDENT: 'STUDENT', CRO: 'CRO' } as const;
export type RecipientType = (typeof RECIPIENT_TYPES)[keyof typeof RECIPIENT_TYPES];
export const RECIPIENT_TYPE_LIST = values(RECIPIENT_TYPES);

export const PROVIDER_NAMES = { MSG91: 'MSG91', WHATSAPP_CLOUD: 'WHATSAPP_CLOUD', SES: 'SES' } as const;
export type ProviderName = (typeof PROVIDER_NAMES)[keyof typeof PROVIDER_NAMES];

export const DELIVERY_STATUSES = {
  PENDING: 'PENDING',
  SENDING: 'SENDING',
  ACCEPTED: 'ACCEPTED',
  DELIVERED: 'DELIVERED',
  READ: 'READ',
  FAILED: 'FAILED',
  BOUNCED: 'BOUNCED',
  UNCONFIRMED: 'UNCONFIRMED',
} as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[keyof typeof DELIVERY_STATUSES];

/**
 * Status webhooks only ever move a notification FORWARD (higher rank).
 * FAILED / BOUNCED are final; UNCONFIRMED is only set by crash recovery.
 */
export const DELIVERY_STATUS_RANK: Record<DeliveryStatus, number> = {
  PENDING: 0,
  SENDING: 1,
  UNCONFIRMED: 2,
  ACCEPTED: 3,
  DELIVERED: 4,
  READ: 5,
  FAILED: 9,
  BOUNCED: 9,
};

export const EMAIL_BOUNCE_TYPES = { PERMANENT: 'PERMANENT', TRANSIENT: 'TRANSIENT' } as const;

/** Keys of the message templates seeded into `notification_templates`. */
export const TEMPLATE_KEYS = {
  PARENT_FORM_LINK: 'PARENT_FORM_LINK',
  PARENT_FORM_REMINDER: 'PARENT_FORM_REMINDER',
  CRO_NEW_STUDENT: 'CRO_NEW_STUDENT',
  CRO_STAGE_REMINDER: 'CRO_STAGE_REMINDER',
  APP_LINK: 'APP_LINK',
  APP_LINK_STUDENT: 'APP_LINK_STUDENT',
  APP_INSTALL_REMINDER: 'APP_INSTALL_REMINDER',
  APP_INSTALL_REMINDER_STUDENT: 'APP_INSTALL_REMINDER_STUDENT',
  ONBOARDING_NUDGE: 'ONBOARDING_NUDGE',
  CRO_ESCALATION: 'CRO_ESCALATION',
  STUDY_LOG_NUDGE_STUDENT: 'STUDY_LOG_NUDGE_STUDENT',
  STUDY_LOG_NUDGE_PARENT: 'STUDY_LOG_NUDGE_PARENT',
} as const;
export type TemplateKey = (typeof TEMPLATE_KEYS)[keyof typeof TEMPLATE_KEYS];

// ── Onboarding questions ─────────────────────────────────────────────────────
export const QUESTION_SET_STATUSES = { DRAFT: 'DRAFT', PUBLISHED: 'PUBLISHED', ARCHIVED: 'ARCHIVED' } as const;
export type QuestionSetStatus = (typeof QUESTION_SET_STATUSES)[keyof typeof QUESTION_SET_STATUSES];

export const ANSWER_TYPES = {
  SINGLE_CHOICE: 'SINGLE_CHOICE',
  MULTI_CHOICE: 'MULTI_CHOICE',
  TEXT: 'TEXT',
  NUMBER: 'NUMBER',
} as const;
export type AnswerType = (typeof ANSWER_TYPES)[keyof typeof ANSWER_TYPES];

// ── Operations ───────────────────────────────────────────────────────────────
export const ESCALATION_STATUSES = { OPEN: 'OPEN', RESOLVED: 'RESOLVED' } as const;
export type EscalationStatus = (typeof ESCALATION_STATUSES)[keyof typeof ESCALATION_STATUSES];

export const ESCALATION_REASONS = {
  PARENT_FORM_NOT_SUBMITTED: 'PARENT_FORM_NOT_SUBMITTED',
  APP_NOT_INSTALLED: 'APP_NOT_INSTALLED',
  ONBOARDING_INCOMPLETE: 'ONBOARDING_INCOMPLETE',
  ALL_CHANNELS_FAILED: 'ALL_CHANNELS_FAILED',
  REPEATED_INACTIVITY: 'REPEATED_INACTIVITY',
  SESSION_MISSED: 'SESSION_MISSED',
} as const;
export type EscalationReason = (typeof ESCALATION_REASONS)[keyof typeof ESCALATION_REASONS];

/** Plain words for CRO alerts and the admin panel. */
export const ESCALATION_REASON_LABELS: Record<EscalationReason, string> = {
  PARENT_FORM_NOT_SUBMITTED: 'parent has not filled the onboarding form',
  APP_NOT_INSTALLED: 'app not installed or never logged in',
  ONBOARDING_INCOMPLETE: 'in-app onboarding questions not finished',
  ALL_CHANNELS_FAILED: 'messages could not be delivered on any channel',
  REPEATED_INACTIVITY: 'no study logs or app activity for several days',
  SESSION_MISSED: 'missed a class or mentor session',
};

export const AUDIT_ACTION_TYPES = {
  GRANT_TRIAL: 'GRANT_TRIAL',
  PAUSE_AUTOMATION: 'PAUSE_AUTOMATION',
  RESUME_AUTOMATION: 'RESUME_AUTOMATION',
  MANUAL_RESEND: 'MANUAL_RESEND',
  MANUAL_STAGE_MOVE: 'MANUAL_STAGE_MOVE',
  CLOSE_STUDENT: 'CLOSE_STUDENT',
  REASSIGN_CRO: 'REASSIGN_CRO',
  UPDATE_SETTING: 'UPDATE_SETTING',
  UPDATE_TEMPLATE: 'UPDATE_TEMPLATE',
  PUBLISH_QUESTION_SET: 'PUBLISH_QUESTION_SET',
  RESOLVE_ESCALATION: 'RESOLVE_ESCALATION',
  RETRY_JOB: 'RETRY_JOB',
  CONFIRM_MESSAGE: 'CONFIRM_MESSAGE',
} as const;
export type AuditActionType = (typeof AUDIT_ACTION_TYPES)[keyof typeof AUDIT_ACTION_TYPES];

// ── Engagement ───────────────────────────────────────────────────────────────
export const SESSION_TYPES = { CLASS: 'CLASS', MENTOR_SESSION: 'MENTOR_SESSION' } as const;
export type SessionType = (typeof SESSION_TYPES)[keyof typeof SESSION_TYPES];

export const ATTENDANCE_STATUSES = {
  SCHEDULED: 'SCHEDULED',
  ATTENDED: 'ATTENDED',
  MISSED: 'MISSED',
  CANCELLED: 'CANCELLED',
} as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[keyof typeof ATTENDANCE_STATUSES];
