/**
 * GradeScaleEntry model: table `grade_scale_entries`, owned by grading-service.
 * Derived from migrations/005_assessments_grading.sql (keep in sync when the schema changes).
 *
 * @typedef {object} GradeScaleEntryRow
 * @property {string} id VARCHAR(32)
 * @property {string} scale_id VARCHAR(32) -> grade_scales
 * @property {string} letter VARCHAR(3)
 * @property {string} min_score NUMERIC(5,2)
 * @property {string} max_score NUMERIC(5,2)
 * @property {string} grade_points NUMERIC(3,2)
 */
export const GradeScaleEntryModel = Object.freeze({
  table: 'grade_scale_entries',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'scale_id',
    'letter',
    'min_score',
    'max_score',
    'grade_points',
  ]),
  references: Object.freeze(['grade_scales']),
});
