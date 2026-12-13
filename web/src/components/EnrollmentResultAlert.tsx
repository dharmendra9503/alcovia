import { Link } from 'react-router-dom';

import type { EnrollmentResult } from '@alcovia/shared/api-types.ts';

import { Alert } from './ui/index.ts';

const TITLES: Record<EnrollmentResult['outcome'], string> = {
  CREATED: 'Onboarding started',
  DUPLICATE_EVENT: 'Already received — nothing done again',
  ALREADY_ENROLLED: 'Student is already onboarding',
  FAILED: 'Saved, but onboarding could not start',
};

const TONES = { CREATED: 'success', DUPLICATE_EVENT: 'info', ALREADY_ENROLLED: 'warning', FAILED: 'danger' } as const;

/** Explains what the server did with a payment or trial request. */
export function EnrollmentResultAlert({ result }: { result: EnrollmentResult }) {
  return (
    <Alert tone={TONES[result.outcome]} title={TITLES[result.outcome]}>
      <p>{result.message}</p>
      {result.studentId && (
        <Link to={`/admin/students/${result.studentId}`} className="mt-1 inline-block font-medium underline">
          Open student #{result.studentId}
        </Link>
      )}
    </Alert>
  );
}
