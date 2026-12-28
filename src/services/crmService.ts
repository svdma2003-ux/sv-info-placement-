import { initialCrmData } from '../data/seedData';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { generateId } from '../lib/utils';
import type {
  Company,
  CompanyCommunication,
  Course,
  CrmSnapshot,
  HrFollowUp,
  Interview,
  JobVacancy,
  ResumeShare,
  Student,
} from '../types/crm';

const STORAGE_KEY = 'sv_infotech_crm_v1';

function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function readLocalStore(): CrmSnapshot {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = cloneData(initialCrmData);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<CrmSnapshot>;
    return {
      courses: Array.isArray(parsed.courses) ? parsed.courses : cloneData(initialCrmData.courses),
      students: Array.isArray(parsed.students) ? parsed.students : cloneData(initialCrmData.students),
      companies: Array.isArray(parsed.companies) ? parsed.companies : cloneData(initialCrmData.companies),
      vacancies: Array.isArray(parsed.vacancies) ? parsed.vacancies : cloneData(initialCrmData.vacancies),
      resumeShares: Array.isArray(parsed.resumeShares)
        ? parsed.resumeShares
        : cloneData(initialCrmData.resumeShares),
      interviews: Array.isArray(parsed.interviews) ? parsed.interviews : cloneData(initialCrmData.interviews),
      followUps: Array.isArray(parsed.followUps) ? parsed.followUps : cloneData(initialCrmData.followUps),
    };
  } catch {
    return cloneData(initialCrmData);
  }
}

function writeLocalStore(snapshot: CrmSnapshot): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch (error) {
    throw new Error('Could not save changes locally. Browser storage may be full (try a smaller resume file).', {
      cause: error,
    });
  }
}

/* -------------------------------------------------------------------------- */
/* Supabase row <-> TypeScript model mappers                                  */
/* -------------------------------------------------------------------------- */

async function loadFromSupabase(): Promise<CrmSnapshot> {
  if (!supabase) throw new Error('Supabase client not initialized.');

  const [
    coursesRes,
    studentsRes,
    linksRes,
    companiesRes,
    commsRes,
    vacanciesRes,
    resumesRes,
    interviewsRes,
    followUpsRes,
  ] = await Promise.all([
    supabase.from('courses').select('*').order('created_at', { ascending: true }),
    supabase.from('students').select('*').order('created_at', { ascending: false }),
    supabase.from('student_courses').select('*'),
    supabase.from('companies').select('*').order('name', { ascending: true }),
    supabase.from('company_communications').select('*').order('communicated_at', { ascending: false }),
    supabase.from('job_vacancies').select('*').order('posted_date', { ascending: false }),
    supabase.from('resume_shares').select('*').order('date_shared', { ascending: false }),
    supabase.from('interviews').select('*').order('interview_date', { ascending: false }),
    supabase.from('hr_followups').select('*').order('next_followup_date', { ascending: true }),
  ]);

  const firstError =
    coursesRes.error ||
    studentsRes.error ||
    linksRes.error ||
    companiesRes.error ||
    commsRes.error ||
    vacanciesRes.error ||
    resumesRes.error ||
    interviewsRes.error ||
    followUpsRes.error;

  if (firstError) {
    throw new Error(firstError.message);
  }

  const courseIdsByStudent = new Map<string, string[]>();
  for (const link of linksRes.data ?? []) {
    const existing = courseIdsByStudent.get(link.student_id) ?? [];
    existing.push(link.course_id);
    courseIdsByStudent.set(link.student_id, existing);
  }

  const commsByCompany = new Map<string, CompanyCommunication[]>();
  for (const comm of commsRes.data ?? []) {
    const existing = commsByCompany.get(comm.company_id) ?? [];
    existing.push({
      id: comm.id,
      companyId: comm.company_id,
      summary: comm.summary,
      channel: comm.channel,
      contactedBy: comm.contacted_by ?? 'Placement Team',
      communicatedAt: comm.communicated_at,
    });
    commsByCompany.set(comm.company_id, existing);
  }

  return {
    courses: (coursesRes.data ?? []).map((row) => ({
      id: row.id,
      courseCode: row.course_code,
      name: row.name,
      category: row.category,
      duration: row.duration,
      description: row.description ?? '',
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    students: (studentsRes.data ?? []).map((row) => ({
      id: row.id,
      studentCode: row.student_code,
      fullName: row.full_name,
      mobile: row.mobile,
      email: row.email,
      qualification: row.qualification,
      college: row.college,
      passedOutYear: Number(row.passed_out_year),
      courseIds: courseIdsByStudent.get(row.id) ?? [],
      technicalSkills: row.technical_skills ?? '',
      experience: row.experience ?? 'Fresher',
      expectedSalary: row.expected_salary ?? '',
      resumeFileName: row.resume_file_name ?? null,
      resumeFileType: row.resume_file_type ?? null,
      resumeDataUrl: row.resume_data_url ?? null,
      placementStatus: row.placement_status,
      notes: row.notes ?? '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    companies: (companiesRes.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      industry: row.industry ?? '',
      location: row.location ?? '',
      hrName: row.hr_name,
      hrPhone: row.hr_phone,
      hrEmail: row.hr_email,
      website: row.website ?? '',
      notes: row.notes ?? '',
      communications: commsByCompany.get(row.id) ?? [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    vacancies: (vacanciesRes.data ?? []).map((row) => ({
      id: row.id,
      companyId: row.company_id,
      jobTitle: row.job_title,
      requiredSkills: row.required_skills ?? '',
      qualification: row.qualification ?? '',
      experience: row.experience ?? '',
      salaryPackage: row.salary_package ?? '',
      openings: Number(row.openings),
      location: row.location ?? '',
      status: row.status,
      postedDate: row.posted_date,
      description: row.description ?? '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    resumeShares: (resumesRes.data ?? []).map((row) => ({
      id: row.id,
      studentId: row.student_id,
      companyId: row.company_id,
      vacancyId: row.vacancy_id ?? null,
      jobPosition: row.job_position,
      dateShared: row.date_shared,
      hrResponse: row.hr_response,
      remarks: row.remarks ?? '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    interviews: (interviewsRes.data ?? []).map((row) => ({
      id: row.id,
      studentId: row.student_id,
      companyId: row.company_id,
      vacancyId: row.vacancy_id ?? null,
      jobPosition: row.job_position,
      interviewDate: row.interview_date,
      interviewTime: row.interview_time,
      mode: row.mode,
      attendance: row.attendance,
      result: row.result,
      feedback: row.feedback ?? '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    followUps: (followUpsRes.data ?? []).map((row) => ({
      id: row.id,
      companyId: row.company_id,
      contactPerson: row.contact_person,
      contactHistory: row.contact_history,
      lastContactDate: row.last_contact_date,
      nextFollowUpDate: row.next_followup_date,
      responseStatus: row.response_status,
      notes: row.notes ?? '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
  };
}

export async function loadCrmSnapshot(): Promise<CrmSnapshot> {
  if (isSupabaseConfigured && supabase) {
    return loadFromSupabase();
  }
  return readLocalStore();
}

/* -------------------------------------------------------------------------- */
/* Courses CRUD                                                               */
/* -------------------------------------------------------------------------- */

export async function saveCourse(
  input: Omit<Course, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<Course> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const payload = {
      course_code: input.courseCode.trim(),
      name: input.name.trim(),
      category: input.category.trim(),
      duration: input.duration.trim(),
      description: input.description.trim(),
      status: input.status,
    };
    const query = existingId
      ? supabase.from('courses').update(payload).eq('id', existingId).select().single()
      : supabase.from('courses').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      courseCode: data.course_code,
      name: data.name,
      category: data.category,
      duration: data.duration,
      description: data.description ?? '',
      status: data.status,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  const store = readLocalStore();
  if (existingId) {
    const duplicate = store.courses.find(
      (c) =>
        c.id !== existingId &&
        c.courseCode.toLowerCase() === input.courseCode.trim().toLowerCase(),
    );
    if (duplicate) throw new Error(`Course ID "${input.courseCode}" already exists.`);
    const idx = store.courses.findIndex((c) => c.id === existingId);
    if (idx === -1) throw new Error('Course not found.');
    const updated: Course = {
      ...store.courses[idx],
      ...input,
      courseCode: input.courseCode.trim(),
      name: input.name.trim(),
      category: input.category.trim(),
      duration: input.duration.trim(),
      description: input.description.trim(),
      updatedAt: now,
    };
    store.courses[idx] = updated;
    writeLocalStore(store);
    return updated;
  }

  const duplicate = store.courses.find(
    (c) => c.courseCode.toLowerCase() === input.courseCode.trim().toLowerCase(),
  );
  if (duplicate) throw new Error(`Course ID "${input.courseCode}" already exists.`);

  const created: Course = {
    ...input,
    id: generateId(),
    courseCode: input.courseCode.trim(),
    name: input.name.trim(),
    category: input.category.trim(),
    duration: input.duration.trim(),
    description: input.description.trim(),
    createdAt: now,
    updatedAt: now,
  };
  store.courses.push(created);
  writeLocalStore(store);
  return created;
}

export async function deleteCourse(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('courses').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = readLocalStore();
  store.courses = store.courses.filter((c) => c.id !== id);
  store.students = store.students.map((s) => ({
    ...s,
    courseIds: s.courseIds.filter((cid) => cid !== id),
  }));
  writeLocalStore(store);
}

/* -------------------------------------------------------------------------- */
/* Students CRUD                                                              */
/* -------------------------------------------------------------------------- */

export async function saveStudent(
  input: Omit<Student, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<Student> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const payload = {
      student_code: input.studentCode.trim(),
      full_name: input.fullName.trim(),
      mobile: input.mobile.trim(),
      email: input.email.trim(),
      qualification: input.qualification.trim(),
      college: input.college.trim(),
      passed_out_year: input.passedOutYear,
      technical_skills: input.technicalSkills.trim(),
      experience: input.experience.trim(),
      expected_salary: input.expectedSalary.trim(),
      resume_file_name: input.resumeFileName,
      resume_file_type: input.resumeFileType,
      resume_data_url: input.resumeDataUrl,
      placement_status: input.placementStatus,
      notes: input.notes.trim(),
    };

    const query = existingId
      ? supabase.from('students').update(payload).eq('id', existingId).select().single()
      : supabase.from('students').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw new Error(error.message);

    // Sync many-to-many student_courses junction table
    await supabase.from('student_courses').delete().eq('student_id', data.id);
    if (input.courseIds.length > 0) {
      const linkRows = input.courseIds.map((courseId) => ({
        student_id: data.id,
        course_id: courseId,
      }));
      const { error: linkError } = await supabase.from('student_courses').insert(linkRows);
      if (linkError) throw new Error(linkError.message);
    }

    return {
      id: data.id,
      studentCode: data.student_code,
      fullName: data.full_name,
      mobile: data.mobile,
      email: data.email,
      qualification: data.qualification,
      college: data.college,
      passedOutYear: Number(data.passed_out_year),
      courseIds: [...input.courseIds],
      technicalSkills: data.technical_skills ?? '',
      experience: data.experience ?? 'Fresher',
      expectedSalary: data.expected_salary ?? '',
      resumeFileName: data.resume_file_name ?? null,
      resumeFileType: data.resume_file_type ?? null,
      resumeDataUrl: data.resume_data_url ?? null,
      placementStatus: data.placement_status,
      notes: data.notes ?? '',
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  const store = readLocalStore();
  if (existingId) {
    const duplicate = store.students.find(
      (s) =>
        s.id !== existingId &&
        s.studentCode.toLowerCase() === input.studentCode.trim().toLowerCase(),
    );
    if (duplicate) throw new Error(`Student ID "${input.studentCode}" already exists.`);
    const idx = store.students.findIndex((s) => s.id === existingId);
    if (idx === -1) throw new Error('Student record not found.');
    const updated: Student = {
      ...store.students[idx],
      ...input,
      studentCode: input.studentCode.trim(),
      fullName: input.fullName.trim(),
      mobile: input.mobile.trim(),
      email: input.email.trim(),
      qualification: input.qualification.trim(),
      college: input.college.trim(),
      courseIds: Array.from(new Set(input.courseIds)),
      updatedAt: now,
    };
    store.students[idx] = updated;
    writeLocalStore(store);
    return updated;
  }

  const duplicate = store.students.find(
    (s) => s.studentCode.toLowerCase() === input.studentCode.trim().toLowerCase(),
  );
  if (duplicate) throw new Error(`Student ID "${input.studentCode}" already exists.`);

  const created: Student = {
    ...input,
    id: generateId(),
    studentCode: input.studentCode.trim(),
    fullName: input.fullName.trim(),
    mobile: input.mobile.trim(),
    email: input.email.trim(),
    qualification: input.qualification.trim(),
    college: input.college.trim(),
    courseIds: Array.from(new Set(input.courseIds)),
    createdAt: now,
    updatedAt: now,
  };
  store.students.unshift(created);
  writeLocalStore(store);
  return created;
}

export async function deleteStudent(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('students').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = readLocalStore();
  store.students = store.students.filter((s) => s.id !== id);
  store.resumeShares = store.resumeShares.filter((r) => r.studentId !== id);
  store.interviews = store.interviews.filter((i) => i.studentId !== id);
  writeLocalStore(store);
}

/* -------------------------------------------------------------------------- */
/* Companies & Communication History CRUD                                     */
/* -------------------------------------------------------------------------- */

export async function saveCompany(
  input: Omit<Company, 'id' | 'communications' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<Company> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const payload = {
      name: input.name.trim(),
      industry: input.industry.trim(),
      location: input.location.trim(),
      hr_name: input.hrName.trim(),
      hr_phone: input.hrPhone.trim(),
      hr_email: input.hrEmail.trim(),
      website: input.website.trim(),
      notes: input.notes.trim(),
    };
    const query = existingId
      ? supabase.from('companies').update(payload).eq('id', existingId).select().single()
      : supabase.from('companies').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      name: data.name,
      industry: data.industry ?? '',
      location: data.location ?? '',
      hrName: data.hr_name,
      hrPhone: data.hr_phone,
      hrEmail: data.hr_email,
      website: data.website ?? '',
      notes: data.notes ?? '',
      communications: [],
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  const store = readLocalStore();
  if (existingId) {
    const idx = store.companies.findIndex((c) => c.id === existingId);
    if (idx === -1) throw new Error('Company not found.');
    const updated: Company = {
      ...store.companies[idx],
      ...input,
      name: input.name.trim(),
      updatedAt: now,
    };
    store.companies[idx] = updated;
    writeLocalStore(store);
    return updated;
  }

  const created: Company = {
    ...input,
    id: generateId(),
    name: input.name.trim(),
    communications: [],
    createdAt: now,
    updatedAt: now,
  };
  store.companies.push(created);
  writeLocalStore(store);
  return created;
}

export async function addCompanyCommunication(
  companyId: string,
  input: Omit<CompanyCommunication, 'id' | 'companyId' | 'communicatedAt'>,
): Promise<CompanyCommunication> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('company_communications')
      .insert({
        company_id: companyId,
        channel: input.channel,
        summary: input.summary.trim(),
        contacted_by: input.contactedBy.trim() || 'Placement Team',
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      companyId: data.company_id,
      channel: data.channel,
      summary: data.summary,
      contactedBy: data.contacted_by,
      communicatedAt: data.communicated_at,
    };
  }

  const store = readLocalStore();
  const idx = store.companies.findIndex((c) => c.id === companyId);
  if (idx === -1) throw new Error('Company not found.');
  const comm: CompanyCommunication = {
    id: generateId(),
    companyId,
    channel: input.channel,
    summary: input.summary.trim(),
    contactedBy: input.contactedBy.trim() || 'Placement Team',
    communicatedAt: now,
  };
  store.companies[idx].communications.unshift(comm);
  store.companies[idx].updatedAt = now;
  writeLocalStore(store);
  return comm;
}

export async function deleteCompany(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('companies').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = readLocalStore();
  store.companies = store.companies.filter((c) => c.id !== id);
  store.vacancies = store.vacancies.filter((v) => v.companyId !== id);
  store.resumeShares = store.resumeShares.filter((r) => r.companyId !== id);
  store.interviews = store.interviews.filter((i) => i.companyId !== id);
  store.followUps = store.followUps.filter((f) => f.companyId !== id);
  writeLocalStore(store);
}

/* -------------------------------------------------------------------------- */
/* Job Vacancies CRUD                                                         */
/* -------------------------------------------------------------------------- */

export async function saveVacancy(
  input: Omit<JobVacancy, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<JobVacancy> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const payload = {
      company_id: input.companyId,
      job_title: input.jobTitle.trim(),
      required_skills: input.requiredSkills.trim(),
      qualification: input.qualification.trim(),
      experience: input.experience.trim(),
      salary_package: input.salaryPackage.trim(),
      openings: input.openings,
      location: input.location.trim(),
      status: input.status,
      posted_date: input.postedDate,
      description: input.description.trim(),
    };
    const query = existingId
      ? supabase.from('job_vacancies').update(payload).eq('id', existingId).select().single()
      : supabase.from('job_vacancies').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      companyId: data.company_id,
      jobTitle: data.job_title,
      requiredSkills: data.required_skills ?? '',
      qualification: data.qualification ?? '',
      experience: data.experience ?? '',
      salaryPackage: data.salary_package ?? '',
      openings: Number(data.openings),
      location: data.location ?? '',
      status: data.status,
      postedDate: data.posted_date,
      description: data.description ?? '',
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  const store = readLocalStore();
  if (existingId) {
    const idx = store.vacancies.findIndex((v) => v.id === existingId);
    if (idx === -1) throw new Error('Job vacancy not found.');
    const updated: JobVacancy = {
      ...store.vacancies[idx],
      ...input,
      updatedAt: now,
    };
    store.vacancies[idx] = updated;
    writeLocalStore(store);
    return updated;
  }

  const created: JobVacancy = {
    ...input,
    id: generateId(),
    createdAt: now,
    updatedAt: now,
  };
  store.vacancies.unshift(created);
  writeLocalStore(store);
  return created;
}

export async function deleteVacancy(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('job_vacancies').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = readLocalStore();
  store.vacancies = store.vacancies.filter((v) => v.id !== id);
  store.resumeShares = store.resumeShares.map((r) =>
    r.vacancyId === id ? { ...r, vacancyId: null } : r,
  );
  store.interviews = store.interviews.map((i) =>
    i.vacancyId === id ? { ...i, vacancyId: null } : i,
  );
  writeLocalStore(store);
}

/* -------------------------------------------------------------------------- */
/* Resume Sharing CRUD                                                        */
/* -------------------------------------------------------------------------- */

export async function saveResumeShare(
  input: Omit<ResumeShare, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<ResumeShare> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const payload = {
      student_id: input.studentId,
      company_id: input.companyId,
      vacancy_id: input.vacancyId || null,
      job_position: input.jobPosition.trim(),
      date_shared: input.dateShared,
      hr_response: input.hrResponse,
      remarks: input.remarks.trim(),
    };
    const query = existingId
      ? supabase.from('resume_shares').update(payload).eq('id', existingId).select().single()
      : supabase.from('resume_shares').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      studentId: data.student_id,
      companyId: data.company_id,
      vacancyId: data.vacancy_id ?? null,
      jobPosition: data.job_position,
      dateShared: data.date_shared,
      hrResponse: data.hr_response,
      remarks: data.remarks ?? '',
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  const store = readLocalStore();
  if (existingId) {
    const idx = store.resumeShares.findIndex((r) => r.id === existingId);
    if (idx === -1) throw new Error('Resume share record not found.');
    const updated: ResumeShare = { ...store.resumeShares[idx], ...input, updatedAt: now };
    store.resumeShares[idx] = updated;
    writeLocalStore(store);
    return updated;
  }

  const created: ResumeShare = {
    ...input,
    id: generateId(),
    createdAt: now,
    updatedAt: now,
  };
  store.resumeShares.unshift(created);
  writeLocalStore(store);
  return created;
}

export async function deleteResumeShare(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('resume_shares').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = readLocalStore();
  store.resumeShares = store.resumeShares.filter((r) => r.id !== id);
  writeLocalStore(store);
}

/* -------------------------------------------------------------------------- */
/* Interviews CRUD                                                            */
/* -------------------------------------------------------------------------- */

export async function saveInterview(
  input: Omit<Interview, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  markStudentPlaced?: boolean,
): Promise<Interview> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const payload = {
      student_id: input.studentId,
      company_id: input.companyId,
      vacancy_id: input.vacancyId || null,
      job_position: input.jobPosition.trim(),
      interview_date: input.interviewDate,
      interview_time: input.interviewTime,
      mode: input.mode,
      attendance: input.attendance,
      result: input.result,
      feedback: input.feedback.trim(),
    };
    const query = existingId
      ? supabase.from('interviews').update(payload).eq('id', existingId).select().single()
      : supabase.from('interviews').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw new Error(error.message);

    if (markStudentPlaced) {
      await supabase
        .from('students')
        .update({ placement_status: 'Placed' })
        .eq('id', input.studentId);
    }

    return {
      id: data.id,
      studentId: data.student_id,
      companyId: data.company_id,
      vacancyId: data.vacancy_id ?? null,
      jobPosition: data.job_position,
      interviewDate: data.interview_date,
      interviewTime: data.interview_time,
      mode: data.mode,
      attendance: data.attendance,
      result: data.result,
      feedback: data.feedback ?? '',
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  const store = readLocalStore();
  let saved: Interview;
  if (existingId) {
    const idx = store.interviews.findIndex((i) => i.id === existingId);
    if (idx === -1) throw new Error('Interview record not found.');
    saved = { ...store.interviews[idx], ...input, updatedAt: now };
    store.interviews[idx] = saved;
  } else {
    saved = { ...input, id: generateId(), createdAt: now, updatedAt: now };
    store.interviews.unshift(saved);
  }

  if (markStudentPlaced) {
    const sIdx = store.students.findIndex((s) => s.id === input.studentId);
    if (sIdx !== -1) {
      store.students[sIdx] = {
        ...store.students[sIdx],
        placementStatus: 'Placed',
        updatedAt: now,
      };
    }
  }

  writeLocalStore(store);
  return saved;
}

export async function deleteInterview(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('interviews').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = readLocalStore();
  store.interviews = store.interviews.filter((i) => i.id !== id);
  writeLocalStore(store);
}

/* -------------------------------------------------------------------------- */
/* HR Follow-ups CRUD                                                         */
/* -------------------------------------------------------------------------- */

export async function saveFollowUp(
  input: Omit<HrFollowUp, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<HrFollowUp> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const payload = {
      company_id: input.companyId,
      contact_person: input.contactPerson.trim(),
      contact_history: input.contactHistory.trim(),
      last_contact_date: input.lastContactDate,
      next_followup_date: input.nextFollowUpDate,
      response_status: input.responseStatus,
      notes: input.notes.trim(),
    };
    const query = existingId
      ? supabase.from('hr_followups').update(payload).eq('id', existingId).select().single()
      : supabase.from('hr_followups').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      companyId: data.company_id,
      contactPerson: data.contact_person,
      contactHistory: data.contact_history,
      lastContactDate: data.last_contact_date,
      nextFollowUpDate: data.next_followup_date,
      responseStatus: data.response_status,
      notes: data.notes ?? '',
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  const store = readLocalStore();
  if (existingId) {
    const idx = store.followUps.findIndex((f) => f.id === existingId);
    if (idx === -1) throw new Error('Follow-up record not found.');
    const updated: HrFollowUp = { ...store.followUps[idx], ...input, updatedAt: now };
    store.followUps[idx] = updated;
    writeLocalStore(store);
    return updated;
  }

  const created: HrFollowUp = {
    ...input,
    id: generateId(),
    createdAt: now,
    updatedAt: now,
  };
  store.followUps.unshift(created);
  writeLocalStore(store);
  return created;
}

export async function deleteFollowUp(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('hr_followups').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = readLocalStore();
  store.followUps = store.followUps.filter((f) => f.id !== id);
  writeLocalStore(store);
}
