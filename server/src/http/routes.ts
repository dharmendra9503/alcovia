import { Router } from 'express';

import { adminRouter } from '#modules/admin/admin.routes.ts';
import { settingsAdminRouter } from '#modules/admin/settings-admin.routes.ts';
import { staffActionsRouter } from '#modules/admin/staff-actions.routes.ts';
import { authRouter } from '#modules/auth/auth.routes.ts';
import { devToolsRouter } from '#modules/dev-tools/dev-tools.routes.ts';
import { engagementRouter } from '#modules/engagement/engagement.routes.ts';
import { enrollmentRouter } from '#modules/enrollment/enrollment.routes.ts';
import { notificationsRouter } from '#modules/notifications/notifications.routes.ts';
import { onboardingQuestionsRouter } from '#modules/onboarding-questions/onboarding-questions.routes.ts';
import { questionSetsRouter } from '#modules/onboarding-questions/question-sets.routes.ts';
import { parentFormRouter } from '#modules/parent-form/parent-form.routes.ts';
import { studentAppRouter } from '#modules/student-app/student-app.routes.ts';
import { studentsRouter } from '#modules/students/students.routes.ts';
import { systemRouter } from '#modules/system/system.routes.ts';

/**
 * Registers every module's router under /api.
 * Adding a module: create modules/<name>/<name>.routes.ts and mount it here.
 */
export const apiRouter = Router();

apiRouter.use(systemRouter);
apiRouter.use(authRouter);
apiRouter.use(enrollmentRouter);
apiRouter.use(studentsRouter);
apiRouter.use(adminRouter);
apiRouter.use(staffActionsRouter);
apiRouter.use(settingsAdminRouter);
apiRouter.use(notificationsRouter);
apiRouter.use(parentFormRouter);
apiRouter.use(studentAppRouter);
apiRouter.use(onboardingQuestionsRouter);
apiRouter.use(engagementRouter);
apiRouter.use(questionSetsRouter);
apiRouter.use(devToolsRouter);
