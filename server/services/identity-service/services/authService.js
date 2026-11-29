import crypto from 'crypto';
import * as userRepo from '../repositories/userRepository.js';
import { comparePassword, hashPassword, validatePasswordStrength } from '@ugs/shared/utils/password.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken, getJwtExpiresIn } from '@ugs/shared/utils/jwt.js';
import { UnauthorizedError, ValidationError, NotFoundError } from '@ugs/shared/utils/errors.js';
import { query } from '@ugs/shared/config/database.js';

export async function login({ role, identifier, username, password, userAgent, ipAddress }) {
  const cred = (identifier || username || '').trim();
  if (!cred) {
    throw new UnauthorizedError('Username or identifier is required.');
  }

  // Find user by role and identifier or username
  const user = await userRepo.findByIdentifierOrUsername(role, cred);
  if (!user) {
    throw new UnauthorizedError('Invalid username or password');
  }

  if (user.status !== 'active') {
    throw new UnauthorizedError('Deactivated your account');
  }

  // Verify password
  if (!password || String(password).trim() === '') {
    throw new UnauthorizedError('Invalid username or password');
  }

  const rawPass = String(password);
  const trimmedPass = rawPass.trim();
  let passwordValid = (await comparePassword(rawPass, user.password_hash)) ||
                      (await comparePassword(trimmedPass, user.password_hash));

  // If the account was provisioned with a default password, allow sign in if the user enters either default password
  if (!passwordValid && ['teacher', 'student', 'dept_head'].includes(user.role_id)) {
    if (trimmedPass === 'Password123!' || trimmedPass === 'AEHJSS36') {
      passwordValid = (await comparePassword('Password123!', user.password_hash)) ||
                      (await comparePassword('AEHJSS36', user.password_hash));
    }
  }

  if (!passwordValid) {
    throw new UnauthorizedError('Invalid username or password');
  }

  // If signing in as dept_head and teacher is assigned as department head, ensure role is dept_head
  if (role === 'dept_head' && user.role_id === 'teacher') {
    const headCheck = await query(
      `SELECT d.id FROM departments d JOIN teachers t ON t.id = d.head_teacher_id WHERE t.user_id = $1 LIMIT 1`,
      [user.id]
    );
    if (headCheck.rows.length > 0) {
      await query(`UPDATE users SET role_id = 'dept_head', updated_at = now() WHERE id = $1`, [user.id]);
      user.role_id = 'dept_head';
    }
  }

  // Generate tokens
  const payload = { userId: user.id, roleId: user.role_id };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  // Store refresh token hash
  const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await userRepo.createRefreshToken(user.id, tokenHash, userAgent, ipAddress, expiresAt);

  // Update last_login_at
  await userRepo.updateLastLogin(user.id);

  const profile = await userRepo.getUserProfile(user.id, user.role_id);

  return {
    accessToken,
    refreshToken,
    expiresIn: getJwtExpiresIn(),
    user: {
      id: user.id,
      roleId: user.role_id,
      username: user.username,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      mustChangePassword: user.must_change_password,
      lastLoginAt: user.last_login_at,
      createdAt: user.created_at,
    },
    profile,
  };
}

export async function refreshAccessToken(refreshToken) {
  if (!refreshToken) {
    throw new UnauthorizedError('Refresh token required.');
  }

  const decoded = verifyRefreshToken(refreshToken);
  if (!decoded || !decoded.userId) {
    throw new UnauthorizedError('Invalid or expired refresh token.');
  }

  const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
  const storedToken = await userRepo.findRefreshToken(tokenHash);
  if (!storedToken) {
    throw new UnauthorizedError('Refresh token revoked or not found.');
  }

  const user = await userRepo.findById(decoded.userId);
  if (!user) {
    throw new UnauthorizedError('User account not found.');
  }
  if (user.status !== 'active') {
    throw new UnauthorizedError('Deactivated your account');
  }

  const newAccessToken = signAccessToken({ userId: user.id, roleId: user.role_id });
  return {
    accessToken: newAccessToken,
    expiresIn: getJwtExpiresIn(),
  };
}

export async function logout(user, refreshToken) {
  if (refreshToken) {
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await userRepo.revokeRefreshToken(tokenHash);
  }
  return { ok: true };
}

export async function getMe(userId) {
  const user = await userRepo.findById(userId);
  if (!user) {
    throw new UnauthorizedError('User account not found.');
  }
  if (user.status !== 'active') {
    throw new UnauthorizedError('Deactivated your account');
  }
  const profile = await userRepo.getUserProfile(user.id, user.role_id);
  return {
    user: {
      id: user.id,
      roleId: user.role_id,
      username: user.username,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      mustChangePassword: user.must_change_password,
      lastLoginAt: user.last_login_at,
      createdAt: user.created_at,
    },
    profile,
  };
}

export async function updateProfile(userId, { firstName, lastName, phone }) {
  if (!firstName || !String(firstName).trim()) {
    throw new ValidationError('First name is required.', { firstName: 'First name is required.' });
  }
  if (!lastName || !String(lastName).trim()) {
    throw new ValidationError('Last name is required.', { lastName: 'Last name is required.' });
  }

  const res = await query(
    `UPDATE users
     SET first_name = $2, last_name = $3, phone = $4, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [userId, firstName.trim(), lastName.trim(), phone?.trim() || null]
  );
  const user = res.rows[0];

  const profile = await userRepo.getUserProfile(user.id, user.role_id);
  return {
    user: {
      id: user.id,
      roleId: user.role_id,
      username: user.username,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      mustChangePassword: user.must_change_password,
      lastLoginAt: user.last_login_at,
      createdAt: user.created_at,
    },
    profile,
  };
}

export async function changePassword(userId, { currentPassword, newPassword, confirmPassword }) {
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundError('User');

  const match = await comparePassword(currentPassword || '', user.password_hash);
  if (!match) {
    throw new ValidationError('Current password is incorrect.', {
      currentPassword: 'Current password is incorrect.',
    });
  }

  const strengthErr = validatePasswordStrength(newPassword);
  if (strengthErr) {
    throw new ValidationError(strengthErr, { newPassword: strengthErr });
  }

  // Checked when sent (the profile page also verifies it before submitting)
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw new ValidationError('Passwords do not match.', { confirmPassword: 'Passwords do not match.' });
  }

  const newHash = await hashPassword(newPassword);
  await query(
    `UPDATE users SET password_hash = $2, must_change_password = false, updated_at = now() WHERE id = $1`,
    [userId, newHash]
  );

  await userRepo.revokeAllUserRefreshTokens(userId);

  return { ok: true };
}
