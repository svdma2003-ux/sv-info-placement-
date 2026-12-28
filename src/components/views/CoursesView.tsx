import { Eye, Pencil, Power, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDate, generateNextCode } from '../../lib/utils';
import type { Course, CourseStatus, Student } from '../../types/crm';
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

interface CoursesViewProps {
  courses: Course[];
  students: Student[];
  onSaveCourse: (
    payload: Omit<Course, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteCourse: (id: string) => Promise<void>;
  onViewCourseStudents: (courseId: string) => void;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

interface CourseFormState {
  courseCode: string;
  name: string;
  category: string;
  duration: string;
  description: string;
  status: CourseStatus;
}

const DEFAULT_CATEGORIES = [
  'Software Development',
  'Data & AI',
  'Quality Assurance',
  'Infrastructure',
  'Cloud Computing',
  'Cybersecurity',
  'Design & UI/UX',
  'Business & ERP',
];

export function CoursesView({
  courses,
  students,
  onSaveCourse,
  onDeleteCourse,
  onViewCourseStudents,
  modalOpen,
  setModalOpen,
}: CoursesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | CourseStatus>('All');
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [viewingCourse, setViewingCourse] = useState<Course | null>(null);
  const [deletingCourse, setDeletingCourse] = useState<Course | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<CourseFormState>({
    courseCode: '',
    name: '',
    category: 'Software Development',
    duration: '',
    description: '',
    status: 'Active',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof CourseFormState, string>>>({});

  const enrolledCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const course of courses) {
      map.set(
        course.id,
        students.filter((s) => s.courseIds.includes(course.id)).length,
      );
    }
    return map;
  }, [courses, students]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((course) => {
      if (statusFilter !== 'All' && course.status !== statusFilter) return false;
      if (!q) return true;
      return (
        course.name.toLowerCase().includes(q) ||
        course.courseCode.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q) ||
        course.description.toLowerCase().includes(q)
      );
    });
  }, [courses, search, statusFilter]);

  const openCreateModal = () => {
    setEditingCourse(null);
    setForm({
      courseCode: generateNextCode(
        'SV-CRS',
        courses.map((c) => c.courseCode),
      ),
      name: '',
      category: 'Software Development',
      duration: '4 Months',
      description: '',
      status: 'Active',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (course: Course) => {
    setEditingCourse(course);
    setForm({
      courseCode: course.courseCode,
      name: course.name,
      category: course.category,
      duration: course.duration,
      description: course.description,
      status: course.status,
    });
    setErrors({});
    setModalOpen(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof CourseFormState, string>> = {};
    const code =
      form.courseCode.trim() ||
      generateNextCode(
        'SV-CRS',
        courses.map((c) => c.courseCode),
      );
    if (!code) next.courseCode = 'Course ID is required.';
    if (!form.name.trim()) next.name = 'Course name is required.';
    if (!form.category.trim()) next.category = 'Category is required.';
    if (!form.duration.trim()) next.duration = 'Duration is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const code =
        form.courseCode.trim() ||
        generateNextCode(
          'SV-CRS',
          courses.map((c) => c.courseCode),
        );
      await onSaveCourse(
        {
          courseCode: code,
          name: form.name.trim(),
          category: form.category.trim(),
          duration: form.duration.trim(),
          description: form.description.trim(),
          status: form.status,
        },
        editingCourse?.id,
      );
      handleModalClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (course: Course) => {
    const nextStatus: CourseStatus = course.status === 'Active' ? 'Inactive' : 'Active';
    await onSaveCourse(
      {
        courseCode: course.courseCode,
        name: course.name,
        category: course.category,
        duration: course.duration,
        description: course.description,
        status: nextStatus,
      },
      course.id,
    );
  };

  const handleConfirmDelete = async () => {
    if (!deletingCourse) return;
    setSubmitting(true);
    try {
      await onDeleteCourse(deletingCourse.id);
      setDeletingCourse(null);
    } finally {
      setSubmitting(false);
    }
  };

  // Sync form defaults if opened externally from header button
  const handleModalClose = () => {
    setModalOpen(false);
    setEditingCourse(null);
    setForm({
      courseCode: '',
      name: '',
      category: 'Software Development',
      duration: '4 Months',
      description: '',
      status: 'Active',
    });
    setErrors({});
  };

  const viewingEnrolledStudents = viewingCourse
    ? students.filter((s) => s.courseIds.includes(viewingCourse.id))
    : [];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses by name, ID, or category..."
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 w-fit">
            {(['All', 'Active', 'Inactive'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-[#0F1E3A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F1E3A]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
          {filteredCourses.length} of {courses.length} courses
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filteredCourses.length === 0 ? (
          <EmptyState
            title="No courses found"
            description="Create a new training course to automatically add it to the Add Student form and dynamic course filters."
            actionLabel="Add New Course"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto crm-scroll">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Course ID</th>
                  <th className="px-4 py-3">Course Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3 text-right">Enrolled</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredCourses.map((course) => {
                  const count = enrolledCountMap.get(course.id) ?? 0;
                  return (
                    <tr key={course.id} className="hover:bg-slate-50/90 transition-colors">
                      <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {course.courseCode}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#0F1E3A]">{course.name}</div>
                        <div className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                          {course.description || 'No description provided'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                        {course.category}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                        {course.duration}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onViewCourseStudents(course.id)}
                          className="font-mono text-sm font-semibold tabular-nums text-[#0F1E3A] hover:text-[#DC2626] underline-offset-2 hover:underline"
                          title="Filter students enrolled in this course"
                        >
                          {count}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={course.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingCourse(course)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                            title="View Course Details"
                            aria-label={`View ${course.name}`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(course)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F1E3A]"
                            title="Edit Course"
                            aria-label={`Edit ${course.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(course)}
                            className={`rounded p-1.5 hover:bg-slate-100 ${
                              course.status === 'Active'
                                ? 'text-emerald-700 hover:text-amber-700'
                                : 'text-slate-400 hover:text-emerald-700'
                            }`}
                            title={
                              course.status === 'Active' ? 'Deactivate Course' : 'Activate Course'
                            }
                            aria-label={
                              course.status === 'Active'
                                ? `Deactivate ${course.name}`
                                : `Activate ${course.name}`
                            }
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCourse(course)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                            title="Delete Course"
                            aria-label={`Delete ${course.name}`}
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

      {/* Create / Edit Course Modal */}
      <Modal
        open={modalOpen}
        onClose={handleModalClose}
        title={editingCourse ? 'Edit Course' : 'Add New Course'}
        subtitle={
          editingCourse
            ? 'Updates apply immediately to student records and dynamic filters.'
            : 'Active courses automatically appear in the Add Student form and course filters.'
        }
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={handleModalClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="course-form"
              disabled={submitting}
              className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingCourse ? 'Update Course' : 'Save Course'}
            </button>
          </>
        }
      >
        <form
          id="course-form"
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <Field label="Course ID" required error={errors.courseCode}>
            <TextInput
              value={form.courseCode || (editingCourse ? '' : generateNextCode('SV-CRS', courses.map((c) => c.courseCode)))}
              onChange={(e) => setForm((f) => ({ ...f, courseCode: e.target.value }))}
              placeholder="SV-CRS-007"
              className="font-mono"
            />
          </Field>

          <Field label="Course Status" required>
            <SelectInput
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as CourseStatus }))}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectInput>
          </Field>

          <Field label="Course Name" required error={errors.name} className="sm:col-span-2">
            <TextInput
              value={form.name}
              onChange={(e) => {
                const nextCode =
                  form.courseCode ||
                  generateNextCode(
                    'SV-CRS',
                    courses.map((c) => c.courseCode),
                  );
                setForm((f) => ({ ...f, courseCode: nextCode, name: e.target.value }));
              }}
              placeholder="e.g. Cybersecurity Fundamentals"
            />
          </Field>

          <Field label="Course Category" required error={errors.category}>
            <TextInput
              list="sv-course-categories"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              placeholder="e.g. Software Development"
            />
            <datalist id="sv-course-categories">
              {DEFAULT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </Field>

          <Field label="Course Duration" required error={errors.duration}>
            <TextInput
              value={form.duration}
              onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
              placeholder="e.g. 6 Months"
            />
          </Field>

          <Field label="Course Description" className="sm:col-span-2">
            <TextArea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Outline key modules, tools, and placement outcomes..."
              rows={4}
            />
          </Field>
        </form>
      </Modal>

      {/* View Course Details Modal */}
      <Modal
        open={Boolean(viewingCourse)}
        onClose={() => setViewingCourse(null)}
        title={viewingCourse?.name ?? 'Course Details'}
        subtitle={
          viewingCourse
            ? `${viewingCourse.courseCode} · ${viewingCourse.category} · ${viewingCourse.duration}`
            : undefined
        }
        size="md"
        footer={
          viewingCourse && (
            <>
              <button
                type="button"
                onClick={() => {
                  const target = viewingCourse;
                  setViewingCourse(null);
                  openEditModal(target);
                }}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#0F1E3A] hover:bg-slate-50"
              >
                Edit Course
              </button>
              <button
                type="button"
                onClick={() => {
                  onViewCourseStudents(viewingCourse.id);
                  setViewingCourse(null);
                }}
                className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C]"
              >
                View Enrolled Students
              </button>
            </>
          )
        }
      >
        {viewingCourse && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-slate-200 pb-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Status</div>
                <div className="mt-1">
                  <StatusText status={viewingCourse.status} />
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Duration</div>
                <div className="mt-1 font-medium text-slate-900">{viewingCourse.duration}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Enrolled</div>
                <div className="mt-1 font-mono font-semibold tabular-nums text-[#0F1E3A]">
                  {viewingEnrolledStudents.length}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Added</div>
                <div className="mt-1 font-mono text-xs tabular-nums text-slate-700">
                  {formatDate(viewingCourse.createdAt)}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-500">Description</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {viewingCourse.description || 'No description added for this course.'}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Enrolled Students ({viewingEnrolledStudents.length})
              </h3>
              {viewingEnrolledStudents.length === 0 ? (
                <p className="text-sm text-slate-500">No students assigned to this course yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {viewingEnrolledStudents.map((stu) => (
                    <div
                      key={stu.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F1E3A] truncate">{stu.fullName}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {stu.studentCode} · {stu.passedOutYear}
                        </div>
                      </div>
                      <StatusText status={stu.placementStatus} />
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
        open={Boolean(deletingCourse)}
        title="Delete Course"
        message={
          deletingCourse
            ? `Are you sure you want to delete "${deletingCourse.name}"? ${
                (enrolledCountMap.get(deletingCourse.id) ?? 0) > 0
                  ? `This will remove this course assignment from ${enrolledCountMap.get(deletingCourse.id)} enrolled student(s). Student records will be preserved.`
                  : 'This action cannot be undone.'
              }`
            : ''
        }
        loading={submitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingCourse(null)}
      />
    </div>
  );
}
