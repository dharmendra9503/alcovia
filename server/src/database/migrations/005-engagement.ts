import type { QueryInterface } from 'sequelize';

/**
 * Migration 005 — Engagement / Stage 6 (Eraser diagram 02.5)
 *
 * study_subjects, study_logs, study_log_entries, student_sessions.
 *
 * `study_logs.log_date` is a DATE in IST — the one value that is not UTC,
 * because a study day is the student's local calendar day (A47).
 */

const TABLE_OPTIONS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

const statements = [
  `CREATE TABLE study_subjects (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY study_subjects_name_unique (name)
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE study_logs (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id INT UNSIGNED NOT NULL,
    log_date DATE NOT NULL COMMENT 'IST calendar date',
    reflection_note TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY study_logs_student_date_unique (student_id, log_date),
    CONSTRAINT study_logs_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE study_log_entries (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    study_log_id INT UNSIGNED NOT NULL,
    study_subject_id INT UNSIGNED NOT NULL,
    topic VARCHAR(255) NOT NULL,
    minutes_spent INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY study_log_entries_log_subject_unique (study_log_id, study_subject_id),
    CONSTRAINT study_log_entries_log_fk FOREIGN KEY (study_log_id) REFERENCES study_logs (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT study_log_entries_subject_fk FOREIGN KEY (study_subject_id) REFERENCES study_subjects (id) ON DELETE RESTRICT ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE student_sessions (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id INT UNSIGNED NOT NULL,
    conducted_by_staff_id INT UNSIGNED NULL COMMENT 'Staff user with role MENTOR',
    session_type VARCHAR(20) NOT NULL COMMENT 'CLASS | MENTOR_SESSION',
    scheduled_at DATETIME NOT NULL,
    ends_at DATETIME NOT NULL,
    attendance_status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED' COMMENT 'SCHEDULED | ATTENDED | MISSED | CANCELLED',
    attendance_marked_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY student_sessions_status_time_idx (attendance_status, scheduled_at),
    KEY student_sessions_student_idx (student_id, scheduled_at),
    CONSTRAINT student_sessions_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT student_sessions_staff_fk FOREIGN KEY (conducted_by_staff_id) REFERENCES staff_users (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,
];

export async function up(queryInterface: QueryInterface): Promise<void> {
  for (const sql of statements) await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  for (const table of ['student_sessions', 'study_log_entries', 'study_logs', 'study_subjects']) {
    await queryInterface.sequelize.query(`DROP TABLE IF EXISTS \`${table}\``);
  }
}
