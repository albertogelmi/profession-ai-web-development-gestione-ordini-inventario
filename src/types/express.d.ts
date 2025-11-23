// types/express.d.ts - Estensioni TypeScript per Express

import { JwtPayload } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      token?: string;
      requestId?: string;
    }
  }
}

// Estende il modulo express per includere i tipi personalizzati
declare module 'express-serve-static-core' {
  interface Request {
    user?: JwtPayload;
    token?: string;
    requestId?: string;
  }
}