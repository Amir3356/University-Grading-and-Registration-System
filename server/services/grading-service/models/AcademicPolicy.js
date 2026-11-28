/**
 * AcademicPolicy model: table `academic_policies`, owned by grading-service.
 * Derived from migrations/008_settings_policies.sql (keep in sync when the schema changes).
 *
 * @typedef {object} AcademicPolicyRow
 * @property {number} id SMALLINT
 * @property {string} pass_mark NUMERIC(5,2)
 * @property {boolean} approval_workflow_enabled BOOLEAN
 * @property {string} repeat_policy VARCHAR(10)
 * @property {string} incomplete_policy VARCHAR(10)
 * @property {string} withdrawal_policy VARCHAR(10)
 * @property {string} probation_gpa NUMERIC(3,2)
 * @property {string} honors_gpa NUMERIC(3,2)
 * @property {boolean} require_weights_total_100 BOOLEAN
 * @property {string} at_risk_margin NUMERIC(5,2)
 * @property {string|null} updated_by VARCHAR(32) -> users
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const AcademicPolicyModel = Object.freeze({
  table: 'academic_policies',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'pass_mark',
    'approval_workflow_enabled',
    'repeat_policy',
    'incomplete_policy',
    'withdrawal_policy',
    'probation_gpa',
    'honors_gpa',
    'require_weights_total_100',
    'at_risk_margin',
    'updated_by',
    'updated_at',
  ]),
  references: Object.freeze(['users']),
});
