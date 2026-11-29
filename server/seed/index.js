import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '@ugs/shared/config/database.js';
import { invalidateAll, closeCache } from '@ugs/shared/cache/index.js';

// System Roles and Permissions
const rolesData = [
  {
    id: 'admin',
    name: 'System Administrator',
    description: 'Manages the academic environment, users and grading policies.',
    permissions: [
      'users.manage',
      'academics.manage',
      'grades.approve',
      'grades.publish',
      'settings.manage',
      'audit.view',
    ],
  },
  {
    id: 'dept_head',
    name: 'Department Head',
    description: 'Supervises departmental academic activities, reviews and approves grades.',
    permissions: [
      'department.view',
      'courses.view_department',
      'teachers.view_department',
      'students.view_department',
      'grades.approve_department',
      'reports.department',
    ],
  },
  {
    id: 'teacher',
    name: 'Teacher',
    description: 'Manages assessments and grades for assigned course offerings.',
    permissions: [
      'courses.view_assigned',
      'assessments.manage',
      'grades.enter',
      'grades.submit',
      'reports.course',
    ],
  },
  {
    id: 'student',
    name: 'Student',
    description: 'Views own courses, grades, GPA and transcript.',
    permissions: [
      'grades.view_own',
      'transcript.view_own',
    ],
  },
];

// Admin credentials: the seed creates exactly one administrator account
const ADMIN = {
  username: 'AEHJSS',
  password: 'AEHJSS36',
};

// Internal id of the seeded administrator (other records are reassigned to it)
const ADMIN_ID = 'usr_0001';

export async function seedDatabase() {
  console.log('--- Starting database seeding (Admin Credentials only) ---');

  const passwordHash = await bcrypt.hash(ADMIN.password, 10);

  await withTransaction(async (client) => {
    // 1. Roles & Permissions (required for user authentication and role assignments)
    console.log('Seeding roles and permissions...');
    for (const r of rolesData) {
      await client.query(
        `INSERT INTO roles (id, name, description) VALUES ($1, $2, $3)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description`,
        [r.id, r.name, r.description || null]
      );
      if (Array.isArray(r.permissions)) {
        for (const p of r.permissions) {
          await client.query(
            `INSERT INTO role_permissions (role_id, permission) VALUES ($1, $2)
             ON CONFLICT DO NOTHING`,
            [r.id, p]
          );
        }
      }
    }

    // 2. Admin account (username + password). The users table also requires a name and an
    //    email, so neutral placeholders are stored; they can be changed on the Profile page.
    console.log('Seeding admin credentials...');
    await client.query(
      `INSERT INTO users (
         id, role_id, username, first_name, last_name, email,
         password_hash, must_change_password, status, is_seed
       ) VALUES ($1, 'admin', $2, 'System', 'Administrator', $3, $4, false, 'active', true)
       ON CONFLICT (id) DO UPDATE SET
         role_id = 'admin',
         username = EXCLUDED.username,
         first_name = EXCLUDED.first_name,
         last_name = EXCLUDED.last_name,
         email = EXCLUDED.email,
         phone = NULL,
         password_hash = EXCLUDED.password_hash,
         is_seed = true,
         status = 'active'`,
      [ADMIN_ID, ADMIN.username, `${ADMIN.username.toLowerCase()}@admin.local`, passwordHash]
    );

    // Reassign foreign key references to the seeded admin
    await client.query(`UPDATE grade_scales SET created_by = '${ADMIN_ID}' WHERE created_by != '${ADMIN_ID}'`);
    await client.query(`UPDATE registration_periods SET created_by = '${ADMIN_ID}' WHERE created_by != '${ADMIN_ID}'`);
    await client.query(`UPDATE semester_registrations SET reviewed_by = '${ADMIN_ID}' WHERE reviewed_by IS NOT NULL AND reviewed_by != '${ADMIN_ID}'`);
    await client.query(`UPDATE withdrawal_requests SET decided_by = '${ADMIN_ID}' WHERE decided_by IS NOT NULL AND decided_by != '${ADMIN_ID}'`);
    await client.query(`UPDATE withdrawal_clearances SET cleared_by = '${ADMIN_ID}' WHERE cleared_by IS NOT NULL AND cleared_by != '${ADMIN_ID}'`);
    await client.query(`UPDATE users SET created_by = '${ADMIN_ID}' WHERE created_by IS NOT NULL AND created_by != '${ADMIN_ID}'`);
    await client.query(`UPDATE announcements SET author_id = '${ADMIN_ID}' WHERE author_id != '${ADMIN_ID}'`);
    await client.query(`UPDATE university_settings SET updated_by = '${ADMIN_ID}' WHERE updated_by IS NOT NULL AND updated_by != '${ADMIN_ID}'`);
    await client.query(`UPDATE academic_policies SET updated_by = '${ADMIN_ID}' WHERE updated_by IS NOT NULL AND updated_by != '${ADMIN_ID}'`);

    // Remove all operational seed data: grades, assessments, enrollments, courses, complaints, registrations
    console.log('Cleaning up operational seed data...');
    await client.query('DELETE FROM assessment_scores');
    await client.query('DELETE FROM assessments');
    await client.query('DELETE FROM department_assessment_templates');
    await client.query('DELETE FROM grade_submission_reviews');
    await client.query('DELETE FROM grade_submissions');
    await client.query('DELETE FROM final_grades');
    await client.query('DELETE FROM complaints');
    await client.query('DELETE FROM withdrawal_clearances');
    await client.query('DELETE FROM withdrawal_requests');
    await client.query('DELETE FROM semester_registrations');
    await client.query('DELETE FROM registration_period_types');
    await client.query('DELETE FROM registration_periods');
    await client.query('DELETE FROM course_enrollments');
    await client.query('DELETE FROM course_offerings');
    await client.query('DELETE FROM program_courses');
    await client.query('DELETE FROM policy_excluded_courses');
    await client.query('DELETE FROM courses');

    // Reset department head foreign keys before clearing teacher profiles
    await client.query('UPDATE departments SET head_teacher_id = NULL');
    await client.query('DELETE FROM students');
    await client.query('DELETE FROM teachers');

    // Clean up notifications, announcements and refresh tokens for non-admin users
    await client.query('DELETE FROM notifications');
    await client.query('DELETE FROM announcements');
    await client.query(`DELETE FROM refresh_tokens WHERE user_id != '${ADMIN_ID}'`);

    // Remove all users except the seeded admin
    await client.query(`DELETE FROM users WHERE id != '${ADMIN_ID}'`);
    console.log(`Admin account ready (username ${ADMIN.username}); all other seed data cleared.`);
  });

  // The data changed underneath every service: drop all cached values
  await invalidateAll();

  console.log('--- Database seeding completed successfully! ---');
}

export const runSeed = seedDatabase;

// Run standalone if executed directly
if (process.argv[1] && (process.argv[1].endsWith('seed/index.js') || process.argv[1].endsWith('seed.js'))) {
  seedDatabase()
    .then(async () => {
      await closeCache();
      await pool.end();
    })
    .catch(async (err) => {
      console.error('Seeding error:', err);
      await closeCache();
      await pool.end();
      process.exit(1);
    });
}
