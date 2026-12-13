import { Router } from 'express';
import { body, param, query } from 'express-validator';

import {
  EDITABLE_SETTING_KEYS,
  type AuditLogResponse,
  type EditableSettingKey,
  type SettingsResponse,
} from '@alcovia/shared/api-types.ts';
import { AUDIT_ACTION_TYPES } from '@alcovia/shared/statuses.ts';

import { requireStaff } from '#http/middlewares/require-staff.ts';
import { validate } from '#http/middlewares/validate.ts';

import { listAuditLog, listEditableSettings, updateSetting } from './settings-admin.service.ts';

/** Admin: live settings and the staff audit log. */
export const settingsAdminRouter = Router();

/** GET /api/admin/settings */
settingsAdminRouter.get('/admin/settings', requireStaff, async (_req, res) => {
  const body: SettingsResponse = { settings: await listEditableSettings() };
  res.json(body);
});

/** PUT /api/admin/settings/:key — { value }; checked against the setting's schema, audited. */
settingsAdminRouter.put(
  '/admin/settings/:key',
  requireStaff,
  param('key').isIn([...EDITABLE_SETTING_KEYS]),
  body('value').exists({ values: 'undefined' }),
  validate,
  async (req, res) => {
    res.json(await updateSetting(req.params.key as EditableSettingKey, req.body.value, req.staff!.id));
  }
);

/** GET /api/admin/audit-log */
settingsAdminRouter.get(
  '/admin/audit-log',
  requireStaff,
  query('staffId').optional({ values: 'falsy' }).isInt({ min: 1 }).toInt(),
  query('studentId').optional({ values: 'falsy' }).isInt({ min: 1 }).toInt(),
  query('actionType').optional({ values: 'falsy' }).isIn(Object.values(AUDIT_ACTION_TYPES)),
  validate,
  async (req, res) => {
    const body: AuditLogResponse = {
      entries: await listAuditLog({
        staffId: req.query.staffId ? Number(req.query.staffId) : undefined,
        studentId: req.query.studentId ? Number(req.query.studentId) : undefined,
        actionType: (req.query.actionType as string) || undefined,
      }),
    };
    res.json(body);
  }
);
