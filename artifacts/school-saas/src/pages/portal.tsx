import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import Layout from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import PlatformDashboard from "./admin/dashboard";
import SchoolAdminDashboard from "./school/dashboard";
import TeacherDashboard from "./teacher/dashboard";
import StudentDashboard from "./student/dashboard";
import ParentDashboard from "./parent/dashboard";

export default function PortalRouter() {
  const { data: me, isLoading } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });

  if (isLoading) {
    return (
      <Layout>
        <Skeleton className="w-full h-64" />
      </Layout>
    );
  }

  if (!me) return null;

  const role = me.activeRole || (me.isPlatformOwner ? 'platform_owner' : null);

  return (
    <Layout>
      {role === 'platform_owner' && <PlatformDashboard />}
      {role === 'school_admin' && <SchoolAdminDashboard />}
      {role === 'teacher' && <TeacherDashboard />}
      {role === 'student' && <StudentDashboard />}
      {role === 'parent' && <ParentDashboard />}
    </Layout>
  );
}