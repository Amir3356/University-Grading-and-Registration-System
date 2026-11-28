/**
 * Notification model: table `notifications`, owned by notification-service.
 * Derived from migrations/007_notifications_announcements.sql (keep in sync when the schema changes).
 *
 * @typedef {object} NotificationRow
 * @property {string} id VARCHAR(32)
 * @property {string} user_id VARCHAR(32) -> users
 * @property {string} title VARCHAR(160)
 * @property {string} message TEXT
 * @property {string} type VARCHAR(20)
 * @property {string|null} link VARCHAR(255)
 * @property {boolean} is_read BOOLEAN
 * @property {Date|null} read_at TIMESTAMPTZ
 * @property {Date} created_at TIMESTAMPTZ
 */
export const NotificationModel = Object.freeze({
  table: 'notifications',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'user_id',
    'title',
    'message',
    'type',
    'link',
    'is_read',
    'read_at',
    'created_at',
  ]),
  references: Object.freeze(['users']),
});
