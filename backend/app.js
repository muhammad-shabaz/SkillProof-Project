'use strict';

const path = require('path');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const config = require('./config/env');
const { pool } = require('./config/db');
const { attachUser } = require('./middleware/auth');
const { csrfTokenHandler, requireCsrf } = require('./middleware/csrf');
const { apiLimiter, writeLimiter } = require('./middleware/security');
const { notFound, errorHandler } = require('./middleware/errors');
const { publicRouter, uploadRouter } = require('./routes/public');
const { router: portfolioRouter } = require('./routes/portfolio');
const { routers: libraryRouters, attachmentRoute } = require('./routes/resources');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:'],
      mediaSrc: ["'self'"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'same-origin' }
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());

const sessionStore = new MySQLStore({ createDatabaseTable: false, clearExpired: true, checkExpirationInterval: 900000 }, pool);
app.use(session({
  name: 'skillproof.sid',
  secret: config.session.secret,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    maxAge: config.session.maxAgeMs
  }
}));

app.use(attachUser);

const frontendDir = path.join(__dirname, '..', 'frontend');

// Vendor libraries are served from node_modules so the app works offline and
// does not depend on third-party CDNs at runtime.
app.use('/vendor/three', express.static(path.join(__dirname, '..', 'node_modules', 'three', 'build'), { immutable: true, maxAge: '7d' }));
app.use('/vendor/gsap', express.static(path.join(__dirname, '..', 'node_modules', 'gsap', 'dist'), { immutable: true, maxAge: '7d' }));
app.use('/vendor/chartjs', express.static(path.join(__dirname, '..', 'node_modules', 'chart.js', 'dist'), { immutable: true, maxAge: '7d' }));
app.use(express.static(frontendDir, { extensions: ['html'], maxAge: config.isProduction ? '1d' : 0 }));

// --- API -------------------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } });
});

app.get('/api/csrf', csrfTokenHandler);
app.get('/api/config', (req, res) => {
  res.json({ success: true, data: { demoData: config.demoData, appName: 'SkillProof' } });
});
app.use('/api', apiLimiter);
app.use('/api', requireCsrf);
app.use('/api', (req, res, next) => (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? writeLimiter(req, res, next) : next()));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/education', libraryRouters.education);
app.use('/api/skills', libraryRouters.skills);
app.use('/api/projects', libraryRouters.projects);
app.use('/api/certificates', libraryRouters.certificates);
app.use('/api/experience', libraryRouters.experience);
app.use('/api/achievements', libraryRouters.achievements);
app.use('/api/professional-links', libraryRouters.links);
app.use('/api/education', attachmentRoute({ table: 'education', column: 'document_path', field: 'document' }));
app.use('/api/certificates', attachmentRoute({ table: 'certificates', column: 'file_path', field: 'file' }));
app.use('/api/projects', attachmentRoute({ table: 'projects', column: 'image_path', field: 'image' }));
app.use('/api/evidence', require('./routes/evidence'));
app.use('/api/portfolio', portfolioRouter);
app.use('/api/analysis', require('./routes/analysis').router);
app.use('/api/learning-roadmap', require('./routes/roadmap'));
app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/scholarships', require('./routes/scholarships'));
app.use('/api/saved-opportunities', require('./routes/saved'));
app.use('/api/applications', require('./routes/applications'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/public', publicRouter);
app.use('/api/uploads', uploadRouter);

// --- Pages -----------------------------------------------------------------
const page = (file) => (req, res) => res.sendFile(path.join(frontendDir, file));
app.get('/portfolio/:slug', page('portfolio.html'));
app.get('/dashboard', page('dashboard.html'));
app.get('/admin', page('admin.html'));
app.get('/auth', page('auth.html'));
app.get('/onboarding', page('onboarding.html'));

app.use('/api', notFound);

// Unknown page URLs get the branded 404 page rather than a JSON error.
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  if (!req.accepts('html')) return next();
  return res.status(404).sendFile(path.join(frontendDir, '404.html'));
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
// Exposed so integration tests can close the session store's cleanup interval.
module.exports.sessionStore = sessionStore;
