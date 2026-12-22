import ComputerVisionAttendanceScanner from '@/features/organizer/cv-attendance-scanner';
import { requireRoleOrRedirect } from '@/lib/auth-utils';

export const metadata = {
  title: 'CV Attendance Scanner | Eventra',
  description: 'Optical crowd headcount and venue density monitoring.',
};

export default async function AttendanceScannerPage() {
  await requireRoleOrRedirect(['organizer', 'admin']);
  return <ComputerVisionAttendanceScanner />;
}
