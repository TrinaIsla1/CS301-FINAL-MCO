// Shows student and academic details with account security forms.
import { useStudentRecord } from "../../hooks/useProfile";
import { useAuth } from "../../hooks/useAuth";
import PageHeader from "../../components/ui/PageHeader";
import ProfileCard from "../../components/shared/ProfileCard";
import Spinner from "../../components/ui/Spinner";
import ChangeEmailCard from "../../components/shared/ChangeEmailCard";
import ChangePasswordCard from "../../components/shared/ChangePasswordCard";

// Takes no props and returns the student profile page.
export default function MyProfile() {
  const { session } = useAuth();
  const { data: r, isLoading } = useStudentRecord();
  if (isLoading) return <Spinner />;
  return (
    <div className="space-y-5">
      <PageHeader title="My Profile" subtitle="Academic information is set by the registrar and cannot be edited here." />
      <ProfileCard title="Student" rows={[["Name", r?.full_name], ["Student number", r?.student_number], ["Email", session?.user.email]]} />
      <ProfileCard title="Academic information" rows={[
        ["Program", r ? `${r.programs?.program_code} – ${r.programs?.program_name}` : null],
        ["Year level", r?.year_levels?.year_name], ["Section", r?.sections?.section_name]]} />
      <ChangeEmailCard />
      <ChangePasswordCard />
    </div>
  );
}
