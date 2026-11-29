import { query } from '@ugs/shared/config/database.js';
import { cached, invalidate } from '@ugs/shared/cache/index.js';

/**
 * Lookup Repository - Handles Database Operations for Reference/Lookup Data
 */

async function getDepartmentsLookupFromDb() {
  const r = await query(`
    SELECT d.id, d.code, d.name,
           (u.first_name || ' ' || u.last_name) as head_name
    FROM departments d
    LEFT JOIN teachers ht ON ht.id = d.head_teacher_id
    LEFT JOIN users u ON u.id = ht.user_id
    ORDER BY d.name ASC
  `);
  return r.rows;
}

async function getSemestersLookupFromDb() {
  const r = await query(`
    SELECT s.id, s.name, s.is_current, s.status,
           json_build_object('id', ay.id, 'name', ay.name) as academic_year
    FROM semesters s
    JOIN academic_years ay ON ay.id = s.academic_year_id
    ORDER BY s.sort_order DESC
  `);
  return r.rows;
}

async function getAcademicYearsLookupFromDb() {
  const r = await query(`
    SELECT id, name, is_current 
    FROM academic_years 
    ORDER BY start_date DESC
  `);
  return r.rows;
}

async function getProgramsLookupFromDb(departmentId = null) {
  let sql = `SELECT id, code, name, department_id, duration_years, required_credits FROM programs WHERE status = 'active'`;
  const params = [];
  if (departmentId) {
    params.push(departmentId);
    sql += ` AND department_id = $1`;
  }
  sql += ` ORDER BY name ASC`;
  const r = await query(sql, params);
  return r.rows;
}

export async function getTeachersLookup(departmentId = null) {
  let sql = `
    SELECT t.id, (u.first_name || ' ' || u.last_name) as name,
           t.employee_number, t.department_id, u.email
    FROM teachers t
    JOIN users u ON u.id = t.user_id
    WHERE u.status = 'active'
  `;
  const params = [];
  if (departmentId) {
    params.push(departmentId);
    sql += ` AND t.department_id = $1`;
  }
  sql += ` ORDER BY u.last_name ASC, u.first_name ASC`;
  const r = await query(sql, params);
  return r.rows;
}

/** Cached in Redis (academic:lookups). */
export async function getDepartmentsLookup() {
  return cached('academic:lookups', 'departments', () => getDepartmentsLookupFromDb());
}

/** Cached in Redis (academic:lookups). */
export async function getSemestersLookup() {
  return cached('academic:lookups', 'semesters', () => getSemestersLookupFromDb());
}

/** Cached in Redis (academic:lookups). */
export async function getAcademicYearsLookup() {
  return cached('academic:lookups', 'academic-years', () => getAcademicYearsLookupFromDb());
}

/** Cached in Redis (academic:lookups). */
export async function getProgramsLookup(departmentId = null) {
  return cached('academic:lookups', `programs:${departmentId || 'all'}`, () => getProgramsLookupFromDb(departmentId));
}
