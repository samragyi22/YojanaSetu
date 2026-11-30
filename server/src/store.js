import { nanoid } from 'nanoid';
import { Session } from './models/Session.js';
import { isDbConnected } from './db.js';

/**
 * Storage abstraction over MongoDB with an in-memory fallback so the
 * prototype runs even when a database is not available.
 */
const memory = new Map();

const clone = (o) => JSON.parse(JSON.stringify(o));

export async function createSession(partial = {}) {
  const doc = {
    _id: nanoid(12),
    language: partial.language || 'hi',
    profile: partial.profile || {},
    pending: partial.pending || {},
    turns: partial.turns || [],
    currentSlot: partial.currentSlot || null,
    completed: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (isDbConnected()) {
    await Session.create(doc);
  } else {
    memory.set(doc._id, clone(doc));
  }
  return clone(doc);
}

export async function getSession(id) {
  if (!id) return null;
  if (isDbConnected()) {
    const doc = await Session.findById(id).lean();
    return doc ? clone(doc) : null;
  }
  return memory.has(id) ? clone(memory.get(id)) : null;
}

export async function updateSession(id, patch) {
  const clean = { ...patch, updatedAt: new Date().toISOString() };
  if (isDbConnected()) {
    const doc = await Session.findByIdAndUpdate(id, clean, { new: true }).lean();
    return doc ? clone(doc) : null;
  }
  const existing = memory.get(id);
  if (!existing) return null;
  const next = { ...existing, ...clean };
  memory.set(id, next);
  return clone(next);
}

export async function listSessions(limit = 50) {
  if (isDbConnected()) {
    const docs = await Session.find().sort({ updatedAt: -1 }).limit(limit).lean();
    return docs.map(clone);
  }
  return [...memory.values()].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, limit).map(clone);
}

export const storeBackend = () => (isDbConnected() ? 'mongodb' : 'memory');
