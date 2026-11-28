/**
 * WithdrawalClearance model: table `withdrawal_clearances`, owned by withdrawal-service.
 * Derived from migrations/006_withdrawals.sql (keep in sync when the schema changes).
 *
 * @typedef {object} WithdrawalClearanceRow
 * @property {string} request_id VARCHAR(32) -> withdrawal_requests
 * @property {string} office VARCHAR(12)
 * @property {string} status VARCHAR(10)
 * @property {string|null} cleared_by VARCHAR(32) -> users
 * @property {Date|null} cleared_at TIMESTAMPTZ
 * @property {string|null} remarks TEXT
 */
export const WithdrawalClearanceModel = Object.freeze({
  table: 'withdrawal_clearances',
  primaryKey: Object.freeze(['request_id', 'office']),
  columns: Object.freeze([
    'request_id',
    'office',
    'status',
    'cleared_by',
    'cleared_at',
    'remarks',
  ]),
  references: Object.freeze(['users', 'withdrawal_requests']),
});
