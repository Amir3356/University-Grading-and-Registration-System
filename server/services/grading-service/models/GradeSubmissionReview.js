/**
 * GradeSubmissionReview model: table `grade_submission_reviews`, owned by grading-service.
 * Derived from migrations/005_assessments_grading.sql (keep in sync when the schema changes).
 *
 * @typedef {object} GradeSubmissionReviewRow
 * @property {string} id VARCHAR(32)
 * @property {string} submission_id VARCHAR(32) -> grade_submissions
 * @property {string} stage VARCHAR(12)
 * @property {string} decision VARCHAR(10)
 * @property {string} reviewer_id VARCHAR(32) -> users
 * @property {string|null} comment TEXT
 * @property {Date} reviewed_at TIMESTAMPTZ
 */
export const GradeSubmissionReviewModel = Object.freeze({
  table: 'grade_submission_reviews',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'submission_id',
    'stage',
    'decision',
    'reviewer_id',
    'comment',
    'reviewed_at',
  ]),
  references: Object.freeze(['grade_submissions', 'users']),
});
