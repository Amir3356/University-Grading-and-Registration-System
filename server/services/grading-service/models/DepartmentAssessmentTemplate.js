/**
 * DepartmentAssessmentTemplate model: table `department_assessment_templates`, owned by grading-service.
 * Derived from migrations/005_assessments_grading.sql (keep in sync when the schema changes).
 *
 * @typedef {object} DepartmentAssessmentTemplateRow
 * @property {string} id VARCHAR(32)
 * @property {string} department_id VARCHAR(32) -> departments
 * @property {string} name VARCHAR(80)
 * @property {string} type VARCHAR(12)
 * @property {string} max_marks NUMERIC(6,2)
 * @property {string} weight NUMERIC(5,2)
 * @property {number} sort_order SMALLINT
 */
export const DepartmentAssessmentTemplateModel = Object.freeze({
  table: 'department_assessment_templates',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'department_id',
    'name',
    'type',
    'max_marks',
    'weight',
    'sort_order',
  ]),
  references: Object.freeze(['departments']),
});
