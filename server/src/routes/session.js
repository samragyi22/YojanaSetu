import { Router } from 'express';
import { createSession, getSession, updateSession, listSessions } from '../store.js';
import { processTurn, startConversation, getNextSlot, questionFor, SLOTS } from '../services/conversation.js';
import { recommendSchemes, buildDocumentChecklist } from '../services/eligibility.js';

const router = Router();

/** Create a new intake session and return the opening message. */
router.post('/', async (req, res) => {
  const language = req.body?.language === 'en' ? 'en' : 'hi';
  const opener = startConversation(language);
  const saved = await createSession({ language });
  const merged = { ...saved, ...opener.session, _id: saved._id, createdAt: saved.createdAt };
  await updateSession(saved._id, {
    language: merged.language,
    profile: merged.profile,
    pending: merged.pending,
    turns: merged.turns,
    currentSlot: merged.currentSlot,
    completed: merged.completed,
  });
  res.json({ sessionId: saved._id, reply: opener.reply, session: merged });
});

router.get('/', async (_req, res) => {
  const sessions = await listSessions(50);
  res.json({ count: sessions.length, sessions });
});

router.get('/:id', async (req, res) => {
  const session = await getSession(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  let results = null;
  if (session.completed) {
    const r = recommendSchemes(session.profile || {});
    results = { ...r, checklist: buildDocumentChecklist(r.recommendations, session.language) };
  }
  return res.json({ session, results });
});

/** Process one conversational turn (typed or transcribed speech). */
router.post('/:id/message', async (req, res) => {
  const session = await getSession(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const text = typeof req.body?.text === 'string' ? req.body.text : '';
  if (req.body?.language && ['hi', 'en'].includes(req.body.language)) {
    session.language = req.body.language;
  }

  const { reply, session: next, done, results } = await processTurn(session, text);
  await updateSession(session._id, {
    language: next.language,
    profile: next.profile,
    pending: next.pending,
    turns: next.turns,
    currentSlot: next.currentSlot,
    completed: next.completed || false,
  });

  res.json({
    reply,
    done: Boolean(done),
    session: { ...next, _id: session._id },
    results: results || null,
  });
});

/** Change language mid-session and re-ask the current question. */
router.post('/:id/language', async (req, res) => {
  const session = await getSession(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found.' });
  const language = req.body?.language === 'en' ? 'en' : 'hi';
  session.language = language;
  const slot = SLOTS.find((s) => s.key === session.currentSlot) || getNextSlot(session.profile || {});
  const reply = language === 'en'
    ? `Okay, switching to English. ${questionFor(slot, language)}`
    : `ठीक है, हिंदी में जारी रखते हैं। ${questionFor(slot, language)}`;
  const turns = [...(session.turns || []), { role: 'assistant', text: reply, slot: slot?.key || null }];
  await updateSession(session._id, { language, turns });
  res.json({ reply, session: { ...session, language, turns } });
});

/** Discard collected data and start over in the same session. */
router.post('/:id/restart', async (req, res) => {
  const existing = await getSession(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Session not found.' });
  const language = req.body?.language || existing.language || 'hi';
  const opener = startConversation(language);
  await updateSession(existing._id, {
    language: opener.session.language,
    profile: {},
    pending: {},
    turns: opener.session.turns,
    currentSlot: opener.session.currentSlot,
    completed: false,
  });
  res.json({ sessionId: existing._id, reply: opener.reply, session: { ...opener.session, _id: existing._id } });
});

export default router;
