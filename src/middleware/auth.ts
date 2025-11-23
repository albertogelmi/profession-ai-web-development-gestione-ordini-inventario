import { Request, Response, NextFunction } from 'express';
import { extractTokenFromHeader, JwtPayload } from '../utils/jwt';
import { createError } from './errorHandler';
import { JwtBlacklistService } from '../services/JwtBlacklistService';
import { UserRepository } from '../repositories/UserRepository';
import { CustomerRepository } from '../repositories/CustomerRepository';

// Estende l'interfaccia Request per includere user
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      token?: string;
    }
  }
}

/**
 * Funzione base per validare il token JWT e gestire la blacklist
 * Estrae e valida il token, ma non verifica ruoli o stati utente
 */
const validateTokenBase = async (req: Request): Promise<void> => {
  const authHeader = req.headers.authorization;
  const token = extractTokenFromHeader(authHeader);
  
  if (!token) {
    throw createError('Access token is required', 401);
  }

  // Verifica il token e controlla che non sia in blacklist
  const jwtBlacklistService = new JwtBlacklistService();
  const validationResult = await jwtBlacklistService.validateTokenAgainstBlacklist(token);

  if (!validationResult.isValid) {
    throw createError(validationResult.error || 'Invalid token', 401);
  }

  req.user = validationResult.decoded;
  req.token = token;
};

/**
 * Gestisce gli errori comuni per tutti i middleware di autenticazione
 */
const handleAuthError = (error: any): never => {
  console.error('Token authentication failed', error);

  let message = 'Authentication failed';
  let statusCode = 401;
  
  if (error instanceof Error) {
    message = error.message;
    // Se l'errore ha uno status code, lo usa
    if ((error as any).statusCode) {
      statusCode = (error as any).statusCode;
    }
  }
  
  throw createError(message, statusCode);
};

/**
 * Middleware per verificare la presenza e la validità del token JWT
 * Aggiunge le informazioni dell'utente alla request
 * Controlla anche se il token è nella blacklist
 * Accetta sia utenti che clienti - verifica il ruolo e chiama la funzione appropriata
 */
export const authenticateToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    await validateTokenBase(req);

    if (req.user !== undefined && req.user.role === 'user') {
      await checkUser(req.user);
    } else if (req.user !== undefined && req.user.role === 'customer') {
      await checkCustomer(req.user);
    } else {
      throw createError('Invalid user role', 403);
    }

    next();
  } catch (error) {
    handleAuthError(error);
  }
};

/**
 * Verifica che l'utente esista e sia attivo
 */
const checkUser = async (jwtPayload: JwtPayload): Promise<void> => {
  // Verifica che l'utente esista e sia attivo
  const userRepository = new UserRepository();
  const user = await userRepository.findById(jwtPayload.userId);

  if (!user) {
    throw createError('User not found', 404);
  }

  if (user.isBlocked) {
    throw createError('User is blocked', 403);
  }

  if (!user.isActive) {
    throw createError('User is not active', 403);
  }
};

/**
 * Verifica che il cliente esista e sia attivo
 */
const checkCustomer = async (jwtPayload: JwtPayload): Promise<void> => {
  // Verifica che il cliente esista e sia attivo
  const customerRepository = new CustomerRepository();

  if (isNaN(Number(jwtPayload.userId))) {
    throw createError('Invalid customer ID in token', 400);
  }

  const customer = await customerRepository.findById(parseInt(jwtPayload.userId));

  if (!customer) {
    throw createError('Customer not found', 404);
  }

  if (customer.isBlocked) {
    throw createError('Customer is blocked', 403);
  }

  if (!customer.isActive) {
    throw createError('Customer is not active', 403);
  }
};

/**
 * Middleware per autenticare esclusivamente utenti (role: 'user')
 * Utilizzato per API che possono essere chiamate solo da utenti
 */
export const authenticateTokenUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    await validateTokenBase(req);

    if (!req.user) {
      throw createError('Invalid token payload', 401);
    }

    // Verifica che il ruolo sia effettivamente 'user'
    if (req.user.role !== 'user') {
      throw createError('Access restricted to users only', 403);
    }

    await checkUser(req.user);
    next();
  } catch (error) {
    handleAuthError(error);
  }
};

/**
 * Middleware per autenticare esclusivamente clienti (role: 'customer')
 * Utilizzato per API che possono essere chiamate solo da clienti
 */
export const authenticateTokenCustomer = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    await validateTokenBase(req);

    if (!req.user) {
      throw createError('Invalid token payload', 401);
    }

    // Verifica che il ruolo sia effettivamente 'customer'
    if (req.user.role !== 'customer') {
      throw createError('Access restricted to customers only', 403);
    }

    await checkCustomer(req.user);
    next();
  } catch (error) {
    handleAuthError(error);
  }
};