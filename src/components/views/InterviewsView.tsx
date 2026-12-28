import { Pencil, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDate, getTodayIso } from '../../lib/utils';
import type {
  Company,
  Interview,
  InterviewAttendance,
  InterviewMode,
  InterviewResult,
  JobVacancy,
  Student,
} from '../../types/crm';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  EmptyState,
  Field,
  SelectInput,
  StatusText,
  TextArea,
  TextInput,
} from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface InterviewsViewProps {
  interviews: Interview[];
  students: Student[];
  companies: Company[];
  vacancies: JobVacancy[];
  onSaveInterview: (
    payload: Omit<Interview, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    markStudentPlaced?: boolean,
  ) => Promise<void>;
  onDeleteInterview: (id: string) => Promise<void>;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

const MODES: InterviewMode[] = ['Online', 'In-Person', 'Phone'];
const ATTENDANCES: InterviewAttendance[] = ['Scheduled', 'Attended', 'No Show', 'Rescheduled'];
const RESULTS: InterviewResult[] = ['Pending', 'Next Round', 'Selected', 'Rejected'];

export function InterviewsView({
  interviews,
  students,
  companies,
  vacancies,
  onSaveInterview,
  onDeleteInterview,
  modalOpen,
  setModalOpen,
}: InterviewsViewProps) {
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState<'All' | InterviewResult>('All');
  const [editingItem, setEditingItem] = useState<Interview | null>(null);
  const [deletingItem, setDeletingItem] = useState<Interview | null>(null);
  const [markPlaced, setMarkPlaced] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    studentId: '',
    companyId: '',
    vacancyId: '',
    jobPosition: '',
    interviewDate: getTodayIso(),
    interviewTime: '11:00',
    mode: 'Online' as InterviewMode,
    attendance: 'Scheduled' as InterviewAttendance,
    result: 'Pending' as InterviewResult,
    feedback: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  const companyVacancies = useMemo(() => {
    const cid = form.companyId || companies[0]?.id || '';
    return vacancies.filter((v) => v.companyId === cid);
  }, [vacancies, form.companyId, companies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews.filter((item) => {
      if (resultFilter !== 'All' && item.result !== resultFilter) return false;
      if (!q) return true;
      const stu = studentMap.get(item.studentId)?.fullName ?? '';
      const cmp = companyMap.get(item.companyId)?.name ?? '';
      return (
        stu.toLowerCase().includes(q) ||
        cmp.toLowerCase().includes(q) ||
        item.jobPosition.toLowerCase().includes(q) ||
        item.feedback.toLowerCase().includes(q)
      );
    });
  }, [interviews, resultFilter, search, studentMap, companyMap]);

  const openCreateModal = () => {
    setEditingItem(null);
    setMarkPlaced(true);
    setForm({
      studentId: students[0]?.id ?? '',
      companyId: companies[0]?.id ?? '',
      vacancyId: '',
      jobPosition: '',
      interviewDate: getTodayIso(),
      interviewTime: '11:00',
      mode: 'Online',
      attendance: 'Scheduled',
      result: 'Pending',
      feedback: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (item: Interview) => {
    setEditingItem(item);
    setMarkPlaced(item.result === 'Selected');
    setForm({
      studentId: item.studentId,
      companyId: item.companyId,
      vacancyId: item.vacancyId ?? '',
      jobPosition: item.jobPosition,
      interviewDate: item.interviewDate,
      interviewTime: item.interviewTime,
      mode: item.mode,
      attendance: item.attendance,
      result: item.result,
      feedback: item.feedback,
    });
    setErrors({});
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingItem(null);
    setMarkPlaced(true);
    setForm({
      studentId: students[0]?.id ?? '',
      companyId: companies[0]?.id ?? '',
      vacancyId: '',
      jobPosition: '',
      interviewDate: getTodayIso(),
      interviewTime: '11:00',
      mode: 'Online',
      attendance: 'Scheduled',
      result: 'Pending',
      feedback: '',
    });
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedStudent = form.studentId || students[0]?.id || '';
    const resolvedCompany = form.companyId || companies[0]?.id || '';
    const next: Record<string, string> = {};
    if (!resolvedStudent) next.studentId = 'Select a student.';
    if (!resolvedCompany) next.companyId = 'Select a company.';
    if (!form.jobPosition.trim()) next.jobPosition = 'Job position is required.';
    if (!form.interviewDate) next.interviewDate = 'Interview date is required.';
    if (!form.interviewTime.trim()) next.interviewTime = 'Interview time is required.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      await onSaveInterview(
        {
          studentId: resolvedStudent,
          companyId: resolvedCompany,
          vacancyId: form.vacancyId || null,
          jobPosition: form.jobPosition.trim(),
          interviewDate: form.interviewDate,
          interviewTime: form.interviewTime,
          mode: form.mode,
          attendance: form.attendance,
          result: form.result,
          feedback: form.feedback.trim(),
        },
        editingItem?.id,
        form.result === 'Selected' && markPlaced,
      );
      closeModal();
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setSubmitting(true);
    try {
      await onDeleteInterview(deletingItem.id);
      setDeletingItem(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, company, position, or feedback..."
              className="pl-9"
            />
          </div>
          <SelectInput
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value as 'All' | InterviewResult)}
            className="sm:w-44"
          >
            <option value="All">All Results</option>
            {RESULTS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </SelectInput>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {filtered.length} of {interviews.length} interviews
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No interviews scheduled"
            description="Schedule interviews with date, time, attendance tracking, result, and feedback."
            actionLabel="Schedule Interview"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto crm-scroll">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-4 py-3">Company & Role</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Attendance</th>
                  <th className="px-4 py-3">Result</th>
                  <th className="px-4 py-3">Feedback</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => {
                  const stu = studentMap.get(item.studentId);
                  const cmp = companyMap.get(item.companyId);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/90 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#0F1E3A]">
                          {stu?.fullName ?? 'Unknown'}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {stu?.studentCode ?? '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-800">
                          {cmp?.name ?? 'Unknown'}
                        </div>
                        <div className="text-xs text-slate-500">{item.jobPosition}</div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        <div>{formatDate(item.interviewDate)}</div>
                        <div className="text-slate-500">{item.interviewTime}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                        {item.mode}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={item.attendance} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={item.result} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 max-w-[200px]">
                        <span className="line-clamp-2">{item.feedback || '—'}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                            title="Edit Interview"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem(item)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                            title="Delete Interview"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingItem ? 'Edit Interview' : 'Schedule Interview'}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={closeModal}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="interview-form"
              disabled={submitting}
              className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingItem ? 'Update Interview' : 'Save Interview'}
            </button>
          </>
        }
      >
        <form
          id="interview-form"
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <Field label="Student" required error={errors.studentId} className="sm:col-span-2">
            <SelectInput
              value={form.studentId || students[0]?.id || ''}
              onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.studentCode})
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Company" required error={errors.companyId}>
            <SelectInput
              value={form.companyId || companies[0]?.id || ''}
              onChange={(e) =>
                setForm((f) => ({ ...f, companyId: e.target.value, vacancyId: '' }))
              }
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Link Vacancy (Optional)">
            <SelectInput
              value={form.vacancyId}
              onChange={(e) => {
                const vid = e.target.value;
                const matched = vacancies.find((v) => v.id === vid);
                setForm((f) => ({
                  ...f,
                  vacancyId: vid,
                  jobPosition: matched ? matched.jobTitle : f.jobPosition,
                }));
              }}
            >
              <option value="">— Custom Position —</option>
              {companyVacancies.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.jobTitle}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Job Position" required error={errors.jobPosition} className="sm:col-span-2">
            <TextInput
              value={form.jobPosition}
              onChange={(e) => setForm((f) => ({ ...f, jobPosition: e.target.value }))}
              placeholder="e.g. MERN Stack Developer"
            />
          </Field>

          <Field label="Interview Date" required error={errors.interviewDate}>
            <TextInput
              type="date"
              value={form.interviewDate}
              onChange={(e) => setForm((f) => ({ ...f, interviewDate: e.target.value }))}
              className="font-mono"
            />
          </Field>

          <Field label="Interview Time" required error={errors.interviewTime}>
            <TextInput
              type="time"
              value={form.interviewTime}
              onChange={(e) => setForm((f) => ({ ...f, interviewTime: e.target.value }))}
              className="font-mono"
            />
          </Field>

          <Field label="Interview Mode">
            <SelectInput
              value={form.mode}
              onChange={(e) => setForm((f) => ({ ...f, mode: e.target.value as InterviewMode }))}
            >
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Attendance">
            <SelectInput
              value={form.attendance}
              onChange={(e) =>
                setForm((f) => ({ ...f, attendance: e.target.value as InterviewAttendance }))
              }
            >
              {ATTENDANCES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Result" className="sm:col-span-2">
            <SelectInput
              value={form.result}
              onChange={(e) =>
                setForm((f) => ({ ...f, result: e.target.value as InterviewResult }))
              }
            >
              {RESULTS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </SelectInput>
          </Field>

          {form.result === 'Selected' && (
            <label className="sm:col-span-2 flex items-center gap-2.5 rounded-md border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-900 cursor-pointer">
              <input
                type="checkbox"
                checked={markPlaced}
                onChange={(e) => setMarkPlaced(e.target.checked)}
                className="h-4 w-4 accent-[#0F1E3A]"
              />
              Also update this student's Placement Status to "Placed"
            </label>
          )}

          <Field label="Interview Feedback" className="sm:col-span-2">
            <TextArea
              rows={3}
              value={form.feedback}
              onChange={(e) => setForm((f) => ({ ...f, feedback: e.target.value }))}
              placeholder="Technical strengths, panel remarks, areas to improve..."
            />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingItem)}
        title="Delete Interview"
        message="Are you sure you want to delete this interview record?"
        loading={submitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingItem(null)}
      />
    </div>
  );
}
