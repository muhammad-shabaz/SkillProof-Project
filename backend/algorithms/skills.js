'use strict';

/**
 * Shared skill / evidence primitives.
 *
 * Skill names are normalised into canonical groups so that "JS", "Javascript"
 * and "ECMAScript" are treated as the same requirement. Every judgement made by
 * the analysis engines is derived from these transparent helpers.
 */

const ALIAS_GROUPS = [
  ['html', 'html5'],
  ['css', 'css3'],
  ['javascript', 'js', 'ecmascript', 'es6'],
  ['typescript', 'ts'],
  ['react', 'react js', 'reactjs'],
  ['node js', 'nodejs', 'node'],
  ['express js', 'expressjs', 'express'],
  ['git/github', 'git', 'github', 'version control'],
  ['sql', 'mysql', 'postgresql', 'sqlite', 'relational databases'],
  ['rest apis', 'rest api', 'restful api', 'api integration', 'apis', 'api'],
  ['responsive design', 'responsive web design', 'responsive web development', 'mobile first design'],
  ['web accessibility', 'accessibility', 'a11y'],
  ['excel/spreadsheets', 'excel', 'spreadsheets', 'microsoft excel', 'google sheets'],
  ['data visualization', 'data visualisation', 'data viz', 'charts'],
  ['power bi/tableau', 'power bi', 'tableau'],
  ['adobe photoshop', 'photoshop'],
  ['adobe illustrator', 'illustrator'],
  ['design fundamentals', 'design basics', 'graphic design fundamentals'],
  ['dart/flutter', 'flutter', 'dart'],
  ['app store deployment', 'play store deployment', 'app deployment', 'app publishing'],
  ['cloud fundamentals', 'aws', 'azure', 'google cloud', 'gcp', 'cloud computing'],
  ['ci/cd', 'cicd', 'github actions', 'continuous integration'],
  ['authentication security', 'authentication', 'application security', 'security'],
  ['mobile ui design', 'mobile ui', 'ui design'],
  ['portfolio presentation', 'portfolio design'],
  ['research methodology', 'research methods'],
  ['academic writing'],
  ['literature review'],
  ['citation management', 'zotero', 'mendeley', 'endnote'],
  ['testing', 'unit testing', 'software testing', 'test automation'],
  ['deployment', 'web deployment', 'hosting'],
  ['data cleaning', 'data wrangling'],
  ['statistics', 'statistical analysis'],
  ['linux', 'linux administration'],
  ['bash', 'shell scripting'],
  ['networking', 'computer networking'],
  ['monitoring', 'observability'],
  ['kubernetes', 'k8s'],
  ['docker', 'containers'],
  ['figma'],
  ['python'],
  ['java'],
  ['php'],
  ['seo', 'search engine optimization'],
  ['content marketing'],
  ['google analytics'],
  ['social media marketing'],
  ['email marketing'],
  ['copywriting'],
  ['paid ads', 'google ads', 'meta ads'],
  ['client communication']
];

const ALIAS_TO_KEY = new Map();
for (const group of ALIAS_GROUPS) {
  const key = normalize(group[0]);
  for (const alias of group) ALIAS_TO_KEY.set(normalize(alias), key);
}

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[._]+/g, ' ')
    .replace(/[^a-z0-9/+\s-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Canonical key for a skill name. */
function skillKey(name) {
  const n = normalize(name);
  return ALIAS_TO_KEY.get(n) || n;
}

function skillMatches(a, b) {
  const ka = skillKey(a);
  const kb = skillKey(b);
  return Boolean(ka) && ka === kb;
}

/** All aliases that should be searched for in free text for a given skill. */
function aliasesFor(name) {
  const key = skillKey(name);
  const result = new Set([normalize(name)]);
  for (const group of ALIAS_GROUPS) {
    if (normalize(group[0]) === key) {
      group.forEach((alias) => result.add(normalize(alias)));
    }
  }
  return [...result].filter((alias) => alias.length >= 2);
}

/**
 * True when free text mentions the skill. Short aliases (js, ts, api) are
 * matched on word boundaries to avoid false positives.
 */
function textMentionsSkill(text, skillName) {
  if (!text) return false;
  const haystack = ` ${normalize(text)} `;
  return aliasesFor(skillName).some((alias) => {
    if (alias.length <= 3) {
      return new RegExp(`(^|[^a-z0-9])${alias.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}([^a-z0-9]|$)`).test(haystack);
    }
    return haystack.includes(alias);
  });
}

const LEVEL_RANK = { beginner: 1, intermediate: 2, advanced: 3, expert: 4 };
const LEVEL_POINTS = { beginner: 25, intermediate: 55, advanced: 80, expert: 100 };

function levelRank(level) {
  return LEVEL_RANK[level] || 0;
}

function levelPoints(level) {
  return LEVEL_POINTS[level] || 0;
}

const EVIDENCE_WEIGHTS = {
  experience: 3,
  project: 2,
  work_sample: 2,
  certificate: 1.5,
  document: 1.5,
  achievement: 1,
  external_link: 1
};

const EVIDENCE_LABELS = ['No evidence', 'Limited evidence', 'Good evidence', 'Strong evidence'];

/**
 * Score the supporting evidence for one skill.
 * Returns { score, level (0-3), label, explanation, items }.
 */
function evidenceStrength(items = []) {
  if (!items.length) {
    return {
      score: 0,
      level: 0,
      label: EVIDENCE_LABELS[0],
      explanation: 'No project, certificate, experience or link currently supports this skill.',
      items: []
    };
  }

  const uniqueTypes = new Set();
  let raw = 0;
  for (const item of items) {
    raw += EVIDENCE_WEIGHTS[item.evidence_type] || 1;
    uniqueTypes.add(item.evidence_type);
  }

  // A single supporting item cannot be "strong": diversity is required.
  let level = 0;
  if (raw >= 4 && uniqueTypes.size >= 2) level = 3;
  else if (raw >= 2) level = 2;
  else level = 1;

  const labels = {
    1: 'Limited evidence',
    2: 'Good evidence',
    3: 'Strong evidence'
  };
  const types = [...uniqueTypes].map((t) => t.replace('_', ' ')).join(', ');
  return {
    score: Math.min(100, Math.round((raw / 6) * 100)),
    level,
    label: labels[level],
    explanation: `${items.length} supporting item${items.length === 1 ? '' : 's'} (${types}).`,
    items
  };
}

module.exports = {
  normalize,
  skillKey,
  skillMatches,
  aliasesFor,
  textMentionsSkill,
  levelRank,
  levelPoints,
  evidenceStrength,
  EVIDENCE_WEIGHTS,
  LEVEL_RANK,
  LEVEL_POINTS
};
