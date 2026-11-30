import mongoose from 'mongoose';
import { env } from './config/env.js';

let connected = false;

export function isDbConnected() {
  return connected && mongoose.connection.readyState === 1;
}

export async function connectDb() {
  if (!env.mongodbUri) {
    console.warn('[db] MONGODB_URI not set - using in-memory store.');
    return false;
  }
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 4000 });
    connected = true;
    console.log('[db] Connected to MongoDB.');
    return true;
  } catch (err) {
    connected = false;
    console.warn(`[db] MongoDB unavailable (${err.message}). Using in-memory store.`);
    return false;
  }
}
