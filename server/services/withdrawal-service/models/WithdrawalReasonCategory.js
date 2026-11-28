/**
 * WithdrawalReasonCategory model: table `withdrawal_reason_categories`, owned by withdrawal-service.
 * Derived from migrations/006_withdrawals.sql (keep in sync when the schema changes).
 *
 * @typedef {object} WithdrawalReasonCategoryRow
 * @property {string} id VARCHAR(30)
 * @property {string} label VARCHAR(60)
 * @property {boolean} is_active BOOLEAN
 */
export const WithdrawalReasonCategoryModel = Object.freeze({
  table: 'withdrawal_reason_categories',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'label',
    'is_active',
  ]),
  references: Object.freeze([]),
});
