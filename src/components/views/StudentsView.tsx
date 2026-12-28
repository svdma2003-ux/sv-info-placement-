import {
  Check,
  Download,
  Eye,
  FileDown,
  FileUp,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  downloadCsv,
  formatDate,
  generateNextCode,
  isValidEmail,
  isValidPhone,
  readFileAsDataUrl,
  triggerFileDownload,
} from '../../lib/utils';
import type {
  Company,
  Course,
  Interview,
  PlacementStatus,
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

interface StudentsViewProps {
  students: Student[];
  courses: Course[];
  companies: Company[];
  resumeShares: ResumeShare[];
  interviews: Interview[];
  selectedCourseFilter: string;
  onSelectCourseFilter: (courseId: string) => void;
  onSaveStudent: (
    payload: Omit<Student, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onNotifyError: (msg: string) => void;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

const PLACEMENT_STATUSES: PlacementStatus[] = [
  'Ready',
  'Shortlisted',
  'Interviewing',
  'Placed',
  'On Hold',
];

const MAX_RESUME_BYTES = 2 * 1024 * 1024; // 2 MB

interface StudentFormState {
  studentCode: string;
  fullName: string;
  mobile: string;
  email: string;
  qualification: string;
  college: string;
  passedOutYear: string;
  courseIds: string[];
  technicalSkills: string;
  experience: string;
  expectedSalary: string;
  resumeFileName: string | null;
  resumeFileType: string | null;
  resumeDataUrl: string | null;
  placementStatus: PlacementStatus;
  notes: string;
}

const EMPTY_FORM: StudentFormState = {
  studentCode: '',
  fullName: '',
  mobile: '',
  email: '',
  qualification: '',
  college: '',
  passedOutYear: String(new Date().getFullYear()),
  courseIds: [],
  technicalSkills: '',
  experience: 'Fresher',
  expectedSalary: '',
  resumeFileName: null,
  resumeFileType: null,
  resumeDataUrl: null,
  placementStatus: 'Ready',
  notes: '',
};

export function StudentsView({
  students,
  courses,
  companies,
  resumeShares,
  interviews,
  selectedCourseFilter,
  onSelectCourseFilter,
  onSaveStudent,
  onDeleteStudent,
  onNotifyError,
  modalOpen,
  setModalOpen,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | PlacementStatus>('All');
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof StudentFormState, string>>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  // Dynamic course filter buttons — strictly derived from courses table (zero hardcoded names!)
  const dynamicCourseFilters = useMemo(() => {
    return courses
      .map((course) => ({
        course,
        count: students.filter((s) => s.courseIds.includes(course.id)).length,
      }))
      .filter(({ course, count }) => course.status === 'Active' || count > 0);
  }, [courses, students]);

  // Courses selectable in Add/Edit form: all Active courses + any inactive course already assigned to the edited student
  const selectableCourses = useMemo(() => {
    return courses.filter(
      (c) => c.status === 'Active' || (editingStudent?.courseIds.includes(c.id) ?? false),
    );
  }, [courses, editingStudent]);

  const yearOptions = useMemo(() => {
    const years = new Set<number>(students.map((s) => s.passedOutYear));
    return Array.from(years).sort((a, b) => b - a);
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((student) => {
      if (selectedCourseFilter !== 'ALL' && !student.courseIds.includes(selectedCourseFilter)) {
        return false;
      }
      if (yearFilter !== 'All' && String(student.passedOutYear) !== yearFilter) {
        return false;
      }
      if (statusFilter !== 'All' && student.placementStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const courseNames = student.courseIds
        .map((id) => courseMap.get(id)?.name ?? '')
        .join(' ')
        .toLowerCase();
      return (
        student.fullName.toLowerCase().includes(q) ||
        student.studentCode.toLowerCase().includes(q) ||
        student.email.toLowerCase().includes(q) ||
        student.mobile.toLowerCase().includes(q) ||
        student.college.toLowerCase().includes(q) ||
        student.qualification.toLowerCase().includes(q) ||
        student.technicalSkills.toLowerCase().includes(q) ||
        courseNames.includes(q)
      );
    });
  }, [students, selectedCourseFilter, yearFilter, statusFilter, search, courseMap]);

  const hasActiveFilters =
    selectedCourseFilter !== 'ALL' ||
    yearFilter !== 'All' ||
    statusFilter !== 'All' ||
    search.trim() !== '';

  const openCreateModal = () => {
    setEditingStudent(null);
    setForm({
      ...EMPTY_FORM,
      studentCode: generateNextCode(
        'SV-STU',
        students.map((s) => s.studentCode),
      ),
      passedOutYear: String(new Date().getFullYear()),
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setForm({
      studentCode: student.studentCode,
      fullName: student.fullName,
      mobile: student.mobile,
      email: student.email,
      qualification: student.qualification,
      college: student.college,
      passedOutYear: String(student.passedOutYear),
      courseIds: [...student.courseIds],
      technicalSkills: student.technicalSkills,
      experience: student.experience,
      expectedSalary: student.expectedSalary,
      resumeFileName: student.resumeFileName,
      resumeFileType: student.resumeFileType,
      resumeDataUrl: student.resumeDataUrl,
      placementStatus: student.placementStatus,
      notes: student.notes,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setEditingStudent(null);
    setForm(EMPTY_FORM);
    setErrors({});
  };

  const toggleCourseSelection = (courseId: string) => {
    setForm((prev) => {
      const exists = prev.courseIds.includes(courseId);
      const next = exists
        ? prev.courseIds.filter((id) => id !== courseId)
        : [...prev.courseIds, courseId];
      return { ...prev, courseIds: next };
    });
    setErrors((prev) => ({ ...prev, courseIds: undefined }));
  };

  const handleResumeChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_RESUME_BYTES) {
      onNotifyError('Resume file must be 2 MB or smaller.');
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({
        ...prev,
        resumeFileName: file.name,
        resumeFileType: file.type || 'application/octet-stream',
        resumeDataUrl: dataUrl,
      }));
    } catch {
      onNotifyError('Failed to read the selected resume file.');
    }
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof StudentFormState, string>> = {};
    const code =
      form.studentCode.trim() ||
      generateNextCode(
        'SV-STU',
        students.map((s) => s.studentCode),
      );
    if (!code) next.studentCode = 'Student ID is required.';
    if (!form.fullName.trim()) next.fullName = 'Full name is required.';
    if (!form.mobile.trim() || !isValidPhone(form.mobile)) {
      next.mobile = 'Enter a valid mobile number (10–15 digits).';
    }
    if (!form.email.trim() || !isValidEmail(form.email)) {
      next.email = 'Enter a valid email address.';
    }
    if (!form.qualification.trim()) next.qualification = 'Qualification is required.';
    if (!form.college.trim()) next.college = 'College name is required.';
    const yearNum = Number(form.passedOutYear);
    if (!Number.isInteger(yearNum) || yearNum < 1990 || yearNum > 2035) {
      next.passedOutYear = 'Enter a valid passed-out year.';
    }
    if (form.courseIds.length === 0) {
      next.courseIds = 'Assign at least one course.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const resolvedCode =
        form.studentCode.trim() ||
        generateNextCode(
          'SV-STU',
          students.map((s) => s.studentCode),
        );
      await onSaveStudent(
        {
          studentCode: resolvedCode,
          fullName: form.fullName.trim(),
          mobile: form.mobile.trim(),
          email: form.email.trim(),
          qualification: form.qualification.trim(),
          college: form.college.trim(),
          passedOutYear: Number(form.passedOutYear),
          courseIds: form.courseIds,
          technicalSkills: form.technicalSkills.trim(),
          experience: form.experience.trim() || 'Fresher',
          expectedSalary: form.expectedSalary.trim(),
          resumeFileName: form.resumeFileName,
          resumeFileType: form.resumeFileType,
          resumeDataUrl: form.resumeDataUrl,
          placementStatus: form.placementStatus,
          notes: form.notes.trim(),
        },
        editingStudent?.id,
      );
      handleCloseModal();
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Student ID',
      'Full Name',
      'Mobile',
      'Email',
      'Qualification',
      'College',
      'Passed-out Year',
      'Courses',
      'Technical Skills',
      'Experience',
      'Expected Salary',
      'Placement Status',
      'Resume Uploaded',
    ];
    const rows = filteredStudents.map((s) => [
      s.studentCode,
      s.fullName,
      s.mobile,
      s.email,
      s.qualification,
      s.college,
      s.passedOutYear,
      s.courseIds.map((id) => courseMap.get(id)?.name ?? '').filter(Boolean).join('; '),
      s.technicalSkills,
      s.experience,
      s.expectedSalary,
      s.placementStatus,
      s.resumeFileName ? s.resumeFileName : 'No',
    ]);
    downloadCsv('sv-infotech-students.csv', headers, rows);
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    setSubmitting(true);
    try {
      await onDeleteStudent(deletingStudent.id);
      setDeletingStudent(null);
    } finally {
      setSubmitting(false);
    }
  };

  const studentResumes = viewingStudent
    ? resumeShares.filter((r) => r.studentId === viewingStudent.id)
    : [];
  const studentInterviews = viewingStudent
    ? interviews.filter((i) => i.studentId === viewingStudent.id)
    : [];

  return (
    <div className="space-y-5">
      {/* Dynamic Course Filter Bar — Automatically synced with Courses table */}
      <section
        className="rounded-lg border border-slate-200 bg-white p-4"
        aria-label="Filter students by course"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectCourseFilter('ALL')}
            className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCourseFilter === 'ALL'
                ? 'border-[#0F1E3A] bg-[#0F1E3A] text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
            }`}
          >
            <span>All Courses</span>
            <span
              className={`font-mono tabular-nums ${
                selectedCourseFilter === 'ALL' ? 'text-slate-200' : 'text-slate-500'
              }`}
            >
              {students.length}
            </span>
          </button>

          {dynamicCourseFilters.map(({ course, count }) => {
            const active = selectedCourseFilter === course.id;
            return (
              <button
                key={course.id}
                type="button"
                onClick={() => onSelectCourseFilter(course.id)}
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#0F1E3A] bg-[#0F1E3A] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span>
                  {course.name}
                  {course.status === 'Inactive' ? ' (Inactive)' : ''}
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    active ? 'text-slate-200' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Search, Secondary Filters, Export */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 xl:flex xl:items-center gap-3 flex-1">
          <div className="relative xl:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, email, skills..."
              className="pl-9"
            />
          </div>

          <SelectInput
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            aria-label="Filter by passed-out year"
            className="xl:w-44"
          >
            <option value="All">All Years</option>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>
                Batch {y}
              </option>
            ))}
          </SelectInput>

          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | PlacementStatus)}
            aria-label="Filter by placement status"
            className="xl:w-48"
          >
            <option value="All">All Placement Status</option>
            {PLACEMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </SelectInput>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setYearFilter('All');
                setStatusFilter('All');
                onSelectCourseFilter('ALL');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
            {filteredStudents.length} of {students.length} students
          </span>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-[#0F1E3A] hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Students Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filteredStudents.length === 0 ? (
          <EmptyState
            title="No matching students"
            description="Adjust your active course or search filters, or register a new student profile."
            actionLabel="Add New Student"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto crm-scroll">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Student ID</th>
                  <th className="px-4 py-3">Student & Contact</th>
                  <th className="px-4 py-3">Qualification & Batch</th>
                  <th className="px-4 py-3">Assigned Courses</th>
                  <th className="px-4 py-3">Skills / Exp.</th>
                  <th className="px-4 py-3">Resume</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.map((student) => {
                  const assignedCourses = student.courseIds
                    .map((id) => courseMap.get(id)?.name)
                    .filter(Boolean) as string[];
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/90 transition-colors align-top">
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {student.studentCode}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#0F1E3A]">{student.fullName}</div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                          {student.mobile}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-[200px]">
                          {student.email}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-slate-800 font-medium">{student.qualification}</div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[190px]">
                          {student.college}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          Batch {student.passedOutYear}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 max-w-[220px]">
                        {assignedCourses.length > 0 ? (
                          <div className="text-xs font-medium text-[#0F1E3A] leading-relaxed">
                            {assignedCourses.join(' · ')}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 max-w-[200px]">
                        <div className="text-xs text-slate-700 line-clamp-2">
                          {student.technicalSkills || '—'}
                        </div>
                        <div className="text-xs text-slate-500 mt-1 tabular-nums">
                          {student.experience || 'Fresher'}
                          {student.expectedSalary ? ` · ${student.expectedSalary}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {student.resumeDataUrl && student.resumeFileName ? (
                          <button
                            type="button"
                            onClick={() =>
                              triggerFileDownload(student.resumeFileName!, student.resumeDataUrl!)
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F1E3A] hover:text-[#DC2626]"
                            title={`Download ${student.resumeFileName}`}
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditModal(student)}
                            className="text-xs text-slate-400 hover:text-[#0F1E3A]"
                          >
                            Upload
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={student.placementStatus} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingStudent(student)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                            title="View Student"
                            aria-label={`View ${student.fullName}`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(student)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                            title="Edit Student"
                            aria-label={`Edit ${student.fullName}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingStudent(student)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                            title="Delete Student"
                            aria-label={`Delete ${student.fullName}`}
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

      {/* Add / Edit Student Modal */}
      <Modal
        open={modalOpen}
        onClose={handleCloseModal}
        title={editingStudent ? 'Edit Student Profile' : 'Add New Student'}
        subtitle="Assign one or multiple active SV InfoTech courses and upload the student resume."
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={handleCloseModal}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="student-form"
              disabled={submitting}
              className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingStudent ? 'Update Student' : 'Save Student'}
            </button>
          </>
        }
      >
        <form
          id="student-form"
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <Field label="Student ID" required error={errors.studentCode}>
            <TextInput
              value={
                form.studentCode ||
                (editingStudent
                  ? ''
                  : generateNextCode(
                      'SV-STU',
                      students.map((s) => s.studentCode),
                    ))
              }
              onChange={(e) => setForm((f) => ({ ...f, studentCode: e.target.value }))}
              className="font-mono"
            />
          </Field>

          <Field label="Placement Status" required>
            <SelectInput
              value={form.placementStatus}
              onChange={(e) =>
                setForm((f) => ({ ...f, placementStatus: e.target.value as PlacementStatus }))
              }
            >
              {PLACEMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Full Name" required error={errors.fullName}>
            <TextInput
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="e.g. Rohan Deshmukh"
            />
          </Field>

          <Field label="Mobile Number" required error={errors.mobile}>
            <TextInput
              value={form.mobile}
              onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
              placeholder="9876543210"
              className="font-mono"
            />
          </Field>

          <Field label="Email Address" required error={errors.email}>
            <TextInput
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="student@example.com"
            />
          </Field>

          <Field label="Qualification" required error={errors.qualification}>
            <TextInput
              value={form.qualification}
              onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))}
              placeholder="e.g. B.Tech Computer Science"
            />
          </Field>

          <Field label="College / University" required error={errors.college}>
            <TextInput
              value={form.college}
              onChange={(e) => setForm((f) => ({ ...f, college: e.target.value }))}
              placeholder="e.g. Pune Institute of Computer Technology"
            />
          </Field>

          <Field label="Passed-out Year" required error={errors.passedOutYear}>
            <TextInput
              type="number"
              min={1990}
              max={2035}
              value={form.passedOutYear}
              onChange={(e) => setForm((f) => ({ ...f, passedOutYear: e.target.value }))}
              className="font-mono"
            />
          </Field>

          {/* Multi-course assignment selector */}
          <Field
            label="Assigned Courses (Select one or multiple)"
            required
            error={errors.courseIds}
            className="sm:col-span-2"
          >
            {selectableCourses.length === 0 ? (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                No active courses available. Add or activate a course in Course Management first.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {selectableCourses.map((course) => {
                  const selected = form.courseIds.includes(course.id);
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => toggleCourseSelection(course.id)}
                      className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        selected
                          ? 'border-[#0F1E3A] bg-[#0F1E3A]/5 text-[#0F1E3A]'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">
                        {course.name}
                        {course.status === 'Inactive' ? ' (Inactive)' : ''}
                      </span>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          selected
                            ? 'border-[#0F1E3A] bg-[#0F1E3A] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Field>

          <Field label="Technical Skills" className="sm:col-span-2">
            <TextInput
              value={form.technicalSkills}
              onChange={(e) => setForm((f) => ({ ...f, technicalSkills: e.target.value }))}
              placeholder="e.g. Java, Spring Boot, React, SQL, Git"
            />
          </Field>

          <Field label="Experience">
            <TextInput
              value={form.experience}
              onChange={(e) => setForm((f) => ({ ...f, experience: e.target.value }))}
              placeholder="e.g. Fresher or 1 Year"
            />
          </Field>

          <Field label="Expected Salary">
            <TextInput
              value={form.expectedSalary}
              onChange={(e) => setForm((f) => ({ ...f, expectedSalary: e.target.value }))}
              placeholder="e.g. 4.5 LPA"
            />
          </Field>

          {/* Resume Upload */}
          <Field
            label="Resume Upload (PDF, DOC, DOCX · Max 2 MB)"
            className="sm:col-span-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleResumeChange}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0F1E3A] hover:bg-slate-100"
              >
                <FileUp className="h-3.5 w-3.5" />
                {form.resumeFileName ? 'Replace Resume' : 'Choose File'}
              </button>
              {form.resumeFileName ? (
                <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
                  <span className="font-medium truncate max-w-[260px]">{form.resumeFileName}</span>
                  {form.resumeDataUrl && (
                    <button
                      type="button"
                      onClick={() => triggerFileDownload(form.resumeFileName!, form.resumeDataUrl!)}
                      className="text-[#0F1E3A] hover:text-[#DC2626] underline"
                    >
                      Download
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({
                        ...prev,
                        resumeFileName: null,
                        resumeFileType: null,
                        resumeDataUrl: null,
                      }));
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-slate-400 hover:text-[#DC2626]"
                    aria-label="Remove resume"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-500">No resume uploaded yet.</span>
              )}
            </div>
          </Field>

          <Field label="Placement Notes" className="sm:col-span-2">
            <TextArea
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Mock interview feedback, preferences, or remarks..."
              rows={2}
            />
          </Field>
        </form>
      </Modal>

      {/* View Student Details Modal */}
      <Modal
        open={Boolean(viewingStudent)}
        onClose={() => setViewingStudent(null)}
        title={viewingStudent?.fullName ?? 'Student Details'}
        subtitle={
          viewingStudent
            ? `${viewingStudent.studentCode} · ${viewingStudent.qualification} · Batch ${viewingStudent.passedOutYear}`
            : undefined
        }
        size="lg"
        footer={
          viewingStudent && (
            <>
              {viewingStudent.resumeDataUrl && viewingStudent.resumeFileName && (
                <button
                  type="button"
                  onClick={() =>
                    triggerFileDownload(
                      viewingStudent.resumeFileName!,
                      viewingStudent.resumeDataUrl!,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#0F1E3A] hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" />
                  Download Resume
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = viewingStudent;
                  setViewingStudent(null);
                  openEditModal(target);
                }}
                className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C]"
              >
                Edit Profile
              </button>
            </>
          )
        }
      >
        {viewingStudent && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-slate-200 pb-5 text-sm">
              <div>
                <div className="text-xs text-slate-500">Mobile</div>
                <div className="mt-0.5 font-mono tabular-nums text-slate-900">
                  {viewingStudent.mobile}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Email</div>
                <div className="mt-0.5 text-slate-900 break-all">{viewingStudent.email}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Placement Status</div>
                <div className="mt-0.5">
                  <StatusText status={viewingStudent.placementStatus} />
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">College</div>
                <div className="mt-0.5 text-slate-900">{viewingStudent.college}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Experience</div>
                <div className="mt-0.5 text-slate-900">{viewingStudent.experience}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Expected Salary</div>
                <div className="mt-0.5 font-mono tabular-nums text-slate-900">
                  {viewingStudent.expectedSalary || '—'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <h3 className="text-xs font-semibold text-slate-500">Assigned Courses</h3>
                <p className="mt-1.5 text-sm font-medium text-[#0F1E3A]">
                  {viewingStudent.courseIds
                    .map((id) => courseMap.get(id)?.name)
                    .filter(Boolean)
                    .join(' · ') || 'No courses assigned'}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500">Technical Skills</h3>
                <p className="mt-1.5 text-sm text-slate-800">
                  {viewingStudent.technicalSkills || '—'}
                </p>
              </div>
            </div>

            {viewingStudent.notes && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500">Notes</h3>
                <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                  {viewingStudent.notes}
                </p>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Resume Sharing History ({studentResumes.length})
              </h3>
              {studentResumes.length === 0 ? (
                <p className="text-sm text-slate-500">No resumes shared for this student yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {studentResumes.map((share) => (
                    <div
                      key={share.id}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F1E3A] truncate">
                          {companyMap.get(share.companyId)?.name ?? 'Company'} · {share.jobPosition}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          Shared {formatDate(share.dateShared)}
                        </div>
                      </div>
                      <StatusText status={share.hrResponse} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Interviews ({studentInterviews.length})
              </h3>
              {studentInterviews.length === 0 ? (
                <p className="text-sm text-slate-500">No interviews recorded for this student yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {studentInterviews.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F1E3A] truncate">
                          {companyMap.get(item.companyId)?.name ?? 'Company'} · {item.jobPosition}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {formatDate(item.interviewDate)} · {item.interviewTime} · {item.attendance}
                        </div>
                      </div>
                      <StatusText status={item.result} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingStudent)}
        title="Delete Student"
        message={
          deletingStudent
            ? `Are you sure you want to permanently delete "${deletingStudent.fullName}" (${deletingStudent.studentCode}) along with linked resume sharing and interview entries?`
            : ''
        }
        loading={submitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingStudent(null)}
      />
    </div>
  );
}
