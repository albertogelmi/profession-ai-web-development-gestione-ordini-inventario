import helmet from 'helmet';
import cors from 'cors';
import { CorsOptions } from 'cors';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Configurazione CORS basata su variabili d'ambiente
 */
const corsOptions: CorsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'];

    // In sviluppo, permetti richieste senza origin
    if (process.env.NODE_ENV === 'development' && !origin) {
      return callback(null, true);
    } else if (!origin) {
      console.error('No origin provided, blocking request');
      return callback(new Error('Not allowed by CORS'));
    }

    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.error(`CORS origin not allowed: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true, // Permetti cookies
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-Total-Count', 'X-Page-Count']
};

/**
 * Configurazione Helmet per sicurezza
 */
const helmetOptions = {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.socket.io"],
      scriptSrcAttr: ["'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false,
};

export const corsMiddleware = cors(corsOptions);
export const helmetMiddleware = helmet(helmetOptions);