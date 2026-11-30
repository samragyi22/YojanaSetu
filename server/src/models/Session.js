import mongoose from 'mongoose';

const turnSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    text: { type: String, default: '' },
    slot: { type: String, default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    _id: { type: String },
    language: { type: String, default: 'hi' },
    profile: { type: Object, default: {} },
    pending: { type: Object, default: {} },
    turns: { type: [turnSchema], default: [] },
    currentSlot: { type: String, default: null },
    completed: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

export const Session = mongoose.models.Session || mongoose.model('Session', sessionSchema);
