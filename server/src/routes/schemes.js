import { Router } from 'express';
import { SCHEMES, CATEGORIES, getSchemeById, getCategory } from '../data/schemes.js';
import { recommendSchemes, buildDocumentChecklist, normaliseProfile } from '../services/eligibility.js';

const router = Router();

router.get('/categories', (_req, res) => res.json({ categories: CATEGORIES }));

/** Featured schemes for the landing page. */
router.get('/featured', (_req, res) => {
  const featuredIds = ['pm-kisan', 'ayushman-bharat', 'ignwps', 'ignoaps', 'pmay-g', 'post-matric-sc'];
  const items = featuredIds.map((id) => {
    const s = getSchemeById(id);
    return {
      id: s.id,
      slug: s.slug,
      name: s.name,
      department: s.department,
      category: s.category,
      categoryLabel: getCategory(s.category),
      benefitSummary: s.benefitSummary,
      officialLink: s.officialLink,
      tags: s.tags,
    };
  });
  res.json({ featured: items });
});

router.get('/', (req, res) => {
  const category = req.query.category;
  let items = SCHEMES;
  if (category) items = items.filter((s) => s.category === category);
  res.json({
    count: items.length,
    schemes: items.map((s) => ({ ...s, categoryLabel: getCategory(s.category) })),
    disclaimer: 'Information is compiled from official government sources. Final eligibility and approval rest with the concerned government department.',
  });
});

router.get('/:id', (req, res) => {
  const scheme = getSchemeById(req.params.id);
  if (!scheme) return res.status(404).json({ error: 'Scheme not found.' });
  res.json({ ...scheme, categoryLabel: getCategory(scheme.category) });
});

/** Ad-hoc match endpoint (used by the dashboard to recompute on progress edits). */
router.post('/match', (req, res) => {
  const profile = normaliseProfile(req.body?.profile || {});
  const lang = req.body?.language === 'en' ? 'en' : 'hi';
  const result = recommendSchemes(profile);
  res.json({ ...result, checklist: buildDocumentChecklist(result.recommendations, lang) });
});

export default router;
