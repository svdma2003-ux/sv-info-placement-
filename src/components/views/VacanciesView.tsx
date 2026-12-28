import { Eye, Pencil, Search, Send, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDate, getTodayIso } from '../../lib/utils';
import type { Company, JobVacancy, VacancyStatus } from '../../types/crm';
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

interface VacanciesViewProps {
  vacancies: JobVacancy[];
  companies: Company[];
  onSaveVacancy: (
    payload: Omit<JobVacancy, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteVacancy: (id: string) => Promise<void>;
  onShareResumeForVacancy: (vacancy: JobVacancy) => void;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

interface VacancyFormState {
  companyId: string;
  jobTitle: string;
  requiredSkills: string;
  qualification: string;
  experience: string;
  salaryPackage: string;
  openings: string;
  location: string;
  status: VacancyStatus;
  postedDate: string;
  description: string;
}

const VACANCY_STATUSES: VacancyStatus[] = ['Open', 'On Hold', 'Closed'];

export function VacanciesView({
  vacancies,
  companies,
  onSaveVacancy,
  onDeleteVacancy,
  onShareResumeForVacancy,
  modalOpen,
  setModalOpen,
}: VacanciesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | VacancyStatus>('All');
  const [companyFilter, setCompanyFilter] = useState('All');
  const [editingVacancy, setEditingVacancy] = useState<JobVacancy | null>(null);
  const [viewingVacancy, setViewingVacancy] = useState<JobVacancy | null>(null);
  const [deletingVacancy, setDeletingVacancy] = useState<JobVacancy | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<VacancyFormState>({
    companyId: '',
    jobTitle: '',
    requiredSkills: '',
    qualification: '',
    experience: '0–1 Year',
    salaryPackage: '',
    openings: '1',
    location: '',
    status: 'Open',
    postedDate: getTodayIso(),
    description: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof VacancyFormState, string>>>({});

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  const filteredVacancies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vacancies.filter((v) => {
      if (statusFilter !== 'All' && v.status !== statusFilter) return false;
      if (companyFilter !== 'All' && v.companyId !== companyFilter) return false;
      if (!q) return true;
      const cmp = companyMap.get(v.companyId)?.name ?? '';
      return (
        v.jobTitle.toLowerCase().includes(q) ||
        v.requiredSkills.toLowerCase().includes(q) ||
        v.qualification.toLowerCase().includes(q) ||
        v.location.toLowerCase().includes(q) ||
        cmp.toLowerCase().includes(q)
      );
    });
  }, [vacancies, statusFilter, companyFilter, search, companyMap]);

  const openCreateModal = () => {
    setEditingVacancy(null);
    setForm({
      companyId: companies[0]?.id ?? '',
      jobTitle: '',
      requiredSkills: '',
      qualification: '',
      experience: '0–1 Year',
      salaryPackage: '',
      openings: '1',
      location: '',
      status: 'Open',
      postedDate: getTodayIso(),
      description: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (vacancy: JobVacancy) => {
    setEditingVacancy(vacancy);
    setForm({
      companyId: vacancy.companyId,
      jobTitle: vacancy.jobTitle,
      requiredSkills: vacancy.requiredSkills,
      qualification: vacancy.qualification,
      experience: vacancy.experience,
      salaryPackage: vacancy.salaryPackage,
      openings: String(vacancy.openings),
      location: vacancy.location,
      status: vacancy.status,
      postedDate: vacancy.postedDate,
      description: vacancy.description,
    });
    setErrors({});
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingVacancy(null);
    setForm({
      companyId: companies[0]?.id ?? '',
      jobTitle: '',
      requiredSkills: '',
      qualification: '',
      experience: '0–1 Year',
      salaryPackage: '',
      openings: '1',
      location: '',
      status: 'Open',
      postedDate: getTodayIso(),
      description: '',
    });
    setErrors({});
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof VacancyFormState, string>> = {};
    const resolvedCompanyId = form.companyId || companies[0]?.id || '';
    if (!resolvedCompanyId) next.companyId = 'Select a company (add one in Companies first).';
    if (!form.jobTitle.trim()) next.jobTitle = 'Job title is required.';
    const openingsNum = Number(form.openings);
    if (!Number.isInteger(openingsNum) || openingsNum < 1) {
      next.openings = 'Openings must be at least 1.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await onSaveVacancy(
        {
          companyId: form.companyId || companies[0]?.id || '',
          jobTitle: form.jobTitle.trim(),
          requiredSkills: form.requiredSkills.trim(),
          qualification: form.qualification.trim(),
          experience: form.experience.trim(),
          salaryPackage: form.salaryPackage.trim(),
          openings: Number(form.openings),
          location: form.location.trim(),
          status: form.status,
          postedDate: form.postedDate || getTodayIso(),
          description: form.description.trim(),
        },
        editingVacancy?.id,
      );
      closeModal();
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingVacancy) return;
    setSubmitting(true);
    try {
      await onDeleteVacancy(deletingVacancy.id);
      setDeletingVacancy(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:items-center gap-3 flex-1">
          <div className="relative lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search role, company, skills..."
              className="pl-9"
            />
          </div>
          <SelectInput
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="lg:w-48"
          >
            <option value="All">All Companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectInput>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | VacancyStatus)}
            className="lg:w-40"
          >
            <option value="All">All Status</option>
            {VACANCY_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </SelectInput>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
          {filteredVacancies.length} of {vacancies.length} vacancies
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filteredVacancies.length === 0 ? (
          <EmptyState
            title="No job vacancies found"
            description="Post open roles from partner companies to link them with resume submissions and interviews."
            actionLabel="Add Vacancy"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto crm-scroll">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Job Title & Company</th>
                  <th className="px-4 py-3">Required Skills</th>
                  <th className="px-4 py-3">Qualification & Exp.</th>
                  <th className="px-4 py-3">Salary</th>
                  <th className="px-4 py-3 text-right">Openings</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredVacancies.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#0F1E3A]">{v.jobTitle}</div>
                      <div className="text-xs text-slate-500">
                        {companyMap.get(v.companyId)?.name ?? 'Company'}
                        {v.location ? ` · ${v.location}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 max-w-[220px]">
                      {v.requiredSkills || '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-xs text-slate-800">{v.qualification || '—'}</div>
                      <div className="text-xs text-slate-500">{v.experience || '—'}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-800 whitespace-nowrap">
                      {v.salaryPackage || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#0F1E3A]">
                      {v.openings}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusText status={v.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onShareResumeForVacancy(v)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                          title="Share Student Resume for this Role"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewingVacancy(v)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                          title="View Vacancy"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(v)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                          title="Edit Vacancy"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingVacancy(v)}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                          title="Delete Vacancy"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Vacancy Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingVacancy ? 'Edit Job Vacancy' : 'Post Job Vacancy'}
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
              form="vacancy-form"
              disabled={submitting}
              className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingVacancy ? 'Update Vacancy' : 'Save Vacancy'}
            </button>
          </>
        }
      >
        <form
          id="vacancy-form"
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <Field label="Company" required error={errors.companyId}>
            <SelectInput
              value={form.companyId || companies[0]?.id || ''}
              onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}
            >
              {companies.length === 0 && <option value="">No companies available</option>}
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Status" required>
            <SelectInput
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as VacancyStatus }))}
            >
              {VACANCY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Job Title" required error={errors.jobTitle} className="sm:col-span-2">
            <TextInput
              value={form.jobTitle}
              onChange={(e) => setForm((f) => ({ ...f, jobTitle: e.target.value }))}
              placeholder="e.g. Junior Java Backend Developer"
            />
          </Field>

          <Field label="Required Skills" className="sm:col-span-2">
            <TextInput
              value={form.requiredSkills}
              onChange={(e) => setForm((f) => ({ ...f, requiredSkills: e.target.value }))}
              placeholder="e.g. Java, Spring Boot, SQL, REST API"
            />
          </Field>

          <Field label="Qualification">
            <TextInput
              value={form.qualification}
              onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))}
              placeholder="e.g. B.E. / B.Tech / MCA"
            />
          </Field>

          <Field label="Experience">
            <TextInput
              value={form.experience}
              onChange={(e) => setForm((f) => ({ ...f, experience: e.target.value }))}
              placeholder="e.g. 0–1 Year"
            />
          </Field>

          <Field label="Salary Package">
            <TextInput
              value={form.salaryPackage}
              onChange={(e) => setForm((f) => ({ ...f, salaryPackage: e.target.value }))}
              placeholder="e.g. 4.5 – 5.5 LPA"
            />
          </Field>

          <Field label="Number of Openings" required error={errors.openings}>
            <TextInput
              type="number"
              min={1}
              value={form.openings}
              onChange={(e) => setForm((f) => ({ ...f, openings: e.target.value }))}
              className="font-mono"
            />
          </Field>

          <Field label="Work Location">
            <TextInput
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="e.g. Pune (Hybrid)"
            />
          </Field>

          <Field label="Posted Date">
            <TextInput
              type="date"
              value={form.postedDate}
              onChange={(e) => setForm((f) => ({ ...f, postedDate: e.target.value }))}
              className="font-mono"
            />
          </Field>

          <Field label="Job Description" className="sm:col-span-2">
            <TextArea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={3}
              placeholder="Responsibilities, selection rounds, bond details if any..."
            />
          </Field>
        </form>
      </Modal>

      {/* View Vacancy Modal */}
      <Modal
        open={Boolean(viewingVacancy)}
        onClose={() => setViewingVacancy(null)}
        title={viewingVacancy?.jobTitle ?? 'Vacancy Details'}
        subtitle={
          viewingVacancy
            ? `${companyMap.get(viewingVacancy.companyId)?.name ?? 'Company'} · ${viewingVacancy.location || 'Location TBD'}`
            : undefined
        }
        size="md"
        footer={
          viewingVacancy && (
            <button
              type="button"
              onClick={() => {
                onShareResumeForVacancy(viewingVacancy);
                setViewingVacancy(null);
              }}
              className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C]"
            >
              Share Resume for Role
            </button>
          )
        }
      >
        {viewingVacancy && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="text-xs text-slate-500">Status</div>
                <div className="mt-1">
                  <StatusText status={viewingVacancy.status} />
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Openings</div>
                <div className="mt-1 font-mono font-semibold tabular-nums text-[#0F1E3A]">
                  {viewingVacancy.openings}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Salary</div>
                <div className="mt-1 font-mono text-xs tabular-nums text-slate-900">
                  {viewingVacancy.salaryPackage || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Posted</div>
                <div className="mt-1 font-mono text-xs tabular-nums text-slate-700">
                  {formatDate(viewingVacancy.postedDate)}
                </div>
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500">Required Skills</h3>
              <p className="mt-1 text-slate-800">{viewingVacancy.requiredSkills || '—'}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-500">Qualification</h3>
                <p className="mt-1 text-slate-800">{viewingVacancy.qualification || '—'}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500">Experience</h3>
                <p className="mt-1 text-slate-800">{viewingVacancy.experience || '—'}</p>
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500">Description</h3>
              <p className="mt-1 text-slate-700 leading-relaxed">
                {viewingVacancy.description || 'No description added.'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingVacancy)}
        title="Delete Vacancy"
        message={
          deletingVacancy
            ? `Delete "${deletingVacancy.jobTitle}"? Existing resume shares and interviews will remain preserved.`
            : ''
        }
        loading={submitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingVacancy(null)}
      />
    </div>
  );
}
