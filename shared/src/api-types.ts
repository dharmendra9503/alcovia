/**
 * Shapes of API requests and responses shared by server and web.
 * Every module adds its types here as it is built.
 */

/** Standard error body returned by the server's error handler. */
export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/** GET /api/health */
export interface HealthResponse {
  status: 'ok';
  database: 'connected';
  serverTimeUtc: string;
  /** clock.now() — differs from serverTimeUtc when the test clock is fast-forwarded. */
  appTimeUtc: string;
  appTimeIst: string;
  testMode: boolean;
}

// ── Staff login (modules/auth) ───────────────────────────────────────────────

/** POST /api/auth/login */
export interface LoginRequest {
  email: string;
  password: string;
}

/** The logged-in staff member, as the web app sees them. */
export interface StaffSummary {
  id: number;
  name: string;
  email: string;
  role: 'ADMIN' | 'CRO' | 'MENTOR';
}

/** POST /api/auth/login and GET /api/auth/me */
export interface SessionResponse {
  staff: StaffSummary;
}

// ── Enrollment (modules/enrollment) ──────────────────────────────────────────

/**
 * What happened to an enrollment request:
 * - CREATED: new student, onboarding started
 * - DUPLICATE_EVENT: this payment / trial request was already received (nothing done again)
 * - ALREADY_ENROLLED: same parent + same student name is already onboarding (event linked, nothing new)
 * - FAILED: the request could not be used (e.g. invalid phone); saved for staff to see
 */
export type EnrollmentOutcome = 'CREATED' | 'DUPLICATE_EVENT' | 'ALREADY_ENROLLED' | 'FAILED';

export interface EnrollmentResult {
  outcome: EnrollmentOutcome;
  enrollmentEventId: number | null;
  studentId: number | null;
  message: string;
}

/** POST /api/admin/trials */
export interface GrantTrialRequest {
  /** Created when the admin opens the form, so a double-click starts onboarding once. */
  trialRequestId: string;
  parentName: string;
  parentPhone: string;
  parentEmail?: string | null;
  studentName: string;
}

/** POST /api/dev/razorpay/payments (test mode only) */
export interface SimulatePaymentRequest {
  parentName: string;
  parentPhone: string;
  parentEmail?: string | null;
  studentName: string;
  /** Reuse an id to show duplicate protection. Generated when empty. */
  paymentId?: string | null;
  /** How many times the same webhook is delivered (1–3), to show idempotency. */
  deliveries?: number;
}

export interface SimulatePaymentResponse {
  paymentId: string;
  deliveries: Array<{ httpStatus: number; result: EnrollmentResult }>;
}

// ── Students (modules/students) ──────────────────────────────────────────────

export interface StudentListItem {
  id: number;
  name: string;
  currentStage: string;
  currentStageEnteredAt: string;
  isAutomationPaused: boolean;
  parentName: string;
  parentPhone: string | null;
  /** From the parent form; the student logs in to the app with it. */
  studentPhone: string | null;
  assignedCroId: number | null;
  assignedCroName: string | null;
  /** An OPEN CRO escalation exists — someone needs to act. */
  hasOpenEscalation: boolean;
  enrolledVia: string | null;
  createdAt: string;
}

/** GET /api/admin/students */
export interface StudentListResponse {
  students: StudentListItem[];
}

export interface StudentDetail {
  id: number;
  name: string;
  phone: string | null;
  currentStage: string;
  currentStageEnteredAt: string;
  isAutomationPaused: boolean;
  createdAt: string;
  /** Stage 3–4 progress: tapped the app link, first login (= app installed), last seen in the app. */
  app: { downloadedAt: string | null; firstLoginAt: string | null; lastActiveAt: string | null };
  parent: { id: number; name: string; phone: string | null; email: string | null };
  assignedCro: { id: number; name: string; email: string } | null;
  parentFormLink: { url: string; expiresAt: string; usedAt: string | null; isActive: boolean } | null;
  /** What the student answered in the app (stage 4). */
  onboarding: StudentOnboardingAnswers;
  /** Stage 6: study logs and streak (null until the student is ACTIVE). */
  engagement: StudentEngagement | null;
  /** What the parent filled in (fields are not fixed — A17), once submitted. */
  parentForm: { submittedAt: string; answers: Record<string, unknown> } | null;
  stageHistory: Array<{
    id: number;
    fromStage: string | null;
    toStage: string;
    reason: string;
    changedBy: string | null;
    createdAt: string;
  }>;
  scheduledJobs: Array<{
    id: number;
    jobType: string;
    /** What the job does, in plain words (shared/src/plain-words.ts). */
    description: string;
    status: string;
    runAt: string;
    expectedStudentStage: string | null;
    dedupeKey: string;
    payload: Record<string, unknown> | null;
    /** What happened on the last run (or why it waits), e.g. "Quiet hours: held until 08:12". */
    lastNote: string | null;
  }>;
  notifications: NotificationItem[];
  escalations: EscalationItem[];
  enrollmentEvents: Array<{
    id: number;
    source: string;
    sourceReferenceId: string;
    processingStatus: string;
    processingError: string | null;
    grantedBy: string | null;
    createdAt: string;
  }>;
}

/** GET /api/admin/students/:id */
export interface StudentDetailResponse {
  student: StudentDetail;
}

// ── Messages (modules/notifications) ─────────────────────────────────────────

export interface NotificationItem {
  id: number;
  studentId: number;
  studentName: string;
  recipientType: string;
  recipientAddress: string;
  channel: string;
  providerName: string;
  templateKey: string;
  deliveryStatus: string;
  attemptNumber: number;
  fallbackForNotificationId: number | null;
  failureReason: string | null;
  /** The exact text that was sent (WhatsApp / SMS text, or the email subject). */
  preview: string;
  sentAt: string | null;
  createdAt: string;
}

/** GET /api/admin/notifications */
export interface OutboxResponse {
  notifications: NotificationItem[];
}

export interface EscalationItem {
  id: number;
  reason: string;
  reasonLabel: string;
  status: string;
  stageAtEscalation: string;
  assignedCroName: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

// ── Demo tools (modules/dev-tools, test mode only) ───────────────────────────

/** GET/POST /api/dev/clock… */
export interface ClockState {
  offsetSeconds: number;
  appTimeUtc: string;
  appTimeIst: string;
  /** The soonest job waiting for ANY student (each student has their own schedule). */
  nextJob: {
    at: string;
    /** null for system jobs. */
    studentName: string | null;
    /** Plain words, e.g. "reminder 1 (Parent form pending)" or "message to parent: PARENT_FORM_LINK". */
    description: string;
  } | null;
}

export type MockFailureModeValue = 'none' | 'temporary' | 'permanent';
/** GET/PUT /api/dev/mock-failures */
export interface MockFailuresResponse {
  failures: Record<'WHATSAPP' | 'SMS' | 'EMAIL', MockFailureModeValue>;
}

// ── Parent form (modules/parent-form, public) ────────────────────────────────

/**
 * Where a form link stands when the parent opens it.
 * EXPIRED: a newer reminder carries a fresh link (A14). USED: already submitted (A14).
 */
export type ParentFormLinkState = 'OPEN' | 'EXPIRED' | 'USED' | 'NOT_FOUND';

/** GET /api/onboard/:token */
export interface ParentFormView {
  state: ParentFormLinkState;
  studentName: string | null;
  parentName: string | null;
  expiresAt: string | null;
}

/** The sample fields (A17); stored as JSON so they can change without a table change. */
export interface ParentFormAnswers {
  studentName: string;
  studentPhone: string;
  classGrade: string;
  schoolName: string;
  city: string;
  consent: boolean;
}

/** POST /api/onboard/:token */
export interface ParentFormSubmitResponse {
  state: 'SUBMITTED' | 'ALREADY_SUBMITTED';
  studentName: string;
}

// ── App download and student app (modules/student-app) ──────────────────────

/** GET /api/app-download/:studentId/:token — the landing page behind the app link. */
export interface AppDownloadView {
  valid: boolean;
  studentName: string | null;
}

/** POST /api/app-download/:studentId/:token — records the tap and returns where the APK is. */
export interface AppDownloadResponse {
  apkUrl: string;
}

/** POST /api/student-app/login — what the Alcovia app sends. */
export interface StudentAppLoginRequest {
  phone: string;
  /** One-time code sent by SMS (test mode: the demo code). */
  otp: string;
}

export interface StudentAppLoginResponse {
  /** Bearer token the app sends on later calls (onboarding questions — Phase 5). */
  token: string;
  isFirstLogin: boolean;
  student: { id: number; name: string; currentStage: string };
}

// ── Onboarding questions (modules/onboarding-questions) ──────────────────────

export interface OnboardingQuestionView {
  key: string;
  text: string;
  answerType: 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'TEXT' | 'NUMBER';
  options: string[] | null;
  /** Set when the student goes back to change an answer. */
  currentAnswer: string | number | string[] | null;
}

/** GET /api/student-app/onboarding and the reply to every answer. */
export interface OnboardingState {
  /** NOT_AVAILABLE: not in in-app onboarding (yet). COMPLETED: all questions done (student is ACTIVE). */
  status: 'IN_PROGRESS' | 'COMPLETED' | 'NOT_AVAILABLE';
  question: OnboardingQuestionView | null;
  /** Answered / shown so far. The total can change as answers open or close branches. */
  progress: { answered: number; total: number };
  /** The questions answered so far, in order (summary screen, and "back" to change one). */
  answered: Array<{ key: string; text: string; answer: string | number | string[] }>;
  questionSetVersion: number | null;
}

/** POST /api/student-app/onboarding/answers */
export interface SubmitAnswerRequest {
  questionKey: string;
  value: string | number | string[];
}

// ── Question sets (admin) ────────────────────────────────────────────────────

export interface QuestionSetSummary {
  id: number;
  name: string;
  versionNumber: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt: string | null;
  questionCount: number;
  /** Students who use this version (it was published when they started). */
  studentCount: number;
}

/** GET /api/admin/question-sets */
export interface QuestionSetListResponse {
  sets: QuestionSetSummary[];
}

/** GET /api/admin/question-sets/:id — and the reply to save / publish. */
export interface QuestionSetDetailResponse {
  set: QuestionSetSummary;
  questions: import('./question-rules.ts').QuestionDefinition[];
  /** From validateQuestionSet — must be empty to publish. */
  problems: string[];
}

/** PUT /api/admin/question-sets/:id (drafts only) */
export interface SaveQuestionSetRequest {
  name: string;
  questions: import('./question-rules.ts').QuestionDefinition[];
}

/** Student page: what the student answered in the app. */
export interface StudentOnboardingAnswers {
  questionSetVersion: number | null;
  answers: Array<{ key: string; text: string; answer: string | number | string[] }>;
}

// ── List filters (Students, Message outbox) ──────────────────────────────────

/** GET /api/admin/students query. Every field is optional; together they narrow the list. */
export interface StudentListFilters {
  /** Student or parent name, or any phone number. */
  q?: string;
  stage?: string;
  /** A CRO's id, or "none" for unassigned. */
  croId?: string;
  /** enrollment_sources.code, e.g. RAZORPAY or ADMIN_TRIAL. */
  source?: string;
  /** escalated = has an open escalation; paused = automation paused. */
  flag?: 'escalated' | 'paused';
}

/** GET /api/admin/notifications query. */
export interface OutboxFilters {
  /** Student name, or the phone / email it went to. */
  q?: string;
  croId?: string;
  channel?: string;
  /** A delivery status, or "problems" = FAILED, BOUNCED or UNCONFIRMED. */
  status?: string;
  recipientType?: string;
  templateKey?: string;
  /** today (IST) | 7d | all */
  period?: 'today' | '7d' | 'all';
}

/** GET /api/admin/staff — for "assigned CRO" dropdowns. */
export interface StaffListResponse {
  staff: Array<{ id: number; name: string; role: string }>;
}

// ── Admin overview (modules/admin) ───────────────────────────────────────────

export interface PipelineStage {
  stage: string;
  label: string;
  count: number;
  /** Still in this stage after more than a day (app time). Not counted for ACTIVE / CLOSED. */
  waitingOverADay: number;
  withOpenEscalation: number;
  paused: number;
  /** When the longest-waiting student entered this stage. */
  oldestEnteredAt: string | null;
}

/** GET /api/admin/pipeline */
export interface PipelineResponse {
  stages: PipelineStage[];
  totals: { students: number; enrolledToday: number; activeToday: number };
}

export interface AttentionItem {
  id: number;
  studentId: number | null;
  studentName: string | null;
  croName: string | null;
  title: string;
  detail: string | null;
  at: string;
  /** Escalations: still open after 24 hours. */
  isOverdue?: boolean;
}

/** GET /api/admin/attention — everything waiting for a person. */
export interface AttentionResponse {
  automationEnabled: boolean;
  escalations: AttentionItem[];
  failedJobs: AttentionItem[];
  unconfirmedMessages: AttentionItem[];
  failedEnrollments: AttentionItem[];
  total: number;
}

// ── Staff actions (modules/admin/staff-actions) ──────────────────────────────

/** Reply to every staff action: what happened, in plain words. */
export interface ActionResult {
  message: string;
}

// ── Settings and audit log (admin) ───────────────────────────────────────────

/** The settings staff can change in the admin panel (test-only settings live under Demo tools). */
export const EDITABLE_SETTING_KEYS = [
  'reminder_policy',
  'quiet_hours',
  'channel_order',
  'retry_delays_minutes',
  'parent_form_link_expiry_days',
  'study_nudge_policy',
  'is_automation_enabled',
] as const;
export type EditableSettingKey = (typeof EDITABLE_SETTING_KEYS)[number];

export interface SettingView {
  key: EditableSettingKey;
  value: unknown;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** GET /api/admin/settings */
export interface SettingsResponse {
  settings: SettingView[];
}

export interface AuditEntry {
  id: number;
  at: string;
  staffName: string | null;
  studentId: number | null;
  studentName: string | null;
  actionType: string;
  details: Record<string, unknown>;
}

/** GET /api/admin/audit-log?staffId=&actionType=&studentId= */
export interface AuditLogResponse {
  entries: AuditEntry[];
}

// ── Study logs (modules/engagement, stage 6) ─────────────────────────────────

export interface StudyLogDay {
  /** IST calendar date */
  date: string;
  minutes: number;
  subjects: string[];
}

/** GET /api/student-app/study-logs — what the app shows on "Log today's study". */
export interface StudyLogState {
  today: string;
  subjects: Array<{ id: number; name: string }>;
  todayLog: {
    entries: Array<{ subjectId: number; subjectName: string; topic: string; minutes: number }>;
    reflection: string | null;
  } | null;
  /** The last 7 days, oldest first (0 minutes = not logged). */
  recentDays: StudyLogDay[];
}

/** POST /api/student-app/study-logs/today */
export interface SaveStudyLogRequest {
  entries: Array<{ subjectId: number; topic: string; minutes: number }>;
  reflection?: string | null;
}

/** Student page (active students): study habit at a glance. */
export interface StudentEngagement {
  missedDaysInARow: number;
  lastLogDate: string | null;
  /** The last 14 days, oldest first. */
  recentDays: StudyLogDay[];
}
