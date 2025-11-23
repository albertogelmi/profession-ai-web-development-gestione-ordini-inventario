import { Request, Response, NextFunction } from 'express';
import { errorEmitter } from '../utils/errorEmitter';

export interface AppError extends Error {
  statusCode?: number;
  errorName?: string;
  isOperational?: boolean;
}

/**
 * Crea un errore personalizzato con status code
 */
export const createError = (message: string, statusCode: number): AppError => {
  const error = new Error(message) as AppError;
  error.statusCode = statusCode;
  error.errorName = getErrorName(statusCode);
  error.isOperational = true;
  return error;
};

/**
 * Restituisce il nome dell'errore basato sullo status code
 */
const getErrorName = (statusCode: number): string => {
  switch (statusCode) {
    case 400: return 'Bad Request';
    case 401: return 'Unauthorized';
    case 403: return 'Forbidden';
    case 404: return 'Not Found';
    case 409: return 'Conflict';
    case 422: return 'Unprocessable Entity';
    case 429: return 'Too Many Requests';
    case 500: return 'Internal Server Error';
    case 502: return 'Bad Gateway';
    case 503: return 'Service Unavailable';
    default: return 'Error';
  }
};

/**
 * Handler per errori non gestiti
 */
export const setupGlobalErrorHandlers = (): void => {
  // Gestisce promise rejection non gestite
  // Process è un EventEmitter nativo di Node.js che emette eventi relativi al processo in esecuzione
  // Registra un listener per l'evento 'unhandledRejection', che viene emesso quando una Promise viene rifiutata senza un gestore di errori
  process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
    const error = new Error(`Unhandled Rejection: ${reason}`);
    errorEmitter.emitCriticalError(error, {
      path: 'global',
      method: 'unhandledRejection'
    });
    
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    // Graceful shutdown
    process.exit(1);
  });

  // Gestisce eccezioni non gestite
  process.on('uncaughtException', (error: Error) => {
    errorEmitter.emitCriticalError(error, {
      path: 'global',
      method: 'uncaughtException'
    });
    
    console.error('Uncaught Exception:', error);
    // Graceful shutdown
    process.exit(1);
  });
};

/**
 * Middleware per gestire le 404
 */
export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
  const error = createError(`Route not found: ${req.method} ${req.originalUrl}`, 404);
  next(error);
};

/**
 * Error handler middleware principale
 */
export const errorHandler = (err: AppError, req: Request, res: Response, next: NextFunction): void => {
  // Determina status code
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  
  // Gestione errori specifici
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation Error';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid data format';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  const severity = statusCode >= 500 ? 'high' : statusCode >= 400 ? 'medium' : 'low';
  
  const errorContext = {
    userId: req.user?.userId,
    path: req.path,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    severity: severity as 'low' | 'medium' | 'high'
  };

  errorEmitter.emitError(err, errorContext);

  // Response
  const response: any = {
    error: getErrorName(statusCode),
    message: message,
    details: {
      path: req.path,
      method: req.method,
      timestamp: new Date().toISOString()
    }
  };

  // Aggiunge request ID se presente
  if (req.headers['x-request-id']) {
    response.requestId = req.headers['x-request-id'];
  }

  res.status(statusCode).json(response);
};

/**
 * Wrapper per le funzioni async che cattura automaticamente gli errori
 * Ritorna un middleware che inoltra gli errori a next(err)
 */
export const asyncHandler = (fn: Function) => {
  // Restituisce un middleware che gestisce gli errori
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
