import { useAuth } from "../../hooks/useAuth";
import PageHeader from "../../components/ui/PageHeader";
import ProfileCard from "../../components/shared/ProfileCard";
import ChangeEmailCard from "../../components/shared/ChangeEmailCard";
import ChangePasswordCard from "../../components/shared/ChangePasswordCard";

export default function MyAccount() {
  const { session, profile } = useAuth();
  return (
    <div className="space-y-5">
      <PageHeader title="My Account" />
      <ProfileCard title="Administrator" rows={[["Name", profile?.full_name], ["Email", session?.user.email]]} />
      <ChangeEmailCard />
      <ChangePasswordCard />
    </div>
  );
}
