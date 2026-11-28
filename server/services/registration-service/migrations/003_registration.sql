-- Migration: 003_registration.sql (registration-service)
-- Module: Registration Types, Periods, and Semester Registrations
-- Split from the monolith's 003_calendar_registration.sql
-- Depends on: users (identity-service), students/semesters (academic-service)

DROP TABLE IF EXISTS semester_registrations CASCADE;
DROP TABLE IF EXISTS registration_period_types CASCADE;
DROP TABLE IF EXISTS registration_periods CASCADE;
DROP TABLE IF EXISTS registration_types CASCADE;

-- 3. Registration Types
CREATE TABLE registration_types (
    id VARCHAR(20) PRIMARY KEY,
    label VARCHAR(60) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true
);

-- 4. Registration Periods
CREATE TABLE registration_periods (
    id VARCHAR(32) PRIMARY KEY,
    semester_id VARCHAR(32) NOT NULL UNIQUE REFERENCES semesters(id),
    start_date DATE NOT NULL,
    deadline DATE NOT NULL CHECK (deadline >= start_date),
    status VARCHAR(10) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'open', 'closed')),
    created_by VARCHAR(32) NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE registration_period_types (
    period_id VARCHAR(32) NOT NULL REFERENCES registration_periods(id) ON DELETE CASCADE,
    registration_type_id VARCHAR(20) NOT NULL REFERENCES registration_types(id),
    PRIMARY KEY (period_id, registration_type_id)
);

-- 5. Semester Registrations
CREATE TABLE semester_registrations (
    id VARCHAR(32) PRIMARY KEY,
    student_id VARCHAR(32) NOT NULL REFERENCES students(id),
    semester_id VARCHAR(32) NOT NULL REFERENCES semesters(id),
    period_id VARCHAR(32) NOT NULL REFERENCES registration_periods(id),
    registration_type_id VARCHAR(20) NOT NULL REFERENCES registration_types(id),
    status VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'registered', 'rejected', 'cancelled')),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    reviewed_by VARCHAR(32) REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (student_id, semester_id)
);
CREATE INDEX idx_semester_reg_sem_status ON semester_registrations (semester_id, status);
CREATE INDEX idx_semester_reg_period ON semester_registrations (period_id);
