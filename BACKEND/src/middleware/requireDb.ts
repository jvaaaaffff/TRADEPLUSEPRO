import type { NextFunction, Request, Response } from 'express';
import { isDbConnected } from '../config/db.js';

export function requireDb(_req: Request, res: Response, next: NextFunction) {
  if (!isDbConnected()) {
    res.status(503).json({
      ok: false,
      error:
        'MongoDB is currently disconnected. Start MongoDB Compass/local server (localhost:27017) or check MONGODB_URI in BACKEND/.env.',
    });
    return;
  }
  next();
}
