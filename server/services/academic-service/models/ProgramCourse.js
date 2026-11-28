/**
 * ProgramCourse model: table `program_courses`, owned by academic-service.
 * Derived from migrations/002_departments_academics.sql (keep in sync when the schema changes).
 *
 * @typedef {object} ProgramCourseRow
 * @property {string} program_id VARCHAR(32) -> programs
 * @property {string} course_id VARCHAR(32) -> courses
 * @property {number|null} year_of_study SMALLINT
 * @property {string|null} term VARCHAR(10)
 * @property {boolean} is_required BOOLEAN
 */
export const ProgramCourseModel = Object.freeze({
  table: 'program_courses',
  primaryKey: Object.freeze(['program_id', 'course_id']),
  columns: Object.freeze([
    'program_id',
    'course_id',
    'year_of_study',
    'term',
    'is_required',
  ]),
  references: Object.freeze(['courses', 'programs']),
});
