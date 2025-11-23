import morgan from 'morgan';
import fs from 'fs';
import path from 'path';
import { Request, Response } from 'express';
import dotenv from 'dotenv';

dotenv.config();

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Create write stream for log file
const accessLogStream = fs.createWriteStream(
  path.join(logsDir, 'access.log'),
  { flags: 'a' }
);

// Custom token for user ID from JWT
morgan.token('user-id', (req: Request) => {
  return req.user?.userId?.toString() || 'anonymous';
});

// Custom token for Rome timezone
morgan.token('date-rome', () => {
  return new Date().toLocaleString('it-IT', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
});

// Custom token for request body (only for non-sensitive routes)
morgan.token('req-body', (req: Request) => {
  if (req.path.includes('login') || req.path.includes('password')) {
    return '[HIDDEN]';
  }
  if (!req.body || Object.keys(req.body).length === 0) {
    return '[EMPTY]';
  }
  const bodyStr = JSON.stringify(req.body);
  return bodyStr ? bodyStr.substring(0, 200) : '[EMPTY]'; // Limit body size
});

// Custom token for response body (limited)
morgan.token('res-body', (req: Request, res: Response) => {
  if (req.path.includes('login') || req.path.includes('password')) {
    return '[HIDDEN]';
  }
  if (!res.locals.responseBody) {
    return '[EMPTY]';
  }
  const bodyStr = JSON.stringify(res.locals.responseBody);
  return bodyStr ? bodyStr.substring(0, 200) : '[EMPTY]';
});

const logFormat = `
┌─ Request: :method :url HTTP/:http-version
├─ Client: :remote-addr | User: :user-id 
├─ Status: :status | Size: :res[content-length] | Time: :response-time ms
├─ Time: :date-rome (Rome)
├─ User-Agent: ":user-agent"
├─ Request Body: :req-body
└─ Response Body: :res-body
`;

/**
 * Middleware per loggare request e response sia su console che su file
 */
export const accessLogger = morgan(logFormat, {
  stream: {
    write: (message: string) => {
      // Write to file
      accessLogStream.write(message);
      // Also log to console in development
      if (process.env.NODE_ENV === 'development') {
        console.info(message);
      }
    }
  }
});

/**
 * Middleware per catturare il response body per il logging
 */
export const captureResponseBody = (req: Request, res: Response, next: Function) => {
  const originalSend = res.send;
  
  res.send = function(body: any) {
    // Se nel body c'è un oggetto JSON, prova a parsarlo
    let jsonBody;
    try {
      jsonBody = JSON.parse(body);
      // Se nel body c'è lo stack trace di un errore, lo rimuove
      if (jsonBody && jsonBody.stack) {
        delete jsonBody.stack;
      }
      // Salva il body parsato in res.locals per il logging
      res.locals.responseBody = jsonBody;
    } catch (error) {
      // Se il parse fallisce, logga un warning
      console.warn('Failed to parse response body as JSON:', error);
    }
    // Chiama res.send con il body modificato (se parsing ok) o originale
    return originalSend.call(this, jsonBody ? JSON.stringify(jsonBody) : body);
  };
  
  next();
};