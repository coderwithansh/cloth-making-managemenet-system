import jwt, { SignOptions } from 'jsonwebtoken';
import { Role } from '@prisma/client';

export interface JwtUserPayload {
  userId: string;
  email: string;
  role: Role;
}

const isProduction = process.env.NODE_ENV === 'production';
const envSecret = process.env.JWT_SECRET;

if (isProduction && (!envSecret || envSecret.length < 32)) {
  throw new Error('FATAL SECURITY ERROR: JWT_SECRET must be set to at least 32 characters in production.');
}

const JWT_SECRET = envSecret || 'super_secure_jwt_secret_change_in_production_tsms_2026_xyz';
const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'];

/**
 * Signs a JWT token containing user identity and role using strict HS256 algorithm.
 */
export function generateToken(payload: JwtUserPayload): string {
  const options: SignOptions = {
    expiresIn: JWT_EXPIRES_IN,
    algorithm: 'HS256',
  };
  return jwt.sign(payload, JWT_SECRET, options);
}

/**
 * Verifies and decodes a JWT token strictly expecting HS256 algorithm.
 * Throws JsonWebTokenError or TokenExpiredError if invalid.
 */
export function verifyToken(token: string): JwtUserPayload {
  return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as JwtUserPayload;
}
