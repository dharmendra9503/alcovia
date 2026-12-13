import { Router } from 'express';

import type {
  StaffListResponse,
  StudentDetailResponse,
  StudentListFilters,
  StudentListResponse,
} from '@alcovia/shared/api-types.ts';
import type { Stage } from '@alcovia/shared/stages.ts';

import { requireStaff } from '#http/middlewares/require-staff.ts';
import { validate } from '#http/middlewares/validate.ts';

import { getStudentDetail, getStudentList, listActiveStaff } from './students.service.ts';
import { listStudentsRules, studentIdRules } from './students.validator.ts';

export const studentsRouter = Router();

/** GET /api/admin/students?q=&stage=&croId=&source=&flag= — newest first. */
studentsRouter.get('/admin/students', requireStaff, ...listStudentsRules, validate, async (req, res) => {
  const query = req.query as StudentListFilters;
  const body: StudentListResponse = {
    students: await getStudentList({
      q: query.q || undefined,
      stage: (query.stage || undefined) as Stage | undefined,
      croId: query.croId === 'none' ? 'none' : query.croId ? Number(query.croId) : undefined,
      sourceCode: query.source || undefined,
      flag: query.flag || undefined,
    }),
  };
  res.json(body);
});

/** GET /api/admin/staff — active staff, for the CRO filters and (re)assigning. */
studentsRouter.get('/admin/staff', requireStaff, async (_req, res) => {
  const body: StaffListResponse = { staff: await listActiveStaff() };
  res.json(body);
});

/** GET /api/admin/students/:studentId — everything about one student. */
studentsRouter.get('/admin/students/:studentId', requireStaff, ...studentIdRules, validate, async (req, res) => {
  const body: StudentDetailResponse = { student: await getStudentDetail(Number(req.params.studentId)) };
  res.json(body);
});
