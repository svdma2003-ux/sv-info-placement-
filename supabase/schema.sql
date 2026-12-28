-- =============================================================================
-- SV InfoTech Placement Management CRM — Supabase PostgreSQL Schema
-- Run this script in your Supabase SQL Editor to create all tables,
-- relationships, indexes, triggers, and Row Level Security (RLS) policies.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger function for updated_at timestamps
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. COURSES
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  duration TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_courses_updated_at
  BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. STUDENTS
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT NOT NULL,
  qualification TEXT NOT NULL,
  college TEXT NOT NULL,
  passed_out_year INTEGER NOT NULL,
  technical_skills TEXT DEFAULT '',
  experience TEXT DEFAULT 'Fresher',
  expected_salary TEXT DEFAULT '',
  resume_file_name TEXT,
  resume_file_type TEXT,
  resume_data_url TEXT,
  placement_status TEXT NOT NULL DEFAULT 'Ready'
    CHECK (placement_status IN ('Ready', 'Shortlisted', 'Interviewing', 'Placed', 'On Hold')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. STUDENT <-> COURSES (Many-to-Many Junction Table)
CREATE TABLE IF NOT EXISTS public.student_courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_student_courses_student_id ON public.student_courses(student_id);
CREATE INDEX IF NOT EXISTS idx_student_courses_course_id ON public.student_courses(course_id);

-- 4. COMPANIES
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  industry TEXT DEFAULT '',
  location TEXT DEFAULT '',
  hr_name TEXT NOT NULL,
  hr_phone TEXT NOT NULL,
  hr_email TEXT NOT NULL,
  website TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_companies_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 4b. COMPANY COMMUNICATION HISTORY
CREATE TABLE IF NOT EXISTS public.company_communications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'Call' CHECK (channel IN ('Call', 'Email', 'Meeting', 'WhatsApp', 'Note')),
  contacted_by TEXT DEFAULT 'Placement Team',
  communicated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_company_comms_company_id ON public.company_communications(company_id);

-- 5. JOB VACANCIES
CREATE TABLE IF NOT EXISTS public.job_vacancies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_title TEXT NOT NULL,
  required_skills TEXT DEFAULT '',
  qualification TEXT DEFAULT '',
  experience TEXT DEFAULT '',
  salary_package TEXT DEFAULT '',
  openings INTEGER NOT NULL DEFAULT 1 CHECK (openings > 0),
  location TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'On Hold', 'Closed')),
  posted_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_job_vacancies_company_id ON public.job_vacancies(company_id);

CREATE TRIGGER set_job_vacancies_updated_at
  BEFORE UPDATE ON public.job_vacancies
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6. RESUME SHARING
CREATE TABLE IF NOT EXISTS public.resume_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  vacancy_id UUID REFERENCES public.job_vacancies(id) ON DELETE SET NULL,
  job_position TEXT NOT NULL,
  date_shared DATE NOT NULL DEFAULT CURRENT_DATE,
  hr_response TEXT NOT NULL DEFAULT 'Pending'
    CHECK (hr_response IN ('Pending', 'Shortlisted', 'Interview Scheduled', 'On Hold', 'Rejected', 'Selected')),
  remarks TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resume_shares_student_id ON public.resume_shares(student_id);
CREATE INDEX IF NOT EXISTS idx_resume_shares_company_id ON public.resume_shares(company_id);

CREATE TRIGGER set_resume_shares_updated_at
  BEFORE UPDATE ON public.resume_shares
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 7. INTERVIEWS
CREATE TABLE IF NOT EXISTS public.interviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  vacancy_id UUID REFERENCES public.job_vacancies(id) ON DELETE SET NULL,
  job_position TEXT NOT NULL,
  interview_date DATE NOT NULL,
  interview_time TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'Online' CHECK (mode IN ('Online', 'In-Person', 'Phone')),
  attendance TEXT NOT NULL DEFAULT 'Scheduled' CHECK (attendance IN ('Scheduled', 'Attended', 'No Show', 'Rescheduled')),
  result TEXT NOT NULL DEFAULT 'Pending' CHECK (result IN ('Pending', 'Next Round', 'Selected', 'Rejected')),
  feedback TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interviews_student_id ON public.interviews(student_id);
CREATE INDEX IF NOT EXISTS idx_interviews_company_id ON public.interviews(company_id);

CREATE TRIGGER set_interviews_updated_at
  BEFORE UPDATE ON public.interviews
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 8. HR FOLLOW-UPS
CREATE TABLE IF NOT EXISTS public.hr_followups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  contact_person TEXT NOT NULL,
  contact_history TEXT NOT NULL,
  last_contact_date DATE NOT NULL DEFAULT CURRENT_DATE,
  next_followup_date DATE NOT NULL,
  response_status TEXT NOT NULL DEFAULT 'Pending Response'
    CHECK (response_status IN ('Pending Response', 'Awaiting Feedback', 'Drive Scheduled', 'Completed')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hr_followups_company_id ON public.hr_followups(company_id);

CREATE TRIGGER set_hr_followups_updated_at
  BEFORE UPDATE ON public.hr_followups
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Only authenticated CRM staff members can read and modify records.
-- =============================================================================
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_communications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_vacancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_followups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users manage courses"
  ON public.courses FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users manage students"
  ON public.students FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users manage student_courses"
  ON public.student_courses FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users manage companies"
  ON public.companies FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users manage company_communications"
  ON public.company_communications FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users manage job_vacancies"
  ON public.job_vacancies FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users manage resume_shares"
  ON public.resume_shares FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users manage interviews"
  ON public.interviews FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users manage hr_followups"
  ON public.hr_followups FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Optional Starter Seed Courses (safe to re-run)
INSERT INTO public.courses (course_code, name, category, duration, description, status)
VALUES
  ('SV-CRS-001', 'Full Stack Java', 'Software Development', '6 Months', 'Core Java, Spring Boot, REST APIs, React, MySQL, and enterprise project deployment.', 'Active'),
  ('SV-CRS-002', 'MERN Stack', 'Software Development', '5 Months', 'MongoDB, Express.js, React, Node.js full-stack web engineering with cloud hosting.', 'Active'),
  ('SV-CRS-003', 'Python & Data Science', 'Data & AI', '6 Months', 'Python programming, statistics, pandas, machine learning, and model deployment.', 'Active'),
  ('SV-CRS-004', 'Software Testing (QA)', 'Quality Assurance', '4 Months', 'Manual testing, Selenium automation, API testing, TestNG, and CI integration.', 'Active'),
  ('SV-CRS-005', 'Cloud & DevOps', 'Infrastructure', '5 Months', 'AWS, Linux, Docker, Kubernetes, Terraform, and automated CI/CD pipelines.', 'Active'),
  ('SV-CRS-006', 'Data Analytics', 'Data & AI', '4 Months', 'SQL, Advanced Excel, Power BI, Tableau, and Python analytics for business decisions.', 'Active')
ON CONFLICT (course_code) DO NOTHING;
