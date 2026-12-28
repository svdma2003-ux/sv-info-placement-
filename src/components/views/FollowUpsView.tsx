import { CheckCircle2, Pencil, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDate, getTodayIso, isOverdue } from '../../lib/utils';
import type { Company, FollowUpStatus, HrFollowUp } from '../../types/crm';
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

interface FollowUpsViewProps {
  followUps: HrFollowUp[];
  companies: Company[];
  onSaveFollowUp: (
    payload: Omit<HrFollowUp, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteFollowUp: (id: string) => Promise<void>;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

const FOLLOWUP_STATUSES: FollowUpStatus[] = [
  'Pending Response',
  'Awaiting Feedback',
  'Drive Scheduled',
  'Completed',
];

export function FollowUpsView({
  followUps,
  companies,
  onSaveFollowUp,
  onDeleteFollowUp,
  modalOpen,
  setModalOpen,
}: FollowUpsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | FollowUpStatus>('All');
  const [editingItem, setEditingItem] = useState<HrFollowUp | null>(null);
  const [deletingItem, setDeletingItem] = useState<HrFollowUp | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    companyId: '',
    contactPerson: '',
    contactHistory: '',
    lastContactDate: getTodayIso(),
    nextFollowUpDate: getTodayIso(),
    responseStatus: 'Pending Response' as FollowUpStatus,
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return followUps
      .filter((item) => {
        if (statusFilter !== 'All' && item.responseStatus !== statusFilter) return false;
        if (!q) return true;
        const cmp = companyMap.get(item.companyId)?.name ?? '';
        return (
          cmp.toLowerCase().includes(q) ||
          item.contactPerson.toLowerCase().includes(q) ||
          item.contactHistory.toLowerCase().includes(q) ||
          item.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));
  }, [followUps, statusFilter, search, companyMap]);

  const openCreateModal = () => {
    const defaultCompany = companies[0];
    setEditingItem(null);
    setForm({
      companyId: defaultCompany?.id ?? '',
      contactPerson: defaultCompany?.hrName ?? '',
      contactHistory: '',
      lastContactDate: getTodayIso(),
      nextFollowUpDate: getTodayIso(),
      responseStatus: 'Pending Response',
      notes: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (item: HrFollowUp) => {
    setEditingItem(item);
    setForm({
      companyId: item.companyId,
      contactPerson: item.contactPerson,
      contactHistory: item.contactHistory,
      lastContactDate: item.lastContactDate,
      nextFollowUpDate: item.nextFollowUpDate,
      responseStatus: item.responseStatus,
      notes: item.notes,
    });
    setErrors({});
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingItem(null);
    setForm({
      companyId: companies[0]?.id ?? '',
      contactPerson: companies[0]?.hrName ?? '',
      contactHistory: '',
      lastContactDate: getTodayIso(),
      nextFollowUpDate: getTodayIso(),
      responseStatus: 'Pending Response',
      notes: '',
    });
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedCompany = form.companyId || companies[0]?.id || '';
    const next: Record<string, string> = {};
    if (!resolvedCompany) next.companyId = 'Select a company.';
    if (!form.contactPerson.trim()) next.contactPerson = 'Contact person is required.';
    if (!form.contactHistory.trim()) next.contactHistory = 'Contact summary is required.';
    if (!form.nextFollowUpDate) next.nextFollowUpDate = 'Next follow-up date is required.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      await onSaveFollowUp(
        {
          companyId: resolvedCompany,
          contactPerson: form.contactPerson.trim(),
          contactHistory: form.contactHistory.trim(),
          lastContactDate: form.lastContactDate || getTodayIso(),
          nextFollowUpDate: form.nextFollowUpDate,
          responseStatus: form.responseStatus,
          notes: form.notes.trim(),
        },
        editingItem?.id,
      );
      closeModal();
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkCompleted = async (item: HrFollowUp) => {
    await onSaveFollowUp(
      {
        companyId: item.companyId,
        contactPerson: item.contactPerson,
        contactHistory: item.contactHistory,
        lastContactDate: getTodayIso(),
        nextFollowUpDate: item.nextFollowUpDate,
        responseStatus: 'Completed',
        notes: item.notes,
      },
      item.id,
    );
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setSubmitting(true);
    try {
      await onDeleteFollowUp(deletingItem.id);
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
              placeholder="Search company, HR contact, or history..."
              className="pl-9"
            />
          </div>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | FollowUpStatus)}
            className="sm:w-48"
          >
            <option value="All">All Status</option>
            {FOLLOWUP_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </SelectInput>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {filtered.length} of {followUps.length} follow-ups
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No HR follow-ups logged"
            description="Keep track of every pending HR response, last contact summary, and next follow-up date."
            actionLabel="Add Follow-up"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto crm-scroll">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Company & Contact</th>
                  <th className="px-4 py-3">Contact History</th>
                  <th className="px-4 py-3">Last Contact</th>
                  <th className="px-4 py-3">Next Follow-up</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => {
                  const overdue =
                    item.responseStatus !== 'Completed' && isOverdue(item.nextFollowUpDate);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/90 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#0F1E3A]">
                          {companyMap.get(item.companyId)?.name ?? 'Company'}
                        </div>
                        <div className="text-xs text-slate-500">{item.contactPerson}</div>
                      </td>
                      <td className="px-4 py-3.5 max-w-sm">
                        <div className="text-xs text-slate-800 leading-relaxed">
                          {item.contactHistory}
                        </div>
                        {item.notes && (
                          <div className="text-xs text-slate-500 mt-0.5">Note: {item.notes}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDate(item.lastContactDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div
                          className={`font-mono text-xs tabular-nums font-semibold ${
                            overdue ? 'text-[#DC2626]' : 'text-slate-800'
                          }`}
                        >
                          {formatDate(item.nextFollowUpDate)}
                        </div>
                        {overdue && (
                          <div className="text-[11px] font-medium text-[#DC2626]">Overdue</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={item.responseStatus} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          {item.responseStatus !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() => handleMarkCompleted(item)}
                              className="rounded p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                              title="Mark Completed"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                            title="Edit Follow-up"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem(item)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                            title="Delete Follow-up"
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
        title={editingItem ? 'Edit HR Follow-up' : 'Add HR Follow-up'}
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
              form="followup-form"
              disabled={submitting}
              className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingItem ? 'Update Follow-up' : 'Save Follow-up'}
            </button>
          </>
        }
      >
        <form
          id="followup-form"
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <Field label="Company" required error={errors.companyId}>
            <SelectInput
              value={form.companyId || companies[0]?.id || ''}
              onChange={(e) => {
                const cid = e.target.value;
                const matched = companies.find((c) => c.id === cid);
                setForm((f) => ({
                  ...f,
                  companyId: cid,
                  contactPerson: matched ? matched.hrName : f.contactPerson,
                }));
              }}
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Contact Person" required error={errors.contactPerson}>
            <TextInput
              value={form.contactPerson}
              onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))}
              placeholder="HR representative name"
            />
          </Field>

          <Field label="Last Contact Date">
            <TextInput
              type="date"
              value={form.lastContactDate}
              onChange={(e) => setForm((f) => ({ ...f, lastContactDate: e.target.value }))}
              className="font-mono"
            />
          </Field>

          <Field label="Next Follow-up Date" required error={errors.nextFollowUpDate}>
            <TextInput
              type="date"
              value={form.nextFollowUpDate}
              onChange={(e) => setForm((f) => ({ ...f, nextFollowUpDate: e.target.value }))}
              className="font-mono"
            />
          </Field>

          <Field label="Response Status" className="sm:col-span-2">
            <SelectInput
              value={form.responseStatus}
              onChange={(e) =>
                setForm((f) => ({ ...f, responseStatus: e.target.value as FollowUpStatus }))
              }
            >
              {FOLLOWUP_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field
            label="Contact History Summary"
            required
            error={errors.contactHistory}
            className="sm:col-span-2"
          >
            <TextArea
              rows={3}
              value={form.contactHistory}
              onChange={(e) => setForm((f) => ({ ...f, contactHistory: e.target.value }))}
              placeholder="What was discussed and what is the expected next action?"
            />
          </Field>

          <Field label="Additional Notes" className="sm:col-span-2">
            <TextArea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Optional reminders..."
            />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingItem)}
        title="Delete Follow-up"
        message="Are you sure you want to delete this HR follow-up record?"
        loading={submitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingItem(null)}
      />
    </div>
  );
}
