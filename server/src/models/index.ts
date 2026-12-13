/**
 * All 28 models and every association, in one place.
 *
 * Import models from here (`#models/index.ts`), not from their own files, so the
 * associations are always set up before a query runs.
 *
 * Alias names say the role, the same way the foreign key columns do
 * (e.g. student.assignedCro, notification.fallbackFor).
 */
import CroEscalation from './CroEscalation.ts';
import EnrollmentEvent from './EnrollmentEvent.ts';
import EnrollmentSource from './EnrollmentSource.ts';
import Notification from './Notification.ts';
import NotificationEmailDetail from './NotificationEmailDetail.ts';
import NotificationSmsDetail from './NotificationSmsDetail.ts';
import NotificationStatusEvent from './NotificationStatusEvent.ts';
import NotificationTemplate from './NotificationTemplate.ts';
import NotificationTemplateEmailDetail from './NotificationTemplateEmailDetail.ts';
import NotificationTemplateSmsDetail from './NotificationTemplateSmsDetail.ts';
import NotificationTemplateWhatsappDetail from './NotificationTemplateWhatsappDetail.ts';
import NotificationWhatsappDetail from './NotificationWhatsappDetail.ts';
import OnboardingAnswer from './OnboardingAnswer.ts';
import OnboardingQuestion from './OnboardingQuestion.ts';
import OnboardingQuestionSet from './OnboardingQuestionSet.ts';
import Parent from './Parent.ts';
import ParentFormLink from './ParentFormLink.ts';
import ParentFormSubmission from './ParentFormSubmission.ts';
import ScheduledJob from './ScheduledJob.ts';
import StaffAuditLog from './StaffAuditLog.ts';
import StaffUser from './StaffUser.ts';
import Student from './Student.ts';
import StudentSession from './StudentSession.ts';
import StudentStageHistory from './StudentStageHistory.ts';
import StudyLog from './StudyLog.ts';
import StudyLogEntry from './StudyLogEntry.ts';
import StudySubject from './StudySubject.ts';
import SystemSetting from './SystemSetting.ts';

// ── 02.1 People and Enrollment ───────────────────────────────────────────────
Parent.hasMany(Student, { foreignKey: 'parent_id', as: 'students' });
Student.belongsTo(Parent, { foreignKey: 'parent_id', as: 'parent' });

StaffUser.hasMany(Student, { foreignKey: 'assigned_cro_id', as: 'assignedStudents' });
Student.belongsTo(StaffUser, { foreignKey: 'assigned_cro_id', as: 'assignedCro' });

EnrollmentSource.hasMany(EnrollmentEvent, { foreignKey: 'enrollment_source_id', as: 'events' });
EnrollmentEvent.belongsTo(EnrollmentSource, { foreignKey: 'enrollment_source_id', as: 'source' });
EnrollmentEvent.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });
EnrollmentEvent.belongsTo(StaffUser, { foreignKey: 'granted_by_staff_id', as: 'grantedBy' });
Student.hasMany(EnrollmentEvent, { foreignKey: 'student_id', as: 'enrollmentEvents' });

Student.hasMany(StudentStageHistory, { foreignKey: 'student_id', as: 'stageHistory' });
StudentStageHistory.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });
StudentStageHistory.belongsTo(StaffUser, { foreignKey: 'changed_by_staff_id', as: 'changedBy' });

Student.hasMany(ParentFormLink, { foreignKey: 'student_id', as: 'parentFormLinks' });
ParentFormLink.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });

Student.hasOne(ParentFormSubmission, { foreignKey: 'student_id', as: 'parentFormSubmission' });
ParentFormSubmission.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });
ParentFormSubmission.belongsTo(ParentFormLink, { foreignKey: 'parent_form_link_id', as: 'parentFormLink' });

// ── 02.2 Scheduling and Notifications ────────────────────────────────────────
Student.hasMany(ScheduledJob, { foreignKey: 'student_id', as: 'scheduledJobs' });
ScheduledJob.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });

Student.hasMany(Notification, { foreignKey: 'student_id', as: 'notifications' });
Notification.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });
Notification.belongsTo(ScheduledJob, { foreignKey: 'scheduled_job_id', as: 'scheduledJob' });
Notification.belongsTo(NotificationTemplate, { foreignKey: 'notification_template_id', as: 'template' });
Notification.belongsTo(Notification, { foreignKey: 'fallback_for_notification_id', as: 'fallbackFor' });

Notification.hasOne(NotificationSmsDetail, { foreignKey: 'notification_id', as: 'smsDetail' });
Notification.hasOne(NotificationWhatsappDetail, { foreignKey: 'notification_id', as: 'whatsappDetail' });
Notification.hasOne(NotificationEmailDetail, { foreignKey: 'notification_id', as: 'emailDetail' });
NotificationSmsDetail.belongsTo(Notification, { foreignKey: 'notification_id', as: 'notification' });
NotificationWhatsappDetail.belongsTo(Notification, { foreignKey: 'notification_id', as: 'notification' });
NotificationEmailDetail.belongsTo(Notification, { foreignKey: 'notification_id', as: 'notification' });

Notification.hasMany(NotificationStatusEvent, { foreignKey: 'notification_id', as: 'statusEvents' });
NotificationStatusEvent.belongsTo(Notification, { foreignKey: 'notification_id', as: 'notification' });

// ── 02.3 Onboarding Questions ────────────────────────────────────────────────
OnboardingQuestionSet.hasMany(OnboardingQuestion, { foreignKey: 'onboarding_question_set_id', as: 'questions' });
OnboardingQuestion.belongsTo(OnboardingQuestionSet, { foreignKey: 'onboarding_question_set_id', as: 'questionSet' });
Student.belongsTo(OnboardingQuestionSet, { foreignKey: 'onboarding_question_set_id', as: 'questionSet' });

Student.hasMany(OnboardingAnswer, { foreignKey: 'student_id', as: 'onboardingAnswers' });
OnboardingAnswer.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });
OnboardingAnswer.belongsTo(OnboardingQuestion, { foreignKey: 'onboarding_question_id', as: 'question' });

// ── 02.4 Configuration and Operations ────────────────────────────────────────
SystemSetting.belongsTo(StaffUser, { foreignKey: 'updated_by_staff_id', as: 'updatedBy' });
NotificationTemplate.belongsTo(StaffUser, { foreignKey: 'updated_by_staff_id', as: 'updatedBy' });

NotificationTemplate.hasOne(NotificationTemplateSmsDetail, { foreignKey: 'notification_template_id', as: 'smsDetail' });
NotificationTemplate.hasOne(NotificationTemplateWhatsappDetail, {
  foreignKey: 'notification_template_id',
  as: 'whatsappDetail',
});
NotificationTemplate.hasOne(NotificationTemplateEmailDetail, {
  foreignKey: 'notification_template_id',
  as: 'emailDetail',
});

Student.hasMany(CroEscalation, { foreignKey: 'student_id', as: 'escalations' });
CroEscalation.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });
CroEscalation.belongsTo(StaffUser, { foreignKey: 'assigned_cro_id', as: 'assignedCro' });
CroEscalation.belongsTo(StaffUser, { foreignKey: 'resolved_by_staff_id', as: 'resolvedBy' });

StaffAuditLog.belongsTo(StaffUser, { foreignKey: 'performed_by_staff_id', as: 'performedBy' });
StaffAuditLog.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });

// ── 02.5 Engagement ──────────────────────────────────────────────────────────
Student.hasMany(StudyLog, { foreignKey: 'student_id', as: 'studyLogs' });
StudyLog.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });
StudyLog.hasMany(StudyLogEntry, { foreignKey: 'study_log_id', as: 'entries' });
StudyLogEntry.belongsTo(StudyLog, { foreignKey: 'study_log_id', as: 'studyLog' });
StudyLogEntry.belongsTo(StudySubject, { foreignKey: 'study_subject_id', as: 'subject' });

Student.hasMany(StudentSession, { foreignKey: 'student_id', as: 'sessions' });
StudentSession.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });
StudentSession.belongsTo(StaffUser, { foreignKey: 'conducted_by_staff_id', as: 'conductedBy' });

export {
  CroEscalation,
  EnrollmentEvent,
  EnrollmentSource,
  Notification,
  NotificationEmailDetail,
  NotificationSmsDetail,
  NotificationStatusEvent,
  NotificationTemplate,
  NotificationTemplateEmailDetail,
  NotificationTemplateSmsDetail,
  NotificationTemplateWhatsappDetail,
  NotificationWhatsappDetail,
  OnboardingAnswer,
  OnboardingQuestion,
  OnboardingQuestionSet,
  Parent,
  ParentFormLink,
  ParentFormSubmission,
  ScheduledJob,
  StaffAuditLog,
  StaffUser,
  Student,
  StudentSession,
  StudentStageHistory,
  StudyLog,
  StudyLogEntry,
  StudySubject,
  SystemSetting,
};
