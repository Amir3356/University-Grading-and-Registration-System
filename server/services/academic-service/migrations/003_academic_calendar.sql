-- Migration: 003_academic_calendar.sql (academic-service)
-- Module: Academic Years and Semesters
-- Split from the monolith's 003_calendar_registration.sql

DROP TABLE IF EXISTS semesters CASCADE;
DROP TABLE IF EXISTS academic_years CASCADE;

-- 1. Academic Years
CREATE TABLE academic_years (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(9) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL CHECK (end_date > start_date),
    is_current BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_academic_years_current ON academic_years (is_current) WHERE is_current = true;

-- 2. Semesters
CREATE TABLE semesters (
    id VARCHAR(32) PRIMARY KEY,
    academic_year_id VARCHAR(32) NOT NULL REFERENCES academic_years(id),
    term VARCHAR(10) NOT NULL CHECK (term IN ('first', 'second', 'summer')),
    name VARCHAR(60) NOT NULL,
    sort_order SMALLINT NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL CHECK (end_date > start_date),
    grade_submission_deadline DATE NOT NULL CHECK (grade_submission_deadline >= end_date),
    withdrawal_deadline DATE,
    is_current BOOLEAN NOT NULL DEFAULT false,
    status VARCHAR(10) NOT NULL CHECK (status IN ('upcoming', 'active', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (academic_year_id, term)
);
CREATE UNIQUE INDEX uq_semesters_current ON semesters (is_current) WHERE is_current = true;
