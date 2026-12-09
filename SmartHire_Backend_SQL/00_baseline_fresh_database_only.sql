-- OPTIONAL baseline for a FRESH local Supabase database ONLY.
-- DO NOT RUN on the user's current database: these four tables already exist.
BEGIN;
CREATE SCHEMA IF NOT EXISTS operational;
CREATE SCHEMA IF NOT EXISTS automation;
CREATE SCHEMA IF NOT EXISTS reporting;
CREATE SCHEMA IF NOT EXISTS analytics;
CREATE TABLE operational.profiles (
 id uuid NOT NULL, full_name text, phone text, preferred_language text NOT NULL DEFAULT 'ar' CHECK (preferred_language IN ('ar','en')),
 avatar_url text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT profiles_pkey PRIMARY KEY(id), CONSTRAINT profiles_id_fkey FOREIGN KEY(id) REFERENCES auth.users(id) ON DELETE CASCADE
);
CREATE TABLE operational.companies (
 id uuid NOT NULL DEFAULT gen_random_uuid(), name text NOT NULL, legal_name text, tax_number text, industry text, company_size text,
 country text DEFAULT 'Egypt', city text, website text, subscription_plan text NOT NULL DEFAULT 'starter' CHECK(subscription_plan IN ('starter','professional','enterprise')),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','inactive')), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT companies_pkey PRIMARY KEY(id)
);
CREATE TABLE operational.company_members (
 id uuid NOT NULL DEFAULT gen_random_uuid(), company_id uuid NOT NULL, user_id uuid NOT NULL,
 role text NOT NULL CHECK(role IN ('company_admin','hr_manager','recruiter','hiring_manager','interviewer')),
 is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT company_members_pkey PRIMARY KEY(id), CONSTRAINT company_members_company_id_fkey FOREIGN KEY(company_id) REFERENCES operational.companies(id) ON DELETE CASCADE,
 CONSTRAINT company_members_user_id_fkey FOREIGN KEY(user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
 CONSTRAINT uq_company_members_company_user UNIQUE(company_id,user_id)
);
CREATE INDEX idx_company_members_user_id ON operational.company_members(user_id);
CREATE TABLE operational.departments (
 id uuid NOT NULL DEFAULT gen_random_uuid(), company_id uuid NOT NULL, name text NOT NULL, description text, manager_user_id uuid,
 is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT departments_pkey PRIMARY KEY(id), CONSTRAINT departments_company_id_fkey FOREIGN KEY(company_id) REFERENCES operational.companies(id) ON DELETE CASCADE,
 CONSTRAINT departments_manager_membership_fkey FOREIGN KEY(company_id,manager_user_id) REFERENCES operational.company_members(company_id,user_id),
 CONSTRAINT uq_departments_id_company UNIQUE(id,company_id), CONSTRAINT uq_departments_company_name UNIQUE(company_id,name)
);
CREATE INDEX idx_departments_company_manager ON operational.departments(company_id,manager_user_id);
ALTER TABLE operational.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.company_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.departments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON SCHEMA operational, automation, reporting, analytics FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA operational FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
