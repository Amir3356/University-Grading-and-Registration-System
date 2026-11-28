/**
 * Assessment model: table `assessments`, owned by grading-service.
 * Derived from migrations/005_assessments_grading.sql (keep in sync when the schema changes).
 *
 * @typedef {object} AssessmentRow
 * @property {string} id VARCHAR(32)
 * @property {string} offering_id VARCHAR(32) -> course_offerings
 * @property {string} name VARCHAR(80)
 * @property {string} type VARCHAR(12)
 * @property {string} max_marks NUMERIC(6,2)
 * @property {string} weight NUMERIC(5,2)
 * @property {Date} due_date DATE
 * @property {string|null} description TEXT
 * @property {boolean} is_released BOOLEAN
 * @property {Date|null} released_at TIMESTAMPTZ
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const AssessmentModel = Object.freeze({
  table: 'assessments',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'offering_id',
    'name',
    'type',
    'max_marks',
    'weight',
    'due_date',
    'description',
    'is_released',
    'released_at',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['course_offerings']),
});
