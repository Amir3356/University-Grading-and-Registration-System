/**
 * GradeScale model: table `grade_scales`, owned by grading-service.
 * Derived from migrations/005_assessments_grading.sql (keep in sync when the schema changes).
 *
 * @typedef {object} GradeScaleRow
 * @property {string} id VARCHAR(32)
 * @property {string} name VARCHAR(80)
 * @property {boolean} is_active BOOLEAN
 * @property {Date} effective_from TIMESTAMPTZ
 * @property {string|null} created_by VARCHAR(32) -> users
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const GradeScaleModel = Object.freeze({
  table: 'grade_scales',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'name',
    'is_active',
    'effective_from',
    'created_by',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['users']),
});
