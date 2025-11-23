import { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import { createError } from './errorHandler';

dotenv.config();

/**
 * Middleware per limitare l'accesso solo al dominio specificato in .env
 * Controlla l'header Host della richiesta
 */
export const domainRestriction = (req: Request, res: Response, next: NextFunction): void => {
  const allowedDomain = process.env.ALLOWED_DOMAIN || 'localhost';
  const host = req.get('host');
  
  if (!host) {
    const error = createError('Host header is required', 400);
    next(error);
    return;
  }

  // Estrae solo il dominio senza porta
  const domain = host.split(':')[0];
  
  if (domain !== allowedDomain) {
    console.error(`Domain ${domain} not allowed`);
    const error = createError(`Access denied. Only ${allowedDomain} is allowed.`, 403);
    next(error);
    return;
  }

  next();
};