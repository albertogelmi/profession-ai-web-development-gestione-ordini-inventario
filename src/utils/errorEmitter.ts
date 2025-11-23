import { EventEmitter } from 'events';
import { AppError } from '../middleware/errorHandler';
import fs from 'fs';
import path from 'path';

export interface ErrorEvent {
  error: Error;
  context?: {
    userId?: string;
    path?: string;
    method?: string;
    ip?: string;
    userAgent?: string;
    timestamp: Date;
    severity: 'low' | 'medium' | 'high' | 'critical';
  };
}

class ErrorEventEmitter extends EventEmitter {
  private errorLogPath: string;

  constructor() {
    super();
    this.errorLogPath = path.join(process.cwd(), 'logs', 'errors.log');
    this.setupListeners();
  }

  private setupListeners() {
    // Listener per logging degli errori
    this.on('error', this.logError.bind(this));
    
    // Listener per errori critici
    this.on('critical-error', this.handleCriticalError.bind(this));
    
    // Listener per errori di database
    this.on('database-error', this.handleDatabaseError.bind(this));

    // Listener per errori business logic
    this.on('business-error', this.handleBusinessError.bind(this));
  }

  // Metodo per il logging degli errori
  private logError(errorEvent: ErrorEvent) {
    const timestamp = errorEvent.context?.timestamp || new Date();
    const severity = errorEvent.context?.severity || 'medium';
    const appError = errorEvent.error as AppError;
    const statusCode = appError.statusCode || 500;
    const errorName = appError.errorName || 'Internal Server Error';
    
    const logEntry = [
      '',
      '╔═══════════════════════════════════════════════════════════════════',
      `║ 🚨 ERROR LOG - ${timestamp.toISOString()}`,
      `║ 📊 Severity: ${severity.toUpperCase()}`,
      '╠═══════════════════════════════════════════════════════════════════',
      `║ 🔢 Status: ${statusCode} (${errorName})`,
      `║ 🔥 ${errorEvent.error.name}: ${errorEvent.error.message}`,
      '║',
      `║ 📍 Location: ${errorEvent.context?.method || 'unknown'} ${errorEvent.context?.path || 'unknown'}`,
      `║ 👤 User: ${errorEvent.context?.userId || 'anonymous'}`,
      `║ 🌐 IP: ${errorEvent.context?.ip || 'unknown'}`,
      `║ 📱 User-Agent: ${errorEvent.context?.userAgent || 'unknown'}`,
      // Mostra stack trace solo se NON è un errore operazionale (controllato)
      ...(!appError.isOperational ? [
        '║',
        '║ 📚 Stack Trace:',
        ...(errorEvent.error.stack ? errorEvent.error.stack.split('\n').map(line => `║   ${line}`) : ['║   No stack trace available']),
        '║',
      ] : []),
      '╚═══════════════════════════════════════════════════════════════════',
      ''
    ].join('\n');
    
    // Log su file
    fs.appendFileSync(this.errorLogPath, logEntry + '\n');
    
    // Log su console in development
    if (process.env.NODE_ENV === 'development') {
      console.error(`${logEntry}`);
    }
  }

  // Gestione specifica per errori critici
  private handleCriticalError(errorEvent: ErrorEvent) {
    const timestamp = errorEvent.context?.timestamp || new Date();

    const criticalLog = [
      '',
      '╔═══════════════════════════════════════════════════════════════════',
      '║                    CRITICAL ERROR DETECTED',
      '╠═══════════════════════════════════════════════════════════════════',
      `║ 🕒 Time: ${timestamp.toISOString()}`,
      `║ 🚨 Error: ${errorEvent.error.message}`,
      `║ 📍 Location: ${errorEvent.context?.method || 'unknown'} - ${errorEvent.context?.path || 'unknown'}`,
      '╚═══════════════════════════════════════════════════════════════════',
      ''
    ].join('\n');
    
    console.error(criticalLog);
    fs.appendFileSync(this.errorLogPath, criticalLog + '\n');
    
    // Qui si potrebbero inviare notifiche, email, etc.
  }

  // Gestione specifica per errori di database
  private handleDatabaseError(errorEvent: ErrorEvent) {
    const timestamp = errorEvent.context?.timestamp || new Date();

    const dbErrorLog = [
      '',
      '╔═══════════════════════════════════════════════════════════════════',
      '║                    DATABASE ERROR DETECTED',
      '╠═══════════════════════════════════════════════════════════════════',
      `║ 🕒 Time: ${timestamp.toISOString()}`,
      `║ 🚨 Error: ${errorEvent.error.message}`,
      `║ 📍 Location: ${errorEvent.context?.path || 'unknown'}`,
      '╚═══════════════════════════════════════════════════════════════════',
      ''
    ].join('\n');
    
    console.error(dbErrorLog);
    fs.appendFileSync(this.errorLogPath, dbErrorLog + '\n');

    // Qui si potrebbe implementare retry logic, fallback, etc.
  }

  // Gestione specifica per errori di database
  private handleBusinessError(errorEvent: ErrorEvent) {
    const timestamp = errorEvent.context?.timestamp || new Date();

    const businessLog = [
      '',
      '╔═══════════════════════════════════════════════════════════════════',
      '║                    BUSINESS ERROR DETECTED',
      '╠═══════════════════════════════════════════════════════════════════',
      `║ 🕒 Time: ${timestamp.toISOString()}`,
      `║ 🚨 Error: ${errorEvent.error.message}`,
      `║ 📍 Location: ${errorEvent.context?.path || 'unknown'}`,
      '╚═══════════════════════════════════════════════════════════════════',
      ''
    ].join('\n');
    
    console.error(businessLog);
    fs.appendFileSync(this.errorLogPath, businessLog + '\n');
  }

  /**
   * Emette un errore generico
   */
  emitError(error: Error, context?: Partial<ErrorEvent['context']>) {
    this.emit('error', {
      error,
      context: {
        ...context,
        timestamp: new Date(),
        severity: context?.severity || 'medium'
      }
    });
  }

  /**
   * Emette un errore critico
   */
  emitCriticalError(error: Error, context?: Partial<ErrorEvent['context']>) {
    this.emit('critical-error', {
      error,
      context: {
        ...context,
        timestamp: new Date()
      }
    });
  }

  /**
   * Emette un errore di database
   */
  emitDatabaseError(error: Error, context?: Partial<ErrorEvent['context']>) {
    this.emit('database-error', {
      error,
      context: {
        ...context,
        timestamp: new Date()
      }
    });
  }

  /**
   * Emette un errore di business logic
   */
  emitBusinessError(error: Error, context?: Partial<ErrorEvent['context']>) {
    this.emit('business-error', {
      error,
      context: {
        ...context,
        timestamp: new Date()
      }
    });
  }
}

// Singleton instance
export const errorEmitter = new ErrorEventEmitter();