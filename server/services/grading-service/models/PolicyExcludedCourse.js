/**
 * PolicyExcludedCourse model: table `policy_excluded_courses`, owned by grading-service.
 * Derived from migrations/008_settings_policies.sql (keep in sync when the schema changes).
 *
 * @typedef {object} PolicyExcludedCourseRow
 * @property {string} course_id VARCHAR(32) -> courses
 */
export const PolicyExcludedCourseModel = Object.freeze({
  table: 'policy_excluded_courses',
  primaryKey: Object.freeze(['course_id']),
  columns: Object.freeze([
    'course_id',
  ]),
  references: Object.freeze(['courses']),
});
