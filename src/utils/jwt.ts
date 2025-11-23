import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { createError } from '../middleware/errorHandler';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

export interface JwtPayload {
  userId: string;
  role: 'user' | 'customer';
  firstName: string;
  lastName: string;
  email?: string;
  iat?: number;
  exp?: number;
}

/**
 * Genera un token JWT per l'utente
 */
export const generateToken = (payload: Omit<JwtPayload, 'iat' | 'exp'>): string => {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
    issuer: 'quickstock-api',
    audience: 'quickstock-users'
  } as jwt.SignOptions);
};

/**
 * Verifica e decodifica un token JWT
 */
export const verifyToken = (token: string): JwtPayload => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: 'quickstock-api',
      audience: 'quickstock-users'
    }) as JwtPayload;
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw createError('Token expired', 401);
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw createError('Invalid token', 401);
    }
    console.error('Token verification failed', error);
    throw createError('Token verification failed', 500);
  }
};

/**
 * Estrae il token dall'header Authorization
 */
export const extractTokenFromHeader = (authHeader?: string): string | null => {
  if (!authHeader) return null;  
  
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }
  
  return parts[1] || null;
};