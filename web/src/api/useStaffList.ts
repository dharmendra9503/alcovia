import { useEffect, useState } from 'react';

import type { StaffListResponse } from '@alcovia/shared/api-types.ts';

import { api } from './client.ts';

/** Active staff (for CRO filters and reassigning). */
export function useStaffList(): StaffListResponse['staff'] {
  const [staff, setStaff] = useState<StaffListResponse['staff']>([]);
  useEffect(() => {
    api
      .get<StaffListResponse>('/admin/staff')
      .then(response => setStaff(response.staff))
      .catch(() => setStaff([]));
  }, []);
  return staff;
}
