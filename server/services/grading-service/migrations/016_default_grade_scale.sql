-- Up Migration
-- Migration: 016_default_grade_scale.sql (grading-service)
-- A fresh database had no grade scale, so saving marks failed until an admin
-- configured one. Install the standard scale (same as the admin UI default)
-- only when no scale is active. Admins can still change it on Grading Policies.

INSERT INTO grade_scales (id, name, is_active, effective_from, created_by)
SELECT 'gsc_default', 'Standard Undergraduate Scale', true, now(), NULL
WHERE NOT EXISTS (SELECT 1 FROM grade_scales WHERE is_active = true);

INSERT INTO grade_scale_entries (id, scale_id, letter, min_score, max_score, grade_points)
SELECT 'gsc_default_' || e.letter, 'gsc_default', e.letter, e.min_score, e.max_score, e.grade_points
FROM (VALUES
    ('A',  90.00, 100.00, 4.00),
    ('A-', 85.00,  89.99, 3.75),
    ('B+', 80.00,  84.99, 3.50),
    ('B',  75.00,  79.99, 3.00),
    ('B-', 70.00,  74.99, 2.75),
    ('C+', 65.00,  69.99, 2.50),
    ('C',  60.00,  64.99, 2.00),
    ('D',  50.00,  59.99, 1.00),
    ('F',   0.00,  49.99, 0.00)
) AS e(letter, min_score, max_score, grade_points)
WHERE EXISTS (SELECT 1 FROM grade_scales WHERE id = 'gsc_default')
ON CONFLICT (scale_id, letter) DO NOTHING;

-- Down Migration
-- Only removes the default scale if no final grade was recorded with it.
DELETE FROM grade_scales
WHERE id = 'gsc_default'
  AND NOT EXISTS (SELECT 1 FROM final_grades WHERE grade_scale_id = 'gsc_default');
