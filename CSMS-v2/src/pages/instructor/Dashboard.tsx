// Shows the instructor's weekly class count and today's classes.
import { useMySchedule } from '../../hooks/useSchedule'
import { useAuth } from '../../hooks/useAuth'
import PageHeader from '../../components/ui/PageHeader'
import Spinner from '../../components/ui/Spinner'
import TodayClasses from '../../components/shared/TodayClasses'

// Takes no props and returns the instructor dashboard.
export default function Dashboard() {
  const { profile } = useAuth()
  const sched = useMySchedule()
  if (sched.isLoading) return <Spinner />
  const rows = sched.data ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${profile?.full_name || 'instructor'}`}
        subtitle={`${rows.length} weekly class meeting(s) this semester`}
      />
      <TodayClasses rows={rows} role="instructor" />
    </div>
  )
}
