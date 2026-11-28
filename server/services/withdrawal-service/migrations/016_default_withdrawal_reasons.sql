-- Up Migration
-- Migration: 016_default_withdrawal_reasons.sql (withdrawal-service)
-- No reason categories were ever created, and a category is required, so
-- students could not submit withdrawal requests on a fresh database.
-- Existing categories (same id) are left untouched.

INSERT INTO withdrawal_reason_categories (id, label, is_active) VALUES
    ('personal_family', 'Personal or family reasons', true),
    ('financial',       'Financial difficulties', true),
    ('medical',         'Medical or health reasons', true),
    ('academic',        'Academic difficulties', true),
    ('employment',      'Work or employment commitments', true),
    ('relocation',      'Relocation or transfer', true),
    ('other',           'Other', true)
ON CONFLICT (id) DO NOTHING;

-- Down Migration
-- Deactivate instead of delete: withdrawal requests may reference these rows.
UPDATE withdrawal_reason_categories SET is_active = false
WHERE id IN ('personal_family', 'financial', 'medical', 'academic', 'employment', 'relocation', 'other');
