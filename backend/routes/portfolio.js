'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { validate, parseId, slugify, SLUG_RE, HEX_COLOR_RE } = require('../utils/validate');
const { asyncHandler, ApiError, ok, created } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');
const { buildPortfolioView } = require('../services/portfolioView');
const { generatePortfolioPdf } = require('../services/pdf');

const router = express.Router();

const RESERVED_SLUGS = new Set(['admin', 'api', 'dashboard', 'login', 'register', 'auth', 'api', 'portfolio', 'public', 'assets', 'uploads']);
const SECTION_TYPES = ['intro', 'education', 'skills', 'projects', 'certificates', 'experience', 'achievements', 'publications', 'links', 'contact'];

const portfolioSchema = {
  portfolio_title: { type: 'string', required: true, max: 180, label: 'Portfolio title' },
  template_name: { type: 'enum', enum: ['modern', 'minimal', 'creative', 'technical', 'academic', 'corporate'], default: 'modern', label: 'Template' },
  accent_color: { type: 'string', max: 7, default: '#3B82F6', label: 'Accent colour' },
  hero_tagline: { type: 'string', max: 200, label: 'Tagline' },
  about_section: { type: 'text', max: 4000, label: 'About section' },
  visibility: { type: 'enum', enum: ['public', 'private'], default: 'private', label: 'Visibility' },
  show_email: { type: 'bool', default: false, label: 'Show email' },
  show_phone: { type: 'bool', default: false, label: 'Show phone' },
  slug: { type: 'string', max: 50, label: 'Portfolio URL' }
};

async function uniqueSlug(base, excludePortfolioId = null) {
  const clean = slugify(base) || 'portfolio';
  let candidate = clean;
  let counter = 1;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const params = [candidate];
    let sql = 'SELECT id FROM portfolios WHERE slug = ?';
    if (excludePortfolioId) { sql += ' AND id <> ?'; params.push(excludePortfolioId); }
    const existing = await one(sql, params);
    if (!existing) return candidate;
    counter += 1;
    candidate = `${clean}-${counter}`;
  }
}

async function ensureSections(portfolioId) {
  const existing = await query('SELECT section_type FROM portfolio_sections WHERE portfolio_id = ?', [portfolioId]);
  const present = new Set(existing.map((r) => r.section_type));
  let order = present.size;
  for (const type of SECTION_TYPES) {
    if (present.has(type)) continue;
    await query(
      'INSERT INTO portfolio_sections (portfolio_id, section_type, display_order, is_visible) VALUES (?, ?, ?, ?)',
      [portfolioId, type, order, type === 'publications' || type === 'contact' ? 0 : 1]
    );
    order += 1;
  }
}

// --- Owner endpoints -------------------------------------------------------
router.get('/', requireAuth, asyncHandler(async (req, res) => {
  const portfolio = await one('SELECT * FROM portfolios WHERE user_id = ?', [req.user.id]);
  if (!portfolio) return ok(res, { portfolio: null, sections: [] });
  await ensureSections(portfolio.id);
  const sections = await query(
    'SELECT * FROM portfolio_sections WHERE portfolio_id = ? ORDER BY display_order ASC, id ASC',
    [portfolio.id]
  );
  return ok(res, { portfolio, sections });
}));

router.post('/', requireAuth, asyncHandler(async (req, res) => {
  const existing = await one('SELECT id FROM portfolios WHERE user_id = ?', [req.user.id]);
  if (existing) throw new ApiError(409, 'You already have a portfolio. Update it instead.');

  const data = validate(req.body, portfolioSchema);
  if (!HEX_COLOR_RE.test(data.accent_color)) throw new ApiError(400, 'Accent colour must be a hex value.', { accent_color: 'Use #RRGGBB.' });

  let slugSource = data.slug && data.slug.length ? data.slug : slugify(data.portfolio_title) || snapshotFallback(req);
  if (data.slug && !SLUG_RE.test(slugify(data.slug))) throw new ApiError(400, 'Use letters, numbers and hyphens for the URL.', { slug: 'Invalid URL slug.' });
  if (RESERVED_SLUGS.has(slugSource)) throw new ApiError(400, 'That URL is reserved.', { slug: 'Choose another URL.' });
  const slug = await uniqueSlug(slugSource);

  const result = await query(
    `INSERT INTO portfolios
      (user_id, portfolio_title, slug, template_name, accent_color, hero_tagline, about_section, visibility, show_email, show_phone)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [req.user.id, data.portfolio_title, slug, data.template_name, data.accent_color,
      data.hero_tagline, data.about_section, data.visibility, data.show_email ? 1 : 0, data.show_phone ? 1 : 0]
  );
  await ensureSections(result.insertId);
  const portfolio = await one('SELECT * FROM portfolios WHERE id = ?', [result.insertId]);
  return created(res, portfolio);
}));

function snapshotFallback(req) {
  return slugify(req.user.full_name) || `portfolio-${req.user.id}`;
}

router.put('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await one('SELECT * FROM portfolios WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!existing) throw new ApiError(404, 'Portfolio not found.');

  const data = validate(req.body, portfolioSchema);
  if (!HEX_COLOR_RE.test(data.accent_color)) throw new ApiError(400, 'Accent colour must be a hex value.', { accent_color: 'Use #RRGGBB.' });

  let slug = existing.slug;
  if (data.slug && slugify(data.slug) !== existing.slug) {
    const requested = slugify(data.slug);
    if (!SLUG_RE.test(requested)) throw new ApiError(400, 'Use letters, numbers and hyphens for the URL.', { slug: 'Invalid URL slug.' });
    if (RESERVED_SLUGS.has(requested)) throw new ApiError(400, 'That URL is reserved.', { slug: 'Choose another URL.' });
    slug = await uniqueSlug(requested, id);
  }

  await query(
    `UPDATE portfolios SET portfolio_title = ?, template_name = ?, accent_color = ?, hero_tagline = ?,
       about_section = ?, visibility = ?, show_email = ?, show_phone = ?, slug = ? WHERE id = ? AND user_id = ?`,
    [data.portfolio_title, data.template_name, data.accent_color, data.hero_tagline,
      data.about_section, data.visibility, data.show_email ? 1 : 0, data.show_phone ? 1 : 0, slug, id, req.user.id]
  );
  return ok(res, await one('SELECT * FROM portfolios WHERE id = ?', [id]));
}));

router.put('/:id/sections', requireAuth, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await one('SELECT id FROM portfolios WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!existing) throw new ApiError(404, 'Portfolio not found.');
  const sections = Array.isArray(req.body.sections) ? req.body.sections : [];
  if (!sections.length) throw new ApiError(400, 'Provide at least one section.');
  if (sections.length > SECTION_TYPES.length) throw new ApiError(400, 'Too many sections.');

  await ensureSections(id);
  let order = 0;
  for (const item of sections) {
    if (!SECTION_TYPES.includes(item.type)) throw new ApiError(400, `Unknown section: ${item.type}`);
    await query(
      'UPDATE portfolio_sections SET display_order = ?, is_visible = ? WHERE portfolio_id = ? AND section_type = ?',
      [order, item.visible ? 1 : 0, id, item.type]
    );
    order += 1;
  }
  const rows = await query('SELECT * FROM portfolio_sections WHERE portfolio_id = ? ORDER BY display_order ASC', [id]);
  return ok(res, rows);
}));

router.post('/:id/publish', requireAuth, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const portfolio = await one('SELECT * FROM portfolios WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!portfolio) throw new ApiError(404, 'Portfolio not found.');
  const skillCount = await one('SELECT COUNT(*) AS n FROM skills WHERE user_id = ?', [req.user.id]);
  if (!skillCount.n) throw new ApiError(400, 'Add at least one skill before publishing.');

  await query("UPDATE portfolios SET is_published = 1, visibility = 'public' WHERE id = ? AND user_id = ?", [id, req.user.id]);
  return ok(res, {
    isPublished: true,
    url: `/portfolio/${portfolio.slug}`,
    absoluteUrl: `${req.protocol}://${req.get('host')}/portfolio/${portfolio.slug}`
  });
}));

router.post('/:id/unpublish', requireAuth, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const result = await query(
    'UPDATE portfolios SET is_published = 0 WHERE id = ? AND user_id = ?',
    [id, req.user.id]
  );
  if (!result.affectedRows) throw new ApiError(404, 'Portfolio not found.');
  return ok(res, { isPublished: false });
}));

router.get('/:id/preview', requireAuth, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const owned = await one('SELECT id FROM portfolios WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!owned) throw new ApiError(404, 'Portfolio not found.');
  const view = await buildPortfolioView(req.user.id);
  if (!view) throw new ApiError(404, 'Portfolio not found.');
  return ok(res, { ...view, preview: true });
}));

router.get('/:id/pdf', requireAuth, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const owned = await one('SELECT id FROM portfolios WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!owned) throw new ApiError(404, 'Portfolio not found.');
  const view = await buildPortfolioView(req.user.id);
  if (!view) throw new ApiError(404, 'Create your portfolio before exporting a PDF.');

  const filename = `${slugify(view.person.name) || 'portfolio'}-portfolio.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  const stream = generatePortfolioPdf({ ...view, person: { ...view.person, phone: view.person.phone || null } });
  stream.pipe(res);
}));

module.exports = { router, SECTION_TYPES };
