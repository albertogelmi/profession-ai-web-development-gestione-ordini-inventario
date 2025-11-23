import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Rate limiter per API generiche
 */
export const apiLimiter = rateLimit({
  // windowMs è il periodo di tempo in millisecondi durante il quale vengono contate le richieste
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minuti
  // max è il numero massimo di richieste consentite per IP
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'), // max 100 richieste per IP
  message: {
    error: 'Too Many Requests',
    message: 'Too many requests from this IP, please try again later.',
    retryAfter: Math.ceil(parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000') / 1000)
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

/**
 * Rate limiter più restrittivo per API di autenticazione
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuti
  max: 5, // max 5 tentativi di login per IP
  message: {
    error: 'Too Many Login Attempts',
    message: 'Too many login attempts from this IP, please try again later.',
    retryAfter: 900 // 15 minuti in secondi
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Non conta le richieste riuscite
});