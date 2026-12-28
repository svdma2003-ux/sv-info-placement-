import { FileDown, Printer } from 'lucide-react';
import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { downloadCsv, formatDate } from '../../lib/utils';
import type { CrmSnapshot } from '../../types/crm';

interface ReportsViewProps {
  data: CrmSnapshot;
}

export function ReportsView({ data }: ReportsViewProps) {
  const courseMap = useMemo(
    () => new Map(data.courses.map((c) => [c.id, c])),
    [data.courses],
  );
  const companyMap = useMemo(
    () => new Map(data.companies.map((c) => [c.id, c])),
    [data.companies],
  );

  // Course-wise enrollment and placements (100% dynamic)
  const courseStats = useMemo(() => {
    return data.courses.map((course) => {
      const enrolled = data.students.filter((s) => s.courseIds.includes(course.id));
      const placed = enrolled.filter((s) => s.placementStatus === 'Placed').length;
      const rate = enrolled.length > 0 ? Math.round((placed / enrolled.length) * 100) : 0;
      return {
        id: course.id,
        name: course.name,
        shortName: course.name.length > 18 ? `${course.name.slice(0, 16)}…` : course.name,
        enrolled: enrolled.length,
        placed,
        rate,
      };
    });
  }, [data.courses, data.students]);

  // Company-wise placements
  const companyStats = useMemo(() => {
    return data.companies.map((company) => {
      const interviewsCount = data.interviews.filter((i) => i.companyId === company.id).length;
      const selectedStudentIds = new Set(
        data.interviews
          .filter((i) => i.companyId === company.id && i.result === 'Selected')
          .map((i) => i.studentId),
      );
      const resumesShared = data.resumeShares.filter((r) => r.companyId === company.id).length;
      return {
        id: company.id,
        name: company.name,
        shortName: company.name.length > 18 ? `${company.name.slice(0, 16)}…` : company.name,
        resumesShared,
        interviews: interviewsCount,
        selected: selectedStudentIds.size,
      };
    });
  }, [data.companies, data.interviews, data.resumeShares]);

  // Monthly placement statistics derived from selected interviews (or placed students)
  const monthlyStats = useMemo(() => {
    const counts = new Map<string, { label: string; sortKey: string; selected: number; interviews: number }>();

    for (const interview of data.interviews) {
      if (!interview.interviewDate) continue;
      const [year, month] = interview.interviewDate.split('-');
      if (!year || !month) continue;
      const sortKey = `${year}-${month}`;
      const d = new Date(Number(year), Number(month) - 1, 1);
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const entry = counts.get(sortKey) ?? { label, sortKey, selected: 0, interviews: 0 };
      entry.interviews += 1;
      if (interview.result === 'Selected') entry.selected += 1;
      counts.set(sortKey, entry);
    }

    return Array.from(counts.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [data.interviews]);

  // Selected / Placed students list
  const placedRows = useMemo(() => {
    const selectedInterviewByStudent = new Map<string, { companyName: string; role: string; date: string }>();
    for (const i of data.interviews) {
      if (i.result === 'Selected') {
        selectedInterviewByStudent.set(i.studentId, {
          companyName: companyMap.get(i.companyId)?.name ?? 'Company',
          role: i.jobPosition,
          date: i.interviewDate,
        });
      }
    }

    return data.students
      .filter((s) => s.placementStatus === 'Placed' || selectedInterviewByStudent.has(s.id))
      .map((s) => {
        const hit = selectedInterviewByStudent.get(s.id);
        return {
          student: s,
          courses: s.courseIds.map((id) => courseMap.get(id)?.name).filter(Boolean).join(' · '),
          company: hit?.companyName ?? 'Recorded Manually',
          role: hit?.role ?? '—',
          date: hit?.date ?? s.updatedAt.slice(0, 10),
        };
      });
  }, [data.students, data.interviews, courseMap, companyMap]);

  const totalStudents = data.students.length;
  const totalPlaced = data.students.filter((s) => s.placementStatus === 'Placed').length;
  const overallRate = totalStudents > 0 ? Math.round((totalPlaced / totalStudents) * 100) : 0;

  const handleExportPlacedCsv = () => {
    const headers = [
      'Student ID',
      'Full Name',
      'Courses',
      'Company',
      'Job Role',
      'Selection Date',
      'Passed-out Year',
      'Email',
      'Mobile',
    ];
    const rows = placedRows.map((row) => [
      row.student.studentCode,
      row.student.fullName,
      row.courses,
      row.company,
      row.role,
      row.date,
      row.student.passedOutYear,
      row.student.email,
      row.student.mobile,
    ]);
    downloadCsv('sv-infotech-selected-students.csv', headers, rows);
  };

  return (
    <div className="space-y-6">
      {/* Summary KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Total Students</div>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-[#0F1E3A]">
            {totalStudents}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Placed Students</div>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-emerald-700">
            {totalPlaced}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Placement Rate</div>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-[#0F1E3A]">
            {overallRate}%
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Partner Companies</div>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-[#0F1E3A]">
            {data.companies.length}
          </div>
        </div>
      </section>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2 no-print">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-[#0F1E3A] hover:bg-slate-50"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Report
        </button>
        <button
          type="button"
          onClick={handleExportPlacedCsv}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#DC2626] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#B91C1C]"
        >
          <FileDown className="h-3.5 w-3.5" />
          Export Selected Students CSV
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Course-wise Placement Chart */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-[#0F1E3A]">Course-wise Placements</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Enrolled vs. placed students across all courses
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseStats} margin={{ top: 8, right: 12, left: -12, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 6,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
                <Bar dataKey="enrolled" name="Enrolled" fill="#0F1E3A" radius={[3, 3, 0, 0]} />
                <Bar dataKey="placed" name="Placed" fill="#DC2626" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Monthly Placement Statistics Chart */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-[#0F1E3A]">Monthly Placement Statistics</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Interviews conducted vs. final selections by month
          </p>
          <div className="h-72 w-full">
            {monthlyStats.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No interview data available for monthly trends yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyStats} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 6,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                  <Bar
                    dataKey="interviews"
                    name="Interviews"
                    fill="#1E3A67"
                    radius={[3, 3, 0, 0]}
                  />
                  <Bar dataKey="selected" name="Selected" fill="#15803D" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Company-wise Placement Breakdown Table */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-[#0F1E3A]">Company-wise Placement Summary</h2>
        </div>
        <div className="overflow-x-auto crm-scroll">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Company Name</th>
                <th className="px-4 py-3 text-right">Resumes Shared</th>
                <th className="px-4 py-3 text-right">Interviews</th>
                <th className="px-5 py-3 text-right">Selected Students</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {companyStats.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-medium text-[#0F1E3A]">{row.name}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                    {row.resumesShared}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                    {row.interviews}
                  </td>
                  <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700">
                    {row.selected}
                  </td>
                </tr>
              ))}
              {companyStats.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-6 text-center text-sm text-slate-500">
                    No company records available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selected / Placed Students Directory */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-[#0F1E3A]">
            Selected & Placed Students ({placedRows.length})
          </h2>
        </div>
        <div className="overflow-x-auto crm-scroll">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Student ID</th>
                <th className="px-4 py-3">Student Name</th>
                <th className="px-4 py-3">Courses</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-5 py-3 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {placedRows.map((row) => (
                <tr key={row.student.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-600">
                    {row.student.studentCode}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#0F1E3A]">
                    {row.student.fullName}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{row.courses || '—'}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{row.company}</td>
                  <td className="px-4 py-3 text-slate-700">{row.role}</td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                    {formatDate(row.date)}
                  </td>
                </tr>
              ))}
              {placedRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                    No placed students recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
