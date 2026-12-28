import { ArrowRight, Calendar, FileDown, PhoneCall, Plus } from 'lucide-react';
import { formatDate, isOverdue } from '../../lib/utils';
import type { CrmSnapshot, NavSection } from '../../types/crm';
import { StatusText } from '../ui/FormControls';

interface DashboardViewProps {
  data: CrmSnapshot;
  onNavigate: (section: NavSection) => void;
  onOpenAddStudent: () => void;
  onOpenAddCourse: () => void;
  onExportStudentsCsv: () => void;
  onFilterStudentsByCourse: (courseId: string) => void;
}

export function DashboardView({
  data,
  onNavigate,
  onOpenAddStudent,
  onOpenAddCourse,
  onExportStudentsCsv,
  onFilterStudentsByCourse,
}: DashboardViewProps) {
  const totalStudents = data.students.length;
  const placedStudents = data.students.filter((s) => s.placementStatus === 'Placed').length;
  const placementRate =
    totalStudents > 0 ? Math.round((placedStudents / totalStudents) * 100) : 0;
  const activeCourses = data.courses.filter((c) => c.status === 'Active');
  const openVacancies = data.vacancies.filter((v) => v.status === 'Open');
  const totalOpenings = openVacancies.reduce((sum, v) => sum + v.openings, 0);
  const upcomingInterviews = data.interviews
    .filter((i) => i.attendance === 'Scheduled' || i.result === 'Pending')
    .sort((a, b) => a.interviewDate.localeCompare(b.interviewDate));
  const pendingFollowUps = data.followUps
    .filter((f) => f.responseStatus !== 'Completed')
    .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));

  const studentMap = new Map(data.students.map((s) => [s.id, s]));
  const companyMap = new Map(data.companies.map((c) => [c.id, c]));

  const courseBreakdown = data.courses.map((course) => {
    const enrolled = data.students.filter((s) => s.courseIds.includes(course.id));
    const placed = enrolled.filter((s) => s.placementStatus === 'Placed').length;
    const rate = enrolled.length > 0 ? Math.round((placed / enrolled.length) * 100) : 0;
    return {
      course,
      enrolledCount: enrolled.length,
      placedCount: placed,
      rate,
    };
  });

  const kpis = [
    {
      label: 'Total Students',
      value: totalStudents,
      detail: `${data.students.filter((s) => s.placementStatus === 'Ready').length} ready for drives`,
      onClick: () => onNavigate('students'),
    },
    {
      label: 'Placed Students',
      value: placedStudents,
      detail: `${placementRate}% placement rate`,
      onClick: () => onNavigate('reports'),
    },
    {
      label: 'Active Courses',
      value: activeCourses.length,
      detail: `${data.courses.length} total courses`,
      onClick: () => onNavigate('courses'),
    },
    {
      label: 'Open Vacancies',
      value: openVacancies.length,
      detail: `${totalOpenings} total openings`,
      onClick: () => onNavigate('vacancies'),
    },
    {
      label: 'Scheduled Interviews',
      value: upcomingInterviews.length,
      detail: `${data.resumeShares.length} resumes shared`,
      onClick: () => onNavigate('interviews'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Strip — Flat white panel with crisp hairline dividers */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-200 rounded-lg border border-slate-200 bg-white overflow-hidden">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={kpi.onClick}
            className="flex flex-col items-start justify-between p-5 text-left transition-colors hover:bg-slate-50"
          >
            <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
            <span className="mt-2 text-2xl sm:text-3xl font-bold text-[#0F1E3A] font-mono tabular-nums tracking-tight">
              {kpi.value}
            </span>
            <span className="mt-1.5 text-xs text-slate-500 tabular-nums">{kpi.detail}</span>
          </button>
        ))}
      </section>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Course-wise Enrollment & Placement Breakdown */}
        <section className="lg:col-span-2 rounded-lg border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F1E3A]">
                Course Enrollment & Placements
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live breakdown generated directly from your Courses module
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenAddCourse}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Course
              </button>
              <button
                type="button"
                onClick={() => onNavigate('courses')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F1E3A] hover:text-[#DC2626] transition-colors whitespace-nowrap"
              >
                Manage
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto crm-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Course</th>
                  <th className="px-4 py-3 text-right">Enrolled</th>
                  <th className="px-4 py-3 text-right">Placed</th>
                  <th className="px-4 py-3 w-44">Placement Rate</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {courseBreakdown.map(({ course, enrolledCount, placedCount, rate }) => (
                  <tr
                    key={course.id}
                    onClick={() => onFilterStudentsByCourse(course.id)}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium text-[#0F1E3A]">{course.name}</div>
                      <div className="text-xs text-slate-500">
                        {course.category} · {course.duration}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {enrolledCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      {placedCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#0F1E3A]"
                            style={{ width: `${rate}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-xs font-mono tabular-nums text-slate-600">
                          {rate}%
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <StatusText status={course.status} />
                    </td>
                  </tr>
                ))}
                {courseBreakdown.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                      No courses created yet. Add your first course to begin tracking enrollments.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Quick Actions */}
        <section className="rounded-lg border border-slate-200 bg-white flex flex-col">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-[#0F1E3A]">Quick Actions</h2>
            <p className="text-xs text-slate-500 mt-0.5">Common placement operations</p>
          </div>
          <div className="p-5 flex flex-col gap-2.5 flex-1">
            <button
              type="button"
              onClick={onOpenAddStudent}
              className="flex items-center justify-between rounded-md bg-[#DC2626] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#B91C1C] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Add New Student
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenAddCourse}
              className="flex items-center justify-between rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#0F1E3A] hover:bg-slate-50 transition-colors"
            >
              <span>Add Training Course</span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('vacancies')}
              className="flex items-center justify-between rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#0F1E3A] hover:bg-slate-50 transition-colors"
            >
              <span>Post Job Vacancy</span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('resumes')}
              className="flex items-center justify-between rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#0F1E3A] hover:bg-slate-50 transition-colors"
            >
              <span>Share Student Resume</span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={onExportStudentsCsv}
              className="flex items-center justify-between rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors mt-auto"
            >
              <span className="inline-flex items-center gap-2">
                <FileDown className="h-4 w-4 text-slate-500" />
                Export Students CSV
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Upcoming Interviews & Pending HR Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-[#0F1E3A] flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-500" />
              Upcoming Interviews
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('interviews')}
              className="text-xs font-semibold text-[#0F1E3A] hover:text-[#DC2626] transition-colors whitespace-nowrap"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {upcomingInterviews.slice(0, 5).map((interview) => {
              const student = studentMap.get(interview.studentId);
              const company = companyMap.get(interview.companyId);
              return (
                <div key={interview.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0F1E3A] truncate">
                      {student?.fullName ?? 'Unknown Student'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      {company?.name ?? 'Unknown Company'} · {interview.jobPosition}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono tabular-nums font-medium text-slate-800">
                      {formatDate(interview.interviewDate)} · {interview.interviewTime}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{interview.mode}</div>
                  </div>
                </div>
              );
            })}
            {upcomingInterviews.length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                No upcoming interviews scheduled.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-[#0F1E3A] flex items-center gap-2">
              <PhoneCall className="h-4 w-4 text-slate-500" />
              Pending HR Follow-ups
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('followups')}
              className="text-xs font-semibold text-[#0F1E3A] hover:text-[#DC2626] transition-colors whitespace-nowrap"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingFollowUps.slice(0, 5).map((followUp) => {
              const company = companyMap.get(followUp.companyId);
              const overdue = isOverdue(followUp.nextFollowUpDate);
              return (
                <div key={followUp.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0F1E3A] truncate">
                      {company?.name ?? 'Unknown Company'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      {followUp.contactPerson} · {followUp.responseStatus}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-xs font-mono tabular-nums font-semibold ${
                        overdue ? 'text-[#DC2626]' : 'text-slate-700'
                      }`}
                    >
                      {formatDate(followUp.nextFollowUpDate)}
                    </div>
                    <div className={`text-[11px] mt-0.5 ${overdue ? 'text-[#DC2626] font-medium' : 'text-slate-500'}`}>
                      {overdue ? 'Overdue' : 'Scheduled'}
                    </div>
                  </div>
                </div>
              );
            })}
            {pendingFollowUps.length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                All HR follow-ups are completed.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
