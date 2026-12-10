'use strict';

/** Small helper to keep list responses shaped consistently. */
function collection({ items, keyMap = {}, meta = {} }) {
  return { items, ...keyMap, ...meta };
}

/** Pagination helper for query-string driven endpoints. */
function pagination(req, defaults = { page: 1, perPage: 12, maxPerPage: 50 }) {
  const page = Math.max(1, Number(req.query.page) || defaults.page);
  const perPage = Math.min(defaults.maxPerPage, Math.max(1, Number(req.query.per_page) || defaults.perPage));
  return { page, perPage, offset: (page - 1) * perPage };
}

module.exports = { collection, pagination };
