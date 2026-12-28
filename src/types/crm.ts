export type CourseStatus = 'Active' | 'Inactive';

export type PlacementStatus =
  | 'Ready'
  | 'Shortlisted'
  | 'Interviewing'
  | 'Placed'
  | 'On Hold';

export type VacancyStatus = 'Open' | 'On Hold' | 'Closed';

export type ResumeResponse =
  | 'Pending'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'On Hold'
  | 'Rejected'
  | 'Selected';

export type InterviewMode = 'Online' | 'In-Person' | 'Phone';
export type InterviewAttendance = 'Scheduled' | 'Attended' | 'No Show' | 'Rescheduled';
export type InterviewResult = 'Pending' | 'Next Round' | 'Selected' | 'Rejected';

export type FollowUpStatus =
  | 'Pending Response'
  | 'Awaiting Feedback'
  | 'Drive Scheduled'
  | 'Completed';

export type CommunicationChannel = 'Call' | 'Email' | 'Meeting' | 'WhatsApp' | 'Note';

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'courses'
  | 'companies'
  | 'vacancies'
  | 'resumes'
  | 'interviews'
  | 'followups'
  | 'reports';

export interface Course {
  id: string;
  courseCode: string;
  name: string;
  category: string;
  duration: string;
  description: string;
  status: CourseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  mobile: string;
  email: string;
  qualification: string;
  college: string;
  passedOutYear: number;
  courseIds: string[];
  technicalSkills: string;
  experience: string;
  expectedSalary: string;
  resumeFileName: string | null;
  resumeFileType: string | null;
  resumeDataUrl: string | null;
  placementStatus: PlacementStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyCommunication {
  id: string;
  companyId: string;
  summary: string;
  channel: CommunicationChannel;
  contactedBy: string;
  communicatedAt: string;
}

export interface Company {
  id: string;
  name: string;
  industry: string;
  location: string;
  hrName: string;
  hrPhone: string;
  hrEmail: string;
  website: string;
  notes: string;
  communications: CompanyCommunication[];
  createdAt: string;
  updatedAt: string;
}

export interface JobVacancy {
  id: string;
  companyId: string;
  jobTitle: string;
  requiredSkills: string;
  qualification: string;
  experience: string;
  salaryPackage: string;
  openings: number;
  location: string;
  status: VacancyStatus;
  postedDate: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeShare {
  id: string;
  studentId: string;
  companyId: string;
  vacancyId: string | null;
  jobPosition: string;
  dateShared: string;
  hrResponse: ResumeResponse;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface Interview {
  id: string;
  studentId: string;
  companyId: string;
  vacancyId: string | null;
  jobPosition: string;
  interviewDate: string;
  interviewTime: string;
  mode: InterviewMode;
  attendance: InterviewAttendance;
  result: InterviewResult;
  feedback: string;
  createdAt: string;
  updatedAt: string;
}

export interface HrFollowUp {
  id: string;
  companyId: string;
  contactPerson: string;
  contactHistory: string;
  lastContactDate: string;
  nextFollowUpDate: string;
  responseStatus: FollowUpStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CrmSnapshot {
  courses: Course[];
  students: Student[];
  companies: Company[];
  vacancies: JobVacancy[];
  resumeShares: ResumeShare[];
  interviews: Interview[];
  followUps: HrFollowUp[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
