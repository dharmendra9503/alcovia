import type { QueryInterface } from 'sequelize';

/**
 * Migration 003 — Onboarding Questions (Eraser diagram 02.3)
 *
 * onboarding_question_sets, onboarding_questions, onboarding_answers,
 * plus the foreign key students.onboarding_question_set_id → onboarding_question_sets.
 */

const TABLE_OPTIONS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

const statements = [
  `CREATE TABLE onboarding_question_sets (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    version_number INT UNSIGNED NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' COMMENT 'DRAFT | PUBLISHED | ARCHIVED',
    published_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY onboarding_question_sets_version_unique (version_number),
    KEY onboarding_question_sets_status_idx (status)
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE onboarding_questions (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    onboarding_question_set_id INT UNSIGNED NOT NULL,
    question_key VARCHAR(60) NOT NULL COMMENT 'Stable readable name; rules refer to questions by this',
    question_text VARCHAR(500) NOT NULL,
    answer_type VARCHAR(20) NOT NULL COMMENT 'SINGLE_CHOICE | MULTI_CHOICE | TEXT | NUMBER',
    answer_options JSON NULL,
    show_if_rule JSON NULL COMMENT 'NULL = always shown',
    display_order INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY onboarding_questions_set_key_unique (onboarding_question_set_id, question_key),
    KEY onboarding_questions_set_order_idx (onboarding_question_set_id, display_order),
    CONSTRAINT onboarding_questions_set_fk FOREIGN KEY (onboarding_question_set_id) REFERENCES onboarding_question_sets (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE onboarding_answers (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id INT UNSIGNED NOT NULL,
    onboarding_question_id INT UNSIGNED NOT NULL,
    answer_value JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY onboarding_answers_student_question_unique (student_id, onboarding_question_id),
    CONSTRAINT onboarding_answers_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT onboarding_answers_question_fk FOREIGN KEY (onboarding_question_id) REFERENCES onboarding_questions (id) ON DELETE RESTRICT ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `ALTER TABLE students
    ADD CONSTRAINT students_question_set_fk FOREIGN KEY (onboarding_question_set_id)
    REFERENCES onboarding_question_sets (id) ON DELETE RESTRICT ON UPDATE CASCADE`,
];

export async function up(queryInterface: QueryInterface): Promise<void> {
  for (const sql of statements) await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query('ALTER TABLE students DROP FOREIGN KEY students_question_set_fk');
  for (const table of ['onboarding_answers', 'onboarding_questions', 'onboarding_question_sets']) {
    await queryInterface.sequelize.query(`DROP TABLE IF EXISTS \`${table}\``);
  }
}
