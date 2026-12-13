import { Router } from 'express';

import type { StudentDetailResponse, StudentListResponse } from '@alcovia/shared/api-types.ts';
import type { Stage } from '@alcovia/shared/stages.ts';

import { requireStaff } from '#http/middlewares/require-staff.ts';
import { validate } from '#http/middlewares/validate.ts';

import { getStudentDetail, getStudentList } from './students.service.ts';
import { listStudentsRules, studentIdRules } from './students.validator.ts';

export const studentsRouter = Router();

/** GET /api/admin/students?stage=PARENT_FORM_PENDING — newest first. */
studentsRouter.get('/admin/students', requireStaff, ...listStudentsRules, validate, async (req, res) => {
  const body: StudentListResponse = {
    students: await getStudentList({ stage: req.query.stage as Stage | undefined }),
  };
  res.json(body);
});

/** GET /api/admin/students/:studentId — everything about one student. */
studentsRouter.get('/admin/students/:studentId', requireStaff, ...studentIdRules, validate, async (req, res) => {
  const body: StudentDetailResponse = { student: await getStudentDetail(Number(req.params.studentId)) };
  res.json(body);
});
