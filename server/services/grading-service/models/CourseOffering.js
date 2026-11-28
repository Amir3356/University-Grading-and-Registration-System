/**
 * CourseOffering model: table `course_offerings`, owned by grading-service.
 * Derived from migrations/004_offerings_enrollments.sql (keep in sync when the schema changes).
 *
 * @typedef {object} CourseOfferingRow
 * @property {string} id VARCHAR(32)
 * @property {string} course_id VARCHAR(32) -> courses
 * @property {string} semester_id VARCHAR(32) -> semesters
 * @property {string} teacher_id VARCHAR(32) -> teachers
 * @property {string} section VARCHAR(5)
 * @property {number} capacity SMALLINT
 * @property {string|null} room VARCHAR(30)
 * @property {string|null} schedule VARCHAR(80)
 * @property {string} grade_status VARCHAR(12)
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 * @property {number|null} year_of_study SMALLINT
 */
export const CourseOfferingModel = Object.freeze({
  table: 'course_offerings',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'course_id',
    'semester_id',
    'teacher_id',
    'section',
    'capacity',
    'room',
    'schedule',
    'grade_status',
    'created_at',
    'updated_at',
    'year_of_study',
  ]),
  references: Object.freeze(['courses', 'semesters', 'teachers']),
});
