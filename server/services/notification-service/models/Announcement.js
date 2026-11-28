/**
 * Announcement model: table `announcements`, owned by notification-service.
 * Derived from migrations/007_notifications_announcements.sql (keep in sync when the schema changes).
 *
 * @typedef {object} AnnouncementRow
 * @property {string} id VARCHAR(32)
 * @property {string} title VARCHAR(160)
 * @property {string} body TEXT
 * @property {string} audience VARCHAR(10)
 * @property {string} author_id VARCHAR(32) -> users
 * @property {Date} created_at TIMESTAMPTZ
 */
export const AnnouncementModel = Object.freeze({
  table: 'announcements',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'title',
    'body',
    'audience',
    'author_id',
    'created_at',
  ]),
  references: Object.freeze(['users']),
});
