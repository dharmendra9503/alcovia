import type { QueryInterface } from 'sequelize';

/**
 * Migration 001 — People and Enrollment (Eraser diagram 02.1)
 *
 * staff_users, parents, students, enrollment_sources, enrollment_events,
 * student_stage_history, parent_form_links, parent_form_submissions.
 *
 * Conventions used in every migration (see docs/CONVENTIONS.md):
 * - every table has `id INT UNSIGNED AUTO_INCREMENT` as primary key;
 * - fixed value lists are VARCHAR, validated in code (shared/src/statuses.ts),
 *   so adding a value never needs a migration;
 * - all DATETIME values are UTC; `created_at` / `updated_at` on every table,
 *   except append-only logs (`created_at` only).
 *
 * `students.onboarding_question_set_id` gets its foreign key in migration 003,
 * because that table is created there.
 */

const TABLE_OPTIONS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

const statements = [
  `CREATE TABLE staff_users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(191) NOT NULL,
    phone VARCHAR(20) NULL,
    role VARCHAR(20) NOT NULL COMMENT 'ADMIN | CRO | MENTOR',
    password_hash VARCHAR(255) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY staff_users_email_unique (email),
    KEY staff_users_role_active_idx (role, is_active)
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE parents (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NULL,
    email VARCHAR(191) NULL,
    phone_status VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN' COMMENT 'UNKNOWN | VALID | INVALID',
    email_status VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN' COMMENT 'UNKNOWN | VALID | BOUNCED',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY parents_phone_idx (phone),
    KEY parents_email_idx (email)
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE students (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    parent_id INT UNSIGNED NOT NULL,
    assigned_cro_id INT UNSIGNED NULL,
    onboarding_question_set_id INT UNSIGNED NULL COMMENT 'Fixed at first login (FK added in migration 003)',
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NULL,
    current_stage VARCHAR(40) NOT NULL COMMENT 'See shared/src/stages.ts',
    current_stage_entered_at DATETIME NOT NULL,
    is_automation_paused TINYINT(1) NOT NULL DEFAULT 0,
    app_downloaded_at DATETIME NULL,
    first_login_at DATETIME NULL,
    onboarding_completed_at DATETIME NULL,
    last_active_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY students_stage_idx (current_stage, current_stage_entered_at),
    KEY students_cro_idx (assigned_cro_id),
    KEY students_parent_idx (parent_id),
    CONSTRAINT students_parent_fk FOREIGN KEY (parent_id) REFERENCES parents (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT students_cro_fk FOREIGN KEY (assigned_cro_id) REFERENCES staff_users (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE enrollment_sources (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(40) NOT NULL COMMENT 'RAZORPAY | ADMIN_TRIAL | …',
    display_name VARCHAR(100) NOT NULL,
    source_type VARCHAR(20) NOT NULL COMMENT 'PAYMENT | TRIAL',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY enrollment_sources_code_unique (code)
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE enrollment_events (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    enrollment_source_id INT UNSIGNED NOT NULL,
    source_reference_id VARCHAR(100) NOT NULL COMMENT 'Payment ID from the gateway, or the trial request ID',
    student_id INT UNSIGNED NULL COMMENT 'Set when processed',
    granted_by_staff_id INT UNSIGNED NULL COMMENT 'Trials only',
    raw_payload JSON NOT NULL,
    processing_status VARCHAR(20) NOT NULL DEFAULT 'RECEIVED' COMMENT 'RECEIVED | PROCESSED | IGNORED | FAILED',
    processing_error TEXT NULL,
    processed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY enrollment_events_source_reference_unique (enrollment_source_id, source_reference_id),
    KEY enrollment_events_status_idx (processing_status, created_at),
    KEY enrollment_events_student_idx (student_id),
    CONSTRAINT enrollment_events_source_fk FOREIGN KEY (enrollment_source_id) REFERENCES enrollment_sources (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT enrollment_events_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT enrollment_events_staff_fk FOREIGN KEY (granted_by_staff_id) REFERENCES staff_users (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE student_stage_history (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id INT UNSIGNED NOT NULL,
    from_stage VARCHAR(40) NULL COMMENT 'NULL for the first stage',
    to_stage VARCHAR(40) NOT NULL,
    change_reason VARCHAR(255) NOT NULL,
    changed_by_staff_id INT UNSIGNED NULL COMMENT 'NULL = system',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY student_stage_history_student_idx (student_id, created_at),
    CONSTRAINT student_stage_history_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT student_stage_history_staff_fk FOREIGN KEY (changed_by_staff_id) REFERENCES staff_users (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE parent_form_links (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id INT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL COMMENT 'SHA-256 of the secret token; the token itself is never stored',
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    revoked_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY parent_form_links_token_hash_unique (token_hash),
    KEY parent_form_links_student_idx (student_id),
    CONSTRAINT parent_form_links_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE parent_form_submissions (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id INT UNSIGNED NOT NULL,
    parent_form_link_id INT UNSIGNED NOT NULL,
    form_answers JSON NOT NULL COMMENT 'Fields are not fixed yet (A17)',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY parent_form_submissions_student_unique (student_id),
    UNIQUE KEY parent_form_submissions_link_unique (parent_form_link_id),
    CONSTRAINT parent_form_submissions_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT parent_form_submissions_link_fk FOREIGN KEY (parent_form_link_id) REFERENCES parent_form_links (id) ON DELETE RESTRICT ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,
];

const tablesInDropOrder = [
  'parent_form_submissions',
  'parent_form_links',
  'student_stage_history',
  'enrollment_events',
  'enrollment_sources',
  'students',
  'parents',
  'staff_users',
];

export async function up(queryInterface: QueryInterface): Promise<void> {
  for (const sql of statements) await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  for (const table of tablesInDropOrder) await queryInterface.sequelize.query(`DROP TABLE IF EXISTS \`${table}\``);
}
