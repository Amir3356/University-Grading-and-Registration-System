/**
 * FinalGrade model: table `final_grades`, owned by grading-service.
 * Derived from migrations/005_assessments_grading.sql (keep in sync when the schema changes).
 *
 * @typedef {object} FinalGradeRow
 * @property {string} id VARCHAR(32)
 * @property {string} enrollment_id VARCHAR(32) -> course_enrollments
 * @property {string} grade_scale_id VARCHAR(32) -> grade_scales
 * @property {string|null} total_score NUMERIC(5,2)
 * @property {string} letter VARCHAR(3)
 * @property {string|null} grade_points NUMERIC(3,2)
 * @property {string|null} special_grade CHAR(1)
 * @property {string} status VARCHAR(10)
 * @property {boolean} is_stale BOOLEAN
 * @property {Date} computed_at TIMESTAMPTZ
 * @property {Date|null} submitted_at TIMESTAMPTZ
 * @property {Date|null} approved_at TIMESTAMPTZ
 * @property {Date|null} published_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const FinalGradeModel = Object.freeze({
  table: 'final_grades',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'enrollment_id',
    'grade_scale_id',
    'total_score',
    'letter',
    'grade_points',
    'special_grade',
    'status',
    'is_stale',
    'computed_at',
    'submitted_at',
    'approved_at',
    'published_at',
    'updated_at',
  ]),
  references: Object.freeze(['course_enrollments', 'grade_scales']),
});
