import type { QueryInterface } from 'sequelize';

/**
 * Migration 002 — Scheduling and Notifications (Eraser diagram 02.2)
 *
 * scheduled_jobs, notifications, notification_sms_details,
 * notification_whatsapp_details, notification_email_details,
 * notification_status_events.
 *
 * `notifications.notification_template_id` gets its foreign key in migration
 * 004, because `notification_templates` is created there.
 */

const TABLE_OPTIONS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

const statements = [
  `CREATE TABLE scheduled_jobs (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id INT UNSIGNED NULL COMMENT 'NULL for system jobs (e.g. payment reconciliation)',
    job_type VARCHAR(40) NOT NULL COMMENT 'See shared/src/statuses.ts JOB_TYPES',
    expected_student_stage VARCHAR(40) NULL COMMENT 'Skip the job if the student is no longer in this stage',
    dedupe_key VARCHAR(191) NOT NULL,
    run_at DATETIME NOT NULL COMMENT 'UTC, quiet hours already applied',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING | RUNNING | DONE | CANCELLED | FAILED',
    attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
    max_attempts INT UNSIGNED NOT NULL DEFAULT 3,
    locked_until DATETIME NULL,
    locked_by_worker_id VARCHAR(100) NULL,
    job_payload JSON NULL,
    last_error TEXT NULL,
    completed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY scheduled_jobs_dedupe_key_unique (dedupe_key),
    KEY scheduled_jobs_status_run_at_idx (status, run_at),
    KEY scheduled_jobs_student_idx (student_id, status),
    CONSTRAINT scheduled_jobs_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE notifications (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id INT UNSIGNED NOT NULL,
    scheduled_job_id INT UNSIGNED NULL COMMENT 'NULL for a manual resend',
    notification_template_id INT UNSIGNED NOT NULL COMMENT 'FK added in migration 004',
    fallback_for_notification_id INT UNSIGNED NULL,
    recipient_type VARCHAR(20) NOT NULL COMMENT 'PARENT | STUDENT | CRO',
    recipient_address VARCHAR(191) NOT NULL,
    channel VARCHAR(20) NOT NULL COMMENT 'SMS | WHATSAPP | EMAIL',
    provider_name VARCHAR(30) NOT NULL COMMENT 'MSG91 | WHATSAPP_CLOUD | SES',
    idempotency_key VARCHAR(191) NOT NULL,
    delivery_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING | SENDING | ACCEPTED | DELIVERED | READ | FAILED | BOUNCED | UNCONFIRMED',
    provider_message_id VARCHAR(191) NULL,
    attempt_number INT UNSIGNED NOT NULL DEFAULT 1,
    failure_reason TEXT NULL,
    sent_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY notifications_idempotency_key_unique (idempotency_key),
    UNIQUE KEY notifications_provider_message_id_unique (provider_message_id),
    KEY notifications_student_idx (student_id, created_at),
    KEY notifications_status_idx (delivery_status, updated_at),
    KEY notifications_job_idx (scheduled_job_id),
    CONSTRAINT notifications_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT notifications_job_fk FOREIGN KEY (scheduled_job_id) REFERENCES scheduled_jobs (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT notifications_fallback_fk FOREIGN KEY (fallback_for_notification_id) REFERENCES notifications (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE notification_sms_details (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    notification_id INT UNSIGNED NOT NULL,
    sender_id VARCHAR(20) NOT NULL,
    dlt_template_id VARCHAR(50) NOT NULL,
    message_text TEXT NOT NULL,
    sms_part_count INT UNSIGNED NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY notification_sms_details_notification_unique (notification_id),
    CONSTRAINT notification_sms_details_notification_fk FOREIGN KEY (notification_id) REFERENCES notifications (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE notification_whatsapp_details (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    notification_id INT UNSIGNED NOT NULL,
    whatsapp_template_name VARCHAR(100) NOT NULL,
    template_language VARCHAR(10) NOT NULL,
    template_variables JSON NOT NULL,
    rendered_text TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY notification_whatsapp_details_notification_unique (notification_id),
    CONSTRAINT notification_whatsapp_details_notification_fk FOREIGN KEY (notification_id) REFERENCES notifications (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE notification_email_details (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    notification_id INT UNSIGNED NOT NULL,
    from_address VARCHAR(191) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    html_body MEDIUMTEXT NOT NULL,
    text_body TEXT NOT NULL,
    bounce_type VARCHAR(20) NULL COMMENT 'PERMANENT | TRANSIENT',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY notification_email_details_notification_unique (notification_id),
    CONSTRAINT notification_email_details_notification_fk FOREIGN KEY (notification_id) REFERENCES notifications (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE notification_status_events (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    notification_id INT UNSIGNED NOT NULL,
    provider_event_id VARCHAR(191) NOT NULL,
    delivery_status VARCHAR(20) NOT NULL,
    raw_payload JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY notification_status_events_provider_event_unique (provider_event_id),
    KEY notification_status_events_notification_idx (notification_id, created_at),
    CONSTRAINT notification_status_events_notification_fk FOREIGN KEY (notification_id) REFERENCES notifications (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,
];

const tablesInDropOrder = [
  'notification_status_events',
  'notification_email_details',
  'notification_whatsapp_details',
  'notification_sms_details',
  'notifications',
  'scheduled_jobs',
];

export async function up(queryInterface: QueryInterface): Promise<void> {
  for (const sql of statements) await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  for (const table of tablesInDropOrder) await queryInterface.sequelize.query(`DROP TABLE IF EXISTS \`${table}\``);
}
