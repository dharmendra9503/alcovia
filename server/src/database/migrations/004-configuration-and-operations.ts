import type { QueryInterface } from 'sequelize';

/**
 * Migration 004 — Configuration and Operations (Eraser diagram 02.4)
 *
 * system_settings, notification_templates, notification_template_sms_details,
 * notification_template_whatsapp_details, notification_template_email_details,
 * cro_escalations, staff_audit_log,
 * plus the foreign key notifications.notification_template_id → notification_templates.
 */

const TABLE_OPTIONS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

const statements = [
  `CREATE TABLE system_settings (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    setting_key VARCHAR(80) NOT NULL COMMENT 'See shared/src/settings.ts',
    setting_value JSON NOT NULL COMMENT 'Validated per key in code before saving',
    updated_by_staff_id INT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY system_settings_key_unique (setting_key),
    CONSTRAINT system_settings_staff_fk FOREIGN KEY (updated_by_staff_id) REFERENCES staff_users (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE notification_templates (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    template_key VARCHAR(60) NOT NULL COMMENT 'See shared/src/statuses.ts TEMPLATE_KEYS',
    channel VARCHAR(20) NOT NULL COMMENT 'SMS | WHATSAPP | EMAIL',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    updated_by_staff_id INT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY notification_templates_key_channel_unique (template_key, channel),
    CONSTRAINT notification_templates_staff_fk FOREIGN KEY (updated_by_staff_id) REFERENCES staff_users (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE notification_template_sms_details (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    notification_template_id INT UNSIGNED NOT NULL,
    sender_id VARCHAR(20) NOT NULL,
    dlt_template_id VARCHAR(50) NOT NULL,
    message_text TEXT NOT NULL COMMENT 'With {{placeholders}}',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY notification_template_sms_details_template_unique (notification_template_id),
    CONSTRAINT notification_template_sms_details_template_fk FOREIGN KEY (notification_template_id) REFERENCES notification_templates (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE notification_template_whatsapp_details (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    notification_template_id INT UNSIGNED NOT NULL,
    whatsapp_template_name VARCHAR(100) NOT NULL COMMENT 'Name approved by Meta',
    template_language VARCHAR(10) NOT NULL,
    variable_mapping JSON NOT NULL COMMENT '{"1": "parent_name", "2": "form_link"}',
    preview_text TEXT NOT NULL COMMENT 'Approved template text with {{1}} slots, for previews and the outbox',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY notification_template_whatsapp_details_template_unique (notification_template_id),
    CONSTRAINT notification_template_whatsapp_details_template_fk FOREIGN KEY (notification_template_id) REFERENCES notification_templates (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE notification_template_email_details (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    notification_template_id INT UNSIGNED NOT NULL,
    from_address VARCHAR(191) NOT NULL,
    subject VARCHAR(255) NOT NULL COMMENT 'With {{placeholders}}',
    html_body MEDIUMTEXT NOT NULL,
    text_body TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY notification_template_email_details_template_unique (notification_template_id),
    CONSTRAINT notification_template_email_details_template_fk FOREIGN KEY (notification_template_id) REFERENCES notification_templates (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE cro_escalations (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id INT UNSIGNED NOT NULL,
    assigned_cro_id INT UNSIGNED NULL,
    resolved_by_staff_id INT UNSIGNED NULL COMMENT 'NULL while open',
    stage_at_escalation VARCHAR(40) NOT NULL,
    escalation_reason VARCHAR(40) NOT NULL COMMENT 'See shared/src/statuses.ts ESCALATION_REASONS',
    escalation_context JSON NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' COMMENT 'OPEN | RESOLVED',
    resolution_note TEXT NULL,
    resolved_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY cro_escalations_cro_status_idx (assigned_cro_id, status),
    KEY cro_escalations_student_reason_idx (student_id, escalation_reason, status),
    CONSTRAINT cro_escalations_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT cro_escalations_cro_fk FOREIGN KEY (assigned_cro_id) REFERENCES staff_users (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT cro_escalations_resolver_fk FOREIGN KEY (resolved_by_staff_id) REFERENCES staff_users (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `CREATE TABLE staff_audit_log (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    performed_by_staff_id INT UNSIGNED NULL,
    student_id INT UNSIGNED NULL COMMENT 'NULL for setting or template changes',
    action_type VARCHAR(40) NOT NULL COMMENT 'See shared/src/statuses.ts AUDIT_ACTION_TYPES',
    action_details JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY staff_audit_log_student_idx (student_id, created_at),
    KEY staff_audit_log_staff_idx (performed_by_staff_id, created_at),
    CONSTRAINT staff_audit_log_staff_fk FOREIGN KEY (performed_by_staff_id) REFERENCES staff_users (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT staff_audit_log_student_fk FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE CASCADE
  ) ${TABLE_OPTIONS}`,

  `ALTER TABLE notifications
    ADD CONSTRAINT notifications_template_fk FOREIGN KEY (notification_template_id)
    REFERENCES notification_templates (id) ON DELETE RESTRICT ON UPDATE CASCADE`,
];

const tablesInDropOrder = [
  'staff_audit_log',
  'cro_escalations',
  'notification_template_email_details',
  'notification_template_whatsapp_details',
  'notification_template_sms_details',
  'notification_templates',
  'system_settings',
];

export async function up(queryInterface: QueryInterface): Promise<void> {
  for (const sql of statements) await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query('ALTER TABLE notifications DROP FOREIGN KEY notifications_template_fk');
  for (const table of tablesInDropOrder) await queryInterface.sequelize.query(`DROP TABLE IF EXISTS \`${table}\``);
}
