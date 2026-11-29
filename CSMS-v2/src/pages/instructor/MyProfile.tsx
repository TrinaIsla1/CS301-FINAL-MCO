import { useInstructorRecord } from "../../hooks/useProfile";
import { useAuth } from "../../hooks/useAuth";
import PageHeader from "../../components/ui/PageHeader";
import ProfileCard from "../../components/shared/ProfileCard";
import Spinner from "../../components/ui/Spinner";

export default function MyProfile() {
  const { session } = useAuth();
  const { data: r, isLoading } = useInstructorRecord();
  if (isLoading) return <Spinner />;
  return (
    <div>
      <PageHeader title="My Profile" />
      <ProfileCard title="Instructor" rows={[["Name", r?.full_name], ["Instructor code", r?.instructor_code], ["Department", r?.department], ["Email", session?.user.email]]} />
    </div>
  );
}
