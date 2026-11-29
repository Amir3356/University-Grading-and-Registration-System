import '../config/env.js';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';


const getJwtSecret = () => process.env.JWT_SECRET || 'secret_jwt_access_key_university_grading';
const getJwtRefreshSecret = () => process.env.JWT_REFRESH_SECRET || 'secret_jwt_refresh_key_university_grading';
export const getJwtExpiresIn = () => parseInt(process.env.JWT_EXPIRES_IN || '86400', 10);
const getJwtRefreshExpiresIn = () => parseInt(process.env.JWT_REFRESH_EXPIRES_IN || '604800', 10);

export function signAccessToken(payload) {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: getJwtExpiresIn(),
    jwtid: crypto.randomUUID(),
  });
}

// Every token gets a unique id (jti): without it, two logins for the same user in the
// same second produced identical refresh tokens, and the second login failed on the
// unique token_hash constraint (HTTP 409).
export function signRefreshToken(payload) {
  return jwt.sign(payload, getJwtRefreshSecret(), {
    expiresIn: getJwtRefreshExpiresIn(),
    jwtid: crypto.randomUUID(),
  });
}

export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, getJwtSecret());
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, getJwtRefreshSecret());
  } catch {
    return null;
  }
}
