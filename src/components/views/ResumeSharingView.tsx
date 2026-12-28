import { Download, Pencil, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatDate, getTodayIso, triggerFileDownload } from '../../lib/utils';
import type {
  Company,
  JobVacancy,
  ResumeResponse,
  ResumeShare,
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

interface ResumeSharingViewProps {
  resumeShares: ResumeShare[];
  students: Student[];
  companies: Company[];
  vacancies: JobVacancy[];
  prefillVacancy: JobVacancy | null;
  onClearPrefillVacancy: () => void;
  onSaveResumeShare: (
    payload: Omit<ResumeShare, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteResumeShare: (id: string) => Promise<void>;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

const RESPONSES: ResumeResponse[] = [
  'Pending',
  'Shortlisted',
  'Interview Scheduled',
  'On Hold',
  'Rejected',
  'Selected',
];

export function ResumeSharingView({
  resumeShares,
  students,
  companies,
  vacancies,
  prefillVacancy,
  onClearPrefillVacancy,
  onSaveResumeShare,
  onDeleteResumeShare,
  modalOpen,
  setModalOpen,
}: ResumeSharingViewProps) {
  const [search, setSearch] = useState('');
  const [responseFilter, setResponseFilter] = useState<'All' | ResumeResponse>('All');
  const [editingItem, setEditingItem] = useState<ResumeShare | null>(null);
  const [deletingItem, setDeletingItem] = useState<ResumeShare | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    studentId: '',
    companyId: '',
    vacancyId: '',
    jobPosition: '',
    dateShared: getTodayIso(),
    hrResponse: 'Pending' as ResumeResponse,
    remarks: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (prefillVacancy) {
      setEditingItem(null);
      setForm({
        studentId: students[0]?.id ?? '',
        companyId: prefillVacancy.companyId,
        vacancyId: prefillVacancy.id,
        jobPosition: prefillVacancy.jobTitle,
        dateShared: getTodayIso(),
        hrResponse: 'Pending',
        remarks: '',
      });
      setErrors({});
      setModalOpen(true);
      onClearPrefillVacancy();
    }
  }, [prefillVacancy, students, setModalOpen, onClearPrefillVacancy]);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  const companyVacancies = useMemo(() => {
    const cid = form.companyId || companies[0]?.id || '';
    return vacancies.filter((v) => v.companyId === cid);
  }, [vacancies, form.companyId, companies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resumeShares.filter((item) => {
      if (responseFilter !== 'All' && item.hrResponse !== responseFilter) return false;
      if (!q) return true;
      const stu = studentMap.get(item.studentId)?.fullName ?? '';
      const cmp = companyMap.get(item.companyId)?.name ?? '';
      return (
        stu.toLowerCase().includes(q) ||
        cmp.toLowerCase().includes(q) ||
        item.jobPosition.toLowerCase().includes(q) ||
        item.remarks.toLowerCase().includes(q)
      );
    });
  }, [resumeShares, responseFilter, search, studentMap, companyMap]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      studentId: students[0]?.id ?? '',
      companyId: companies[0]?.id ?? '',
      vacancyId: '',
      jobPosition: '',
      dateShared: getTodayIso(),
      hrResponse: 'Pending',
      remarks: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (item: ResumeShare) => {
    setEditingItem(item);
    setForm({
      studentId: item.studentId,
      companyId: item.companyId,
      vacancyId: item.vacancyId ?? '',
      jobPosition: item.jobPosition,
      dateShared: item.dateShared,
      hrResponse: item.hrResponse,
      remarks: item.remarks,
    });
    setErrors({});
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingItem(null);
    setForm({
      studentId: students[0]?.id ?? '',
      companyId: companies[0]?.id ?? '',
      vacancyId: '',
      jobPosition: '',
      dateShared: getTodayIso(),
      hrResponse: 'Pending',
      remarks: '',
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
    if (!form.dateShared) next.dateShared = 'Date shared is required.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      await onSaveResumeShare(
        {
          studentId: resolvedStudent,
          companyId: resolvedCompany,
          vacancyId: form.vacancyId || null,
          jobPosition: form.jobPosition.trim(),
          dateShared: form.dateShared,
          hrResponse: form.hrResponse,
          remarks: form.remarks.trim(),
        },
        editingItem?.id,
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
      await onDeleteResumeShare(deletingItem.id);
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
              placeholder="Search student, company, or role..."
              className="pl-9"
            />
          </div>
          <SelectInput
            value={responseFilter}
            onChange={(e) => setResponseFilter(e.target.value as 'All' | ResumeResponse)}
            className="sm:w-48"
          >
            <option value="All">All HR Responses</option>
            {RESPONSES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </SelectInput>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {filtered.length} of {resumeShares.length} records
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No resume submissions recorded"
            description="Track every student resume shared with hiring companies and monitor HR responses."
            actionLabel="Share Resume"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto crm-scroll">
            <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Job Position</th>
                  <th className="px-4 py-3">Date Shared</th>
                  <th className="px-4 py-3">Resume</th>
                  <th className="px-4 py-3">HR Response</th>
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
                      <td className="px-4 py-3.5 font-medium text-slate-800">
                        {cmp?.name ?? 'Unknown'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-slate-800">{item.jobPosition}</div>
                        {item.remarks && (
                          <div className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                            {item.remarks}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDate(item.dateShared)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {stu?.resumeDataUrl && stu.resumeFileName ? (
                          <button
                            type="button"
                            onClick={() =>
                              triggerFileDownload(stu.resumeFileName!, stu.resumeDataUrl!)
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F1E3A] hover:text-[#DC2626]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Not uploaded</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={item.hrResponse} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                            title="Edit Record"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem(item)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                            title="Delete Record"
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
        title={editingItem ? 'Edit Resume Submission' : 'Log Shared Resume'}
        size="md"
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
              form="resume-share-form"
              disabled={submitting}
              className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingItem ? 'Update Record' : 'Save Record'}
            </button>
          </>
        }
      >
        <form
          id="resume-share-form"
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
              placeholder="e.g. Junior Java Backend Developer"
            />
          </Field>

          <Field label="Date Shared" required error={errors.dateShared}>
            <TextInput
              type="date"
              value={form.dateShared}
              onChange={(e) => setForm((f) => ({ ...f, dateShared: e.target.value }))}
              className="font-mono"
            />
          </Field>

          <Field label="HR Response" required>
            <SelectInput
              value={form.hrResponse}
              onChange={(e) =>
                setForm((f) => ({ ...f, hrResponse: e.target.value as ResumeResponse }))
              }
            >
              {RESPONSES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Remarks" className="sm:col-span-2">
            <TextArea
              rows={3}
              value={form.remarks}
              onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))}
              placeholder="Shortlisting notes, HR comments, test links..."
            />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingItem)}
        title="Delete Resume Share Record"
        message="Are you sure you want to delete this resume submission record?"
        loading={submitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingItem(null)}
      />
    </div>
  );
}
