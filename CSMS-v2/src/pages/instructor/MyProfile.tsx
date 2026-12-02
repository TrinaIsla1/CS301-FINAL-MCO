// Shows instructor details and account security forms.
import { useInstructorRecord } from "../../hooks/useProfile";
import { useAuth } from "../../hooks/useAuth";
import PageHeader from "../../components/ui/PageHeader";
import ProfileCard from "../../components/shared/ProfileCard";
import Spinner from "../../components/ui/Spinner";
import ChangeEmailCard from "../../components/shared/ChangeEmailCard";
import ChangePasswordCard from "../../components/shared/ChangePasswordCard";

// Takes no props and returns the instructor profile page.
export default function MyProfile() {
  const { session } = useAuth();
  const { data: r, isLoading } = useInstructorRecord();
  if (isLoading) return <Spinner />;
  return (
    <div className="space-y-5">
      <PageHeader title="My Profile" />
      <ProfileCard title="Instructor" rows={[["Name", r?.full_name], ["Instructor code", r?.instructor_code], ["Department", r?.department], ["Email", session?.user.email]]} />
      <ChangeEmailCard />
      <ChangePasswordCard />
    </div>
  );
}
