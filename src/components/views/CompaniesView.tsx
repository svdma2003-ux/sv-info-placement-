import { ExternalLink, Eye, MessageSquarePlus, Pencil, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatDateTime,
  isValidEmail,
  isValidPhone,
  normalizeUrl,
} from '../../lib/utils';
import type {
  CommunicationChannel,
  Company,
  CompanyCommunication,
  JobVacancy,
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

interface CompaniesViewProps {
  companies: Company[];
  vacancies: JobVacancy[];
  onSaveCompany: (
    payload: Omit<Company, 'id' | 'communications' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteCompany: (id: string) => Promise<void>;
  onAddCommunication: (
    companyId: string,
    payload: Omit<CompanyCommunication, 'id' | 'companyId' | 'communicatedAt'>,
  ) => Promise<void>;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

interface CompanyFormState {
  name: string;
  industry: string;
  location: string;
  hrName: string;
  hrPhone: string;
  hrEmail: string;
  website: string;
  notes: string;
}

const EMPTY_FORM: CompanyFormState = {
  name: '',
  industry: '',
  location: '',
  hrName: '',
  hrPhone: '',
  hrEmail: '',
  website: '',
  notes: '',
};

const CHANNELS: CommunicationChannel[] = ['Call', 'Email', 'Meeting', 'WhatsApp', 'Note'];

export function CompaniesView({
  companies,
  vacancies,
  onSaveCompany,
  onDeleteCompany,
  onAddCommunication,
  modalOpen,
  setModalOpen,
}: CompaniesViewProps) {
  const [search, setSearch] = useState('');
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [viewingCompanyId, setViewingCompanyId] = useState<string | null>(null);
  const [deletingCompany, setDeletingCompany] = useState<Company | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<CompanyFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof CompanyFormState, string>>>({});

  const [commChannel, setCommChannel] = useState<CommunicationChannel>('Call');
  const [commSummary, setCommSummary] = useState('');
  const [commBy, setCommBy] = useState('Placement Coordinator');

  const viewingCompany = useMemo(
    () => companies.find((c) => c.id === viewingCompanyId) ?? null,
    [companies, viewingCompanyId],
  );

  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.hrName.toLowerCase().includes(q) ||
        c.hrEmail.toLowerCase().includes(q) ||
        c.hrPhone.toLowerCase().includes(q),
    );
  }, [companies, search]);

  const openCreateModal = () => {
    setEditingCompany(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (company: Company) => {
    setEditingCompany(company);
    setForm({
      name: company.name,
      industry: company.industry,
      location: company.location,
      hrName: company.hrName,
      hrPhone: company.hrPhone,
      hrEmail: company.hrEmail,
      website: company.website,
      notes: company.notes,
    });
    setErrors({});
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingCompany(null);
    setForm(EMPTY_FORM);
    setErrors({});
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof CompanyFormState, string>> = {};
    if (!form.name.trim()) next.name = 'Company name is required.';
    if (!form.hrName.trim()) next.hrName = 'HR contact name is required.';
    if (!form.hrPhone.trim() || !isValidPhone(form.hrPhone)) {
      next.hrPhone = 'Enter a valid phone number.';
    }
    if (!form.hrEmail.trim() || !isValidEmail(form.hrEmail)) {
      next.hrEmail = 'Enter a valid email address.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await onSaveCompany(
        {
          name: form.name.trim(),
          industry: form.industry.trim(),
          location: form.location.trim(),
          hrName: form.hrName.trim(),
          hrPhone: form.hrPhone.trim(),
          hrEmail: form.hrEmail.trim(),
          website: form.website.trim() ? normalizeUrl(form.website) : '',
          notes: form.notes.trim(),
        },
        editingCompany?.id,
      );
      closeModal();
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddComm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingCompany || !commSummary.trim()) return;
    setSubmitting(true);
    try {
      await onAddCommunication(viewingCompany.id, {
        channel: commChannel,
        summary: commSummary.trim(),
        contactedBy: commBy.trim() || 'Placement Team',
      });
      setCommSummary('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCompany) return;
    setSubmitting(true);
    try {
      await onDeleteCompany(deletingCompany.id);
      if (viewingCompanyId === deletingCompany.id) setViewingCompanyId(null);
      setDeletingCompany(null);
    } finally {
      setSubmitting(false);
    }
  };

  const companyVacancies = viewingCompany
    ? vacancies.filter((v) => v.companyId === viewingCompany.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <TextInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, location, or HR contact..."
            className="pl-9"
          />
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {filteredCompanies.length} of {companies.length} companies
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filteredCompanies.length === 0 ? (
          <EmptyState
            title="No companies added yet"
            description="Add hiring partners with HR contact details, website links, and communication logs."
            actionLabel="Add Company"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto crm-scroll">
            <table className="w-full text-left border-collapse min-w-[880px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Company</th>
                  <th className="px-4 py-3">HR Contact</th>
                  <th className="px-4 py-3">Phone & Email</th>
                  <th className="px-4 py-3">Website</th>
                  <th className="px-4 py-3 text-right">Vacancies</th>
                  <th className="px-4 py-3 text-right">Logs</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredCompanies.map((company) => {
                  const vacCount = vacancies.filter(
                    (v) => v.companyId === company.id && v.status === 'Open',
                  ).length;
                  return (
                    <tr key={company.id} className="hover:bg-slate-50/90 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#0F1E3A]">{company.name}</div>
                        <div className="text-xs text-slate-500">
                          {[company.industry, company.location].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-800 whitespace-nowrap">
                        {company.hrName}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-xs font-mono tabular-nums text-slate-800">
                          {company.hrPhone}
                        </div>
                        <div className="text-xs text-slate-500">{company.hrEmail}</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {company.website ? (
                          <a
                            href={normalizeUrl(company.website)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F1E3A] hover:text-[#DC2626]"
                          >
                            Visit
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {vacCount}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {company.communications.length}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingCompanyId(company.id)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                            title="View Company & Communication History"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(company)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                            title="Edit Company"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCompany(company)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                            title="Delete Company"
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

      {/* Add / Edit Company Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingCompany ? 'Edit Company' : 'Add Partner Company'}
        subtitle="Store HR contact details and recruitment notes."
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
              form="company-form"
              disabled={submitting}
              className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingCompany ? 'Update Company' : 'Save Company'}
            </button>
          </>
        }
      >
        <form
          id="company-form"
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <Field label="Company Name" required error={errors.name} className="sm:col-span-2">
            <TextInput
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. NexaCore Systems"
            />
          </Field>
          <Field label="Industry">
            <TextInput
              value={form.industry}
              onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))}
              placeholder="e.g. Enterprise Software"
            />
          </Field>
          <Field label="Location">
            <TextInput
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="e.g. Pune"
            />
          </Field>
          <Field label="HR Contact Name" required error={errors.hrName}>
            <TextInput
              value={form.hrName}
              onChange={(e) => setForm((f) => ({ ...f, hrName: e.target.value }))}
              placeholder="e.g. Rajeshwari Menon"
            />
          </Field>
          <Field label="HR Phone Number" required error={errors.hrPhone}>
            <TextInput
              value={form.hrPhone}
              onChange={(e) => setForm((f) => ({ ...f, hrPhone: e.target.value }))}
              placeholder="9820114455"
              className="font-mono"
            />
          </Field>
          <Field label="HR Email Address" required error={errors.hrEmail}>
            <TextInput
              type="email"
              value={form.hrEmail}
              onChange={(e) => setForm((f) => ({ ...f, hrEmail: e.target.value }))}
              placeholder="hr@company.com"
            />
          </Field>
          <Field label="Website">
            <TextInput
              value={form.website}
              onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
              placeholder="https://company.com"
            />
          </Field>
          <Field label="Company Notes" className="sm:col-span-2">
            <TextArea
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Preferred skills, hiring cycle, drive terms..."
              rows={3}
            />
          </Field>
        </form>
      </Modal>

      {/* Company Details & Communication History Modal */}
      <Modal
        open={Boolean(viewingCompany)}
        onClose={() => setViewingCompanyId(null)}
        title={viewingCompany?.name ?? 'Company Details'}
        subtitle={
          viewingCompany
            ? [viewingCompany.industry, viewingCompany.location].filter(Boolean).join(' · ')
            : undefined
        }
        size="lg"
      >
        {viewingCompany && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-slate-200 pb-5 text-sm">
              <div>
                <div className="text-xs text-slate-500">HR Contact</div>
                <div className="mt-0.5 font-medium text-[#0F1E3A]">{viewingCompany.hrName}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Phone</div>
                <div className="mt-0.5 font-mono tabular-nums text-slate-900">
                  {viewingCompany.hrPhone}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Email</div>
                <div className="mt-0.5 text-slate-900 break-all">{viewingCompany.hrEmail}</div>
              </div>
            </div>

            {viewingCompany.notes && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500">Notes</h3>
                <p className="mt-1 text-sm text-slate-700">{viewingCompany.notes}</p>
              </div>
            )}

            {/* Open Vacancies */}
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Linked Vacancies ({companyVacancies.length})
              </h3>
              {companyVacancies.length === 0 ? (
                <p className="text-sm text-slate-500">No vacancies linked to this company yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {companyVacancies.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <div>
                        <div className="font-medium text-[#0F1E3A]">{v.jobTitle}</div>
                        <div className="text-xs text-slate-500">
                          {v.openings} openings · {v.salaryPackage || 'Not disclosed'}
                        </div>
                      </div>
                      <StatusText status={v.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Communication Entry */}
            <form
              onSubmit={handleAddComm}
              className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F1E3A]">
                <MessageSquarePlus className="h-4 w-4 text-slate-500" />
                Log Communication
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SelectInput
                  value={commChannel}
                  onChange={(e) => setCommChannel(e.target.value as CommunicationChannel)}
                >
                  {CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </SelectInput>
                <TextInput
                  value={commBy}
                  onChange={(e) => setCommBy(e.target.value)}
                  placeholder="Contacted by"
                />
              </div>
              <TextArea
                rows={2}
                value={commSummary}
                onChange={(e) => setCommSummary(e.target.value)}
                placeholder="Summarize call, email, or meeting outcome..."
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || !commSummary.trim()}
                  className="rounded-md bg-[#0F1E3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1A3059] disabled:opacity-50"
                >
                  Add Log Entry
                </button>
              </div>
            </form>

            {/* Communication History Timeline */}
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Communication History ({viewingCompany.communications.length})
              </h3>
              {viewingCompany.communications.length === 0 ? (
                <p className="text-sm text-slate-500">No communication entries recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {viewingCompany.communications.map((comm) => (
                    <div key={comm.id} className="px-4 py-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-[#0F1E3A]">
                          {comm.channel} · {comm.contactedBy}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatDateTime(comm.communicatedAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700 leading-relaxed">{comm.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingCompany)}
        title="Delete Company"
        message={
          deletingCompany
            ? `Are you sure you want to delete "${deletingCompany.name}" and its linked vacancies, resume shares, interviews, and follow-ups?`
            : ''
        }
        loading={submitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingCompany(null)}
      />
    </div>
  );
}
