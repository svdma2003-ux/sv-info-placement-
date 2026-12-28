import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { ToastContainer } from './components/ui/ToastContainer';
import { CompaniesView } from './components/views/CompaniesView';
import { CoursesView } from './components/views/CoursesView';
import { DashboardView } from './components/views/DashboardView';
import { FollowUpsView } from './components/views/FollowUpsView';
import { InterviewsView } from './components/views/InterviewsView';
import { ReportsView } from './components/views/ReportsView';
import { ResumeSharingView } from './components/views/ResumeSharingView';
import { StudentsView } from './components/views/StudentsView';
import { VacanciesView } from './components/views/VacanciesView';
import { downloadCsv, generateId } from './lib/utils';
import {
  addCompanyCommunication,
  deleteCompany,
  deleteCourse,
  deleteFollowUp,
  deleteInterview,
  deleteResumeShare,
  deleteStudent,
  deleteVacancy,
  loadCrmSnapshot,
  saveCompany,
  saveCourse,
  saveFollowUp,
  saveInterview,
  saveResumeShare,
  saveStudent,
  saveVacancy,
} from './services/crmService';
import type {
  Company,
  CompanyCommunication,
  Course,
  CrmSnapshot,
  HrFollowUp,
  Interview,
  JobVacancy,
  NavSection,
  ResumeShare,
  Student,
  ToastMessage,
} from './types/crm';

const SECTION_META: Record<NavSection, { title: string; subtitle: string; cta?: string }> = {
  dashboard: {
    title: 'Placement Dashboard',
    subtitle: 'Overview of SV InfoTech training batches, hiring pipeline, and placements',
    cta: 'Add Student',
  },
  students: {
    title: 'Student Management',
    subtitle: 'Manage student profiles, multi-course assignments, resumes, and placement status',
    cta: 'Add Student',
  },
  courses: {
    title: 'Course Management',
    subtitle: 'Create, edit, activate, or deactivate training courses dynamically',
    cta: 'Add Course',
  },
  companies: {
    title: 'Partner Companies',
    subtitle: 'HR contacts, company details, and communication history logs',
    cta: 'Add Company',
  },
  vacancies: {
    title: 'Job Vacancies',
    subtitle: 'Track open hiring positions, skill requirements, salary packages, and openings',
    cta: 'Add Vacancy',
  },
  resumes: {
    title: 'Resume Sharing',
    subtitle: 'Log student resumes sent to companies and monitor HR responses',
    cta: 'Share Resume',
  },
  interviews: {
    title: 'Interviews',
    subtitle: 'Schedule interviews and track attendance, results, and panel feedback',
    cta: 'Schedule Interview',
  },
  followups: {
    title: 'HR Follow-ups',
    subtitle: 'Stay ahead of pending HR responses and upcoming follow-up dates',
    cta: 'Add Follow-up',
  },
  reports: {
    title: 'Placement Reports',
    subtitle: 'Course-wise, company-wise, and monthly placement statistics',
  },
};

export default function App() {
  const [data, setData] = useState<CrmSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('ALL');

  // Section create-modal triggers controlled from TopHeader / Dashboard Quick Actions
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [vacancyModalOpen, setVacancyModalOpen] = useState(false);
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [interviewModalOpen, setInterviewModalOpen] = useState(false);
  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);
  const [prefillVacancy, setPrefillVacancy] = useState<JobVacancy | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = generateId();
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const snapshot = await loadCrmSnapshot();
      setData(snapshot);
      setLoadError(null);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load CRM data.';
      setLoadError(msg);
      pushToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Handlers
  const handleSaveCourse = async (
    payload: Omit<Course, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    try {
      await saveCourse(payload, existingId);
      await refreshData();
      pushToast(
        'success',
        existingId ? `Course "${payload.name}" updated.` : `Course "${payload.name}" added.`,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to save course.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleDeleteCourse = async (id: string) => {
    try {
      await deleteCourse(id);
      if (selectedCourseFilter === id) setSelectedCourseFilter('ALL');
      await refreshData();
      pushToast('success', 'Course deleted successfully.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to delete course.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleSaveStudent = async (
    payload: Omit<Student, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    try {
      await saveStudent(payload, existingId);
      await refreshData();
      pushToast(
        'success',
        existingId
          ? `Student "${payload.fullName}" updated.`
          : `Student "${payload.fullName}" added.`,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to save student.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleDeleteStudent = async (id: string) => {
    try {
      await deleteStudent(id);
      await refreshData();
      pushToast('success', 'Student deleted successfully.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to delete student.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleSaveCompany = async (
    payload: Omit<Company, 'id' | 'communications' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    try {
      await saveCompany(payload, existingId);
      await refreshData();
      pushToast(
        'success',
        existingId ? `Company "${payload.name}" updated.` : `Company "${payload.name}" added.`,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to save company.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleDeleteCompany = async (id: string) => {
    try {
      await deleteCompany(id);
      await refreshData();
      pushToast('success', 'Company deleted successfully.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to delete company.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleAddCommunication = async (
    companyId: string,
    payload: Omit<CompanyCommunication, 'id' | 'companyId' | 'communicatedAt'>,
  ) => {
    try {
      await addCompanyCommunication(companyId, payload);
      await refreshData();
      pushToast('success', 'Communication entry added.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to add communication log.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleSaveVacancy = async (
    payload: Omit<JobVacancy, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    try {
      await saveVacancy(payload, existingId);
      await refreshData();
      pushToast('success', existingId ? 'Job vacancy updated.' : 'Job vacancy posted.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to save vacancy.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleDeleteVacancy = async (id: string) => {
    try {
      await deleteVacancy(id);
      await refreshData();
      pushToast('success', 'Job vacancy deleted.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to delete vacancy.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleSaveResumeShare = async (
    payload: Omit<ResumeShare, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    try {
      await saveResumeShare(payload, existingId);
      await refreshData();
      pushToast('success', existingId ? 'Resume share updated.' : 'Resume share logged.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to save resume share.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleDeleteResumeShare = async (id: string) => {
    try {
      await deleteResumeShare(id);
      await refreshData();
      pushToast('success', 'Resume share deleted.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to delete resume share.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleSaveInterview = async (
    payload: Omit<Interview, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    markStudentPlaced?: boolean,
  ) => {
    try {
      await saveInterview(payload, existingId, markStudentPlaced);
      await refreshData();
      pushToast(
        'success',
        markStudentPlaced
          ? 'Interview saved and student marked as Placed.'
          : existingId
            ? 'Interview updated.'
            : 'Interview scheduled.',
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to save interview.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleDeleteInterview = async (id: string) => {
    try {
      await deleteInterview(id);
      await refreshData();
      pushToast('success', 'Interview deleted.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to delete interview.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleSaveFollowUp = async (
    payload: Omit<HrFollowUp, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    try {
      await saveFollowUp(payload, existingId);
      await refreshData();
      pushToast('success', existingId ? 'Follow-up updated.' : 'HR follow-up saved.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to save follow-up.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleDeleteFollowUp = async (id: string) => {
    try {
      await deleteFollowUp(id);
      await refreshData();
      pushToast('success', 'Follow-up deleted.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to delete follow-up.';
      pushToast('error', msg);
      throw error;
    }
  };

  const handleExportAllStudentsCsv = () => {
    if (!data) return;
    const courseMap = new Map(data.courses.map((c) => [c.id, c.name]));
    downloadCsv(
      'sv-infotech-students.csv',
      [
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
      ],
      data.students.map((s) => [
        s.studentCode,
        s.fullName,
        s.mobile,
        s.email,
        s.qualification,
        s.college,
        s.passedOutYear,
        s.courseIds.map((id) => courseMap.get(id) ?? '').filter(Boolean).join('; '),
        s.technicalSkills,
        s.experience,
        s.expectedSalary,
        s.placementStatus,
      ]),
    );
    pushToast('success', 'Students CSV exported.');
  };

  const handleFilterStudentsByCourse = (courseId: string) => {
    setSelectedCourseFilter(courseId);
    setActiveSection('students');
  };

  const handlePrimaryAction = () => {
    switch (activeSection) {
      case 'dashboard':
        setActiveSection('students');
        setStudentModalOpen(true);
        break;
      case 'students':
        setStudentModalOpen(true);
        break;
      case 'courses':
        setCourseModalOpen(true);
        break;
      case 'companies':
        setCompanyModalOpen(true);
        break;
      case 'vacancies':
        setVacancyModalOpen(true);
        break;
      case 'resumes':
        setResumeModalOpen(true);
        break;
      case 'interviews':
        setInterviewModalOpen(true);
        break;
      case 'followups':
        setFollowUpModalOpen(true);
        break;
      default:
        break;
    }
  };

  const meta = SECTION_META[activeSection];

  const primaryActionButton = meta.cta ? (
    <button
      type="button"
      onClick={handlePrimaryAction}
      className="inline-flex items-center gap-1.5 rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0"
    >
      <Plus className="h-4 w-4" />
      <span>{meta.cta}</span>
    </button>
  ) : undefined;

  return (
    <div className="min-h-screen bg-[#F4F6FA]">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        counts={{
          students: data?.students.length ?? 0,
          activeCourses: data?.courses.filter((c) => c.status === 'Active').length ?? 0,
          openVacancies: data?.vacancies.filter((v) => v.status === 'Open').length ?? 0,
          pendingFollowUps:
            data?.followUps.filter((f) => f.responseStatus !== 'Completed').length ?? 0,
        }}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        <TopHeader
          title={meta.title}
          subtitle={meta.subtitle}
          onOpenMenu={() => setMobileMenuOpen(true)}
          primaryAction={primaryActionButton}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 rounded-lg border border-slate-200 bg-white animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 rounded-lg border border-slate-200 bg-white animate-pulse" />
            </div>
          ) : loadError || !data ? (
            <div className="rounded-lg border border-red-200 bg-white p-8 text-center">
              <h2 className="text-base font-semibold text-[#0F1E3A]">Could not load CRM data</h2>
              <p className="mt-1 text-sm text-slate-600">{loadError ?? 'Unknown error occurred.'}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void refreshData();
                }}
                className="mt-4 rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C]"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  data={data}
                  onNavigate={setActiveSection}
                  onOpenAddStudent={() => {
                    setActiveSection('students');
                    setStudentModalOpen(true);
                  }}
                  onOpenAddCourse={() => {
                    setActiveSection('courses');
                    setCourseModalOpen(true);
                  }}
                  onExportStudentsCsv={handleExportAllStudentsCsv}
                  onFilterStudentsByCourse={handleFilterStudentsByCourse}
                />
              )}

              {activeSection === 'students' && (
                <StudentsView
                  students={data.students}
                  courses={data.courses}
                  companies={data.companies}
                  resumeShares={data.resumeShares}
                  interviews={data.interviews}
                  selectedCourseFilter={selectedCourseFilter}
                  onSelectCourseFilter={setSelectedCourseFilter}
                  onSaveStudent={handleSaveStudent}
                  onDeleteStudent={handleDeleteStudent}
                  onNotifyError={(msg) => pushToast('error', msg)}
                  modalOpen={studentModalOpen}
                  setModalOpen={setStudentModalOpen}
                />
              )}

              {activeSection === 'courses' && (
                <CoursesView
                  courses={data.courses}
                  students={data.students}
                  onSaveCourse={handleSaveCourse}
                  onDeleteCourse={handleDeleteCourse}
                  onViewCourseStudents={handleFilterStudentsByCourse}
                  modalOpen={courseModalOpen}
                  setModalOpen={setCourseModalOpen}
                />
              )}

              {activeSection === 'companies' && (
                <CompaniesView
                  companies={data.companies}
                  vacancies={data.vacancies}
                  onSaveCompany={handleSaveCompany}
                  onDeleteCompany={handleDeleteCompany}
                  onAddCommunication={handleAddCommunication}
                  modalOpen={companyModalOpen}
                  setModalOpen={setCompanyModalOpen}
                />
              )}

              {activeSection === 'vacancies' && (
                <VacanciesView
                  vacancies={data.vacancies}
                  companies={data.companies}
                  onSaveVacancy={handleSaveVacancy}
                  onDeleteVacancy={handleDeleteVacancy}
                  onShareResumeForVacancy={(vacancy) => {
                    setPrefillVacancy(vacancy);
                    setActiveSection('resumes');
                  }}
                  modalOpen={vacancyModalOpen}
                  setModalOpen={setVacancyModalOpen}
                />
              )}

              {activeSection === 'resumes' && (
                <ResumeSharingView
                  resumeShares={data.resumeShares}
                  students={data.students}
                  companies={data.companies}
                  vacancies={data.vacancies}
                  prefillVacancy={prefillVacancy}
                  onClearPrefillVacancy={() => setPrefillVacancy(null)}
                  onSaveResumeShare={handleSaveResumeShare}
                  onDeleteResumeShare={handleDeleteResumeShare}
                  modalOpen={resumeModalOpen}
                  setModalOpen={setResumeModalOpen}
                />
              )}

              {activeSection === 'interviews' && (
                <InterviewsView
                  interviews={data.interviews}
                  students={data.students}
                  companies={data.companies}
                  vacancies={data.vacancies}
                  onSaveInterview={handleSaveInterview}
                  onDeleteInterview={handleDeleteInterview}
                  modalOpen={interviewModalOpen}
                  setModalOpen={setInterviewModalOpen}
                />
              )}

              {activeSection === 'followups' && (
                <FollowUpsView
                  followUps={data.followUps}
                  companies={data.companies}
                  onSaveFollowUp={handleSaveFollowUp}
                  onDeleteFollowUp={handleDeleteFollowUp}
                  modalOpen={followUpModalOpen}
                  setModalOpen={setFollowUpModalOpen}
                />
              )}

              {activeSection === 'reports' && <ReportsView data={data} />}
            </>
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
