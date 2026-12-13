import { StaffUser } from '#models/index.ts';

/** Database access for staff login. */
export function findActiveStaffByEmail(email: string) {
  return StaffUser.findOne({ where: { email, is_active: true } });
}

export function findActiveStaffById(id: number) {
  return StaffUser.findOne({ where: { id, is_active: true } });
}
