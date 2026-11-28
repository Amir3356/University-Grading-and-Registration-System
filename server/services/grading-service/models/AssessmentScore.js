/**
 * AssessmentScore model: table `assessment_scores`, owned by grading-service.
 * Derived from migrations/005_assessments_grading.sql (keep in sync when the schema changes).
 *
 * @typedef {object} AssessmentScoreRow
 * @property {string} id VARCHAR(32)
 * @property {string} assessment_id VARCHAR(32) -> assessments
 * @property {string} enrollment_id VARCHAR(32) -> course_enrollments
 * @property {string} marks NUMERIC(6,2)
 * @property {string|null} remarks TEXT
 * @property {string} updated_by VARCHAR(32) -> users
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const AssessmentScoreModel = Object.freeze({
  table: 'assessment_scores',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'assessment_id',
    'enrollment_id',
    'marks',
    'remarks',
    'updated_by',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['assessments', 'course_enrollments', 'users']),
});
