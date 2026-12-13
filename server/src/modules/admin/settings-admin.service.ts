import { QueryTypes } from 'sequelize';

import {
  EDITABLE_SETTING_KEYS,
  type AuditEntry,
  type EditableSettingKey,
  type SettingView,
} from '@alcovia/shared/api-types.ts';
import type { SettingKey } from '@alcovia/shared/settings.ts';
import { AUDIT_ACTION_TYPES } from '@alcovia/shared/statuses.ts';

import { badRequest } from '#core/errors.ts';
import { logger } from '#core/logger.ts';
import sequelize from '#database/index.ts';
import { StaffAuditLog, StaffUser, SystemSetting } from '#models/index.ts';
import { getSetting, setSetting } from '#modules/settings/settings.service.ts';

/**
 * The rules staff can change without a deploy (Eraser 08 — designed for
 * change). Each setting has ONE reader (its policy function), which reads the
 * table on every use, so a saved change applies to the very next job (A34).
 */

export async function listEditableSettings(): Promise<SettingView[]> {
  const rows = await SystemSetting.findAll({
    where: { setting_key: [...EDITABLE_SETTING_KEYS] },
    include: [{ model: StaffUser, as: 'updatedBy', attributes: ['name'] }],
  });
  const byKey = new Map(rows.map(row => [row.setting_key, row]));
  return Promise.all(
    EDITABLE_SETTING_KEYS.map(async key => {
      const row = byKey.get(key) as
        (InstanceType<typeof SystemSetting> & { updatedBy?: { name: string } | null }) | undefined;
      return {
        key,
        value: await getSetting(key as SettingKey),
        updatedAt: row?.updated_at ? row.updated_at.toISOString() : null,
        updatedBy: row?.updatedBy?.name ?? null,
      };
    })
  );
}

/**
 * Validate (zod schema per key — A33), save, and record old → new in the
 * audit log (A34), in one transaction. An invalid value is refused with the
 * reason, and nothing changes.
 */
export async function updateSetting(key: EditableSettingKey, value: unknown, staffId: number): Promise<SettingView> {
  await sequelize.transaction(async t => {
    let change;
    try {
      change = await setSetting(key as SettingKey, value, staffId, t);
    } catch (error) {
      throw badRequest((error as Error).message);
    }
    await StaffAuditLog.create(
      {
        performed_by_staff_id: staffId,
        student_id: null,
        action_type: AUDIT_ACTION_TYPES.UPDATE_SETTING,
        action_details: { key, oldValue: change.oldValue, newValue: change.newValue },
      },
      { transaction: t }
    );
  });
  logger.info('setting.updated', { key, staffId });
  return (await listEditableSettings()).find(setting => setting.key === key)!;
}

export async function listAuditLog(filter: {
  staffId?: number;
  actionType?: string;
  studentId?: number;
}): Promise<AuditEntry[]> {
  const conditions: string[] = [];
  const replacements: Record<string, unknown> = {};
  if (filter.staffId) {
    conditions.push('log.performed_by_staff_id = :staffId');
    replacements.staffId = filter.staffId;
  }
  if (filter.actionType) {
    conditions.push('log.action_type = :actionType');
    replacements.actionType = filter.actionType;
  }
  if (filter.studentId) {
    conditions.push('log.student_id = :studentId');
    replacements.studentId = filter.studentId;
  }
  const rows = await sequelize.query<{
    id: number;
    created_at: Date;
    staff_name: string | null;
    student_id: number | null;
    student_name: string | null;
    action_type: string;
    action_details: Record<string, unknown> | string;
  }>(
    `SELECT log.id, log.created_at, staff.name AS staff_name, log.student_id, student.name AS student_name,
            log.action_type, log.action_details
       FROM staff_audit_log AS log
       LEFT JOIN staff_users AS staff ON staff.id = log.performed_by_staff_id
       LEFT JOIN students AS student ON student.id = log.student_id
      ${conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY log.id DESC
      LIMIT 300`,
    { replacements, type: QueryTypes.SELECT }
  );
  return rows.map(row => ({
    id: row.id,
    at: new Date(row.created_at).toISOString(),
    staffName: row.staff_name,
    studentId: row.student_id,
    studentName: row.student_name,
    actionType: row.action_type,
    details: typeof row.action_details === 'string' ? JSON.parse(row.action_details) : row.action_details,
  }));
}
