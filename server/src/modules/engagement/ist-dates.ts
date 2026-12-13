import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

const IST = 'Asia/Kolkata';

/** The IST calendar date of a moment, "YYYY-MM-DD" (study days are local days — A47). */
export function istDate(moment: Date): string {
  return formatInTimeZone(moment, IST, 'yyyy-MM-dd');
}

/** The next moment it is `hourMinute` ("19:00") in IST, strictly after `moment`. */
export function nextIstTime(moment: Date, hourMinute: string): Date {
  let target = fromZonedTime(`${istDate(moment)}T${hourMinute}:00`, IST);
  if (target <= moment) target = new Date(target.getTime() + 86_400_000);
  return target;
}
