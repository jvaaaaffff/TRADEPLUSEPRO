import mongoose from 'mongoose';
import { env } from './env.js';

let lastConnectionError: string | null = null;

export async function connectDatabase(): Promise<boolean> {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    lastConnectionError = null;
    const hostInfo = mongoose.connection.host || 'localhost';
    const dbName = mongoose.connection.name || 'tradepulse';
    console.log(`[MongoDB] Connected successfully -> ${hostInfo}/${dbName}`);
    return true;
  } catch (err) {
    lastConnectionError = err instanceof Error ? err.message : String(err);
    console.error(`[MongoDB] Connection failed (${env.MONGODB_URI}): ${lastConnectionError}`);
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function getDbStatus() {
  const states: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    connected: mongoose.connection.readyState === 1,
    state: states[mongoose.connection.readyState] ?? 'unknown',
    host: mongoose.connection.host || null,
    database: mongoose.connection.name || null,
    lastError: lastConnectionError,
  };
}
