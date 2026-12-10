'use strict';

const { ApiError } = require('./http');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/**
 * Validate and normalise input against a declarative schema.
 *
 * Supported field types:
 *   string | text | email | password | url | date | enum | int | number | bool
 *
 * Every field supports: required, label, min, max, enum, default, pattern.
 * Returns a clean object containing only declared fields.
 */
function validate(input, schema) {
  const data = input && typeof input === 'object' ? input : {};
  const errors = {};
  const clean = {};

  for (const [field, rule] of Object.entries(schema)) {
    const label = rule.label || field;
    let value = data[field];

    if (typeof value === 'string') value = value.trim();
    if (value === '' ) value = undefined;

    if (value === undefined || value === null) {
      if (rule.default !== undefined) {
        clean[field] = rule.default;
      } else if (rule.required) {
        errors[field] = `${label} is required.`;
      } else {
        clean[field] = null;
      }
      continue;
    }

    switch (rule.type) {
      case 'int': {
        const parsed = Number(value);
        if (!Number.isInteger(parsed)) {
          errors[field] = `${label} must be a whole number.`;
          break;
        }
        if (rule.min !== undefined && parsed < rule.min) {
          errors[field] = `${label} must be at least ${rule.min}.`;
          break;
        }
        if (rule.max !== undefined && parsed > rule.max) {
          errors[field] = `${label} must be at most ${rule.max}.`;
          break;
        }
        clean[field] = parsed;
        break;
      }
      case 'number': {
        const parsed = Number(value);
        if (!Number.isFinite(parsed)) {
          errors[field] = `${label} must be a number.`;
          break;
        }
        if (rule.min !== undefined && parsed < rule.min) {
          errors[field] = `${label} must be at least ${rule.min}.`;
          break;
        }
        if (rule.max !== undefined && parsed > rule.max) {
          errors[field] = `${label} must be at most ${rule.max}.`;
          break;
        }
        clean[field] = parsed;
        break;
      }
      case 'bool':
        clean[field] = value === true || value === 1 || value === '1' || value === 'true';
        break;
      case 'enum': {
        const allowed = rule.enum || [];
        if (!allowed.includes(String(value))) {
          errors[field] = `${label} must be one of: ${allowed.join(', ')}.`;
          break;
        }
        clean[field] = String(value);
        break;
      }
      case 'email': {
        const email = String(value).toLowerCase();
        if (email.length > 190 || !EMAIL_RE.test(email)) {
          errors[field] = 'Enter a valid email address.';
          break;
        }
        clean[field] = email;
        break;
      }
      case 'password': {
        const password = String(value);
        if (password.length < 8 || password.length > 128) {
          errors[field] = 'Password must be between 8 and 128 characters.';
          break;
        }
        if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
          errors[field] = 'Password must include at least one letter and one number.';
          break;
        }
        clean[field] = password;
        break;
      }
      case 'url': {
        const url = String(value);
        if (url.length > 500) {
          errors[field] = `${label} is too long.`;
          break;
        }
        try {
          const parsed = new URL(url);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('protocol');
          clean[field] = parsed.toString();
        } catch (_) {
          errors[field] = `${label} must be a valid http(s) URL.`;
        }
        break;
      }
      case 'date': {
        const str = String(value).slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(str) || Number.isNaN(Date.parse(str))) {
          errors[field] = `${label} must be a valid date (YYYY-MM-DD).`;
          break;
        }
        clean[field] = str;
        break;
      }
      case 'text': {
        const str = String(value);
        const max = rule.max || 5000;
        if (str.length > max) {
          errors[field] = `${label} must be ${max} characters or fewer.`;
          break;
        }
        clean[field] = str;
        break;
      }
      case 'string':
      default: {
        const str = String(value);
        if (rule.min && str.length < rule.min) {
          errors[field] = `${label} must be at least ${rule.min} characters.`;
          break;
        }
        if (rule.max && str.length > rule.max) {
          errors[field] = `${label} must be ${rule.max} characters or fewer.`;
          break;
        }
        if (rule.pattern && !rule.pattern.test(str)) {
          errors[field] = `${label} is invalid.`;
          break;
        }
        clean[field] = str;
      }
    }
  }

  if (Object.keys(errors).length) {
    throw new ApiError(400, 'Please correct the highlighted fields.', errors);
  }
  return clean;
}

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new ApiError(400, 'Invalid record id.');
  return id;
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

/** Restrict free text stored from uploads metadata to safe characters. */
function safeFileName(name) {
  return String(name || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .slice(0, 120);
}

module.exports = { validate, parseId, slugify, safeFileName, SLUG_RE, HEX_COLOR_RE, EMAIL_RE };
