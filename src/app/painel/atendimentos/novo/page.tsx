import { AttendanceScreen, type AttQuery } from '@/components/painel/attendance-screen';

export default async function Page({ searchParams }: { searchParams: Promise<AttQuery> }) {
  return <AttendanceScreen q={await searchParams} />;
}
