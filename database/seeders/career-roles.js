'use strict';

/**
 * Reference data: generic, publicly documented role expectations.
 * These are criteria used to analyse readiness — they are NOT job vacancies.
 * Resource links point to well-known public learning resources.
 */
const ROLES = [
  {
    key: 'frontend-developer',
    name: 'Frontend Developer',
    category: 'Software Engineering',
    minEducation: 'undergraduate',
    description: 'Builds accessible, responsive interfaces with modern JavaScript and component frameworks.',
    skills: [
      ['HTML', 'core', 3, 'intermediate', 'https://developer.mozilla.org/en-US/docs/Web/HTML'],
      ['CSS', 'core', 3, 'intermediate', 'https://developer.mozilla.org/en-US/docs/Web/CSS'],
      ['JavaScript', 'core', 3, 'advanced', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript'],
      ['React', 'core', 3, 'intermediate', 'https://react.dev/learn'],
      ['Responsive Design', 'core', 2, 'intermediate', 'https://web.dev/learn/design'],
      ['Git/GitHub', 'core', 2, 'intermediate', 'https://docs.github.com/get-started'],
      ['REST APIs', 'core', 2, 'intermediate', 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API'],
      ['Web Accessibility', 'optional', 1, 'beginner', 'https://web.dev/learn/accessibility'],
      ['Testing', 'optional', 1, 'beginner', 'https://vitest.dev/guide/']
    ]
  },
  {
    key: 'backend-developer',
    name: 'Backend Developer',
    category: 'Software Engineering',
    minEducation: 'undergraduate',
    description: 'Designs APIs, data models and server-side logic with attention to security and reliability.',
    skills: [
      ['Node.js', 'core', 3, 'intermediate', 'https://nodejs.org/en/learn'],
      ['Express.js', 'core', 3, 'intermediate', 'https://expressjs.com/en/guide/routing.html'],
      ['SQL', 'core', 3, 'intermediate', 'https://sqlbolt.com/'],
      ['REST APIs', 'core', 3, 'intermediate', 'https://restfulapi.net/'],
      ['Authentication & Security', 'core', 3, 'intermediate', 'https://owasp.org/www-project-top-ten/'],
      ['Git/GitHub', 'core', 2, 'intermediate', 'https://docs.github.com/get-started'],
      ['MySQL', 'core', 2, 'intermediate', 'https://dev.mysql.com/doc/refman/8.0/en/tutorial.html'],
      ['Docker', 'optional', 1, 'beginner', 'https://docs.docker.com/get-started/'],
      ['Testing', 'optional', 1, 'beginner', 'https://nodejs.org/en/learn/test-runner/introduction']
    ]
  },
  {
    key: 'full-stack-developer',
    name: 'Full-Stack Developer',
    category: 'Software Engineering',
    minEducation: 'undergraduate',
    description: 'Delivers complete features across interface, API, database and deployment.',
    skills: [
      ['HTML', 'core', 2, 'intermediate', 'https://developer.mozilla.org/en-US/docs/Web/HTML'],
      ['CSS', 'core', 2, 'intermediate', 'https://developer.mozilla.org/en-US/docs/Web/CSS'],
      ['JavaScript', 'core', 3, 'advanced', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript'],
      ['React', 'core', 2, 'intermediate', 'https://react.dev/learn'],
      ['Node.js', 'core', 3, 'intermediate', 'https://nodejs.org/en/learn'],
      ['Express.js', 'core', 2, 'intermediate', 'https://expressjs.com/'],
      ['MySQL', 'core', 3, 'intermediate', 'https://dev.mysql.com/doc/refman/8.0/en/tutorial.html'],
      ['Git/GitHub', 'core', 2, 'intermediate', 'https://docs.github.com/get-started'],
      ['REST APIs', 'core', 3, 'intermediate', 'https://restfulapi.net/'],
      ['Deployment', 'optional', 1, 'beginner', 'https://render.com/docs/deploys']
    ]
  },
  {
    key: 'data-analyst',
    name: 'Data Analyst',
    category: 'Data & Analytics',
    minEducation: 'undergraduate',
    description: 'Turns raw data into clear analysis and decision-ready visualisations.',
    skills: [
      ['SQL', 'core', 3, 'intermediate', 'https://sqlbolt.com/'],
      ['Python', 'core', 3, 'intermediate', 'https://docs.python.org/3/tutorial/'],
      ['Data Visualization', 'core', 3, 'intermediate', 'https://www.tableau.com/learn/training'],
      ['Statistics', 'core', 3, 'intermediate', 'https://www.khanacademy.org/math/statistics-probability'],
      ['Excel/Spreadsheets', 'core', 2, 'intermediate', 'https://support.microsoft.com/excel'],
      ['Data Cleaning', 'core', 2, 'intermediate', 'https://pandas.pydata.org/docs/user_guide/10min.html'],
      ['Power BI/Tableau', 'optional', 1, 'beginner', 'https://learn.microsoft.com/power-bi/']
    ]
  },
  {
    key: 'graphic-designer',
    name: 'Graphic Designer',
    category: 'Design',
    minEducation: 'undergraduate',
    description: 'Creates visual systems and communication design grounded in strong fundamentals.',
    skills: [
      ['Design Fundamentals', 'core', 3, 'intermediate', 'https://www.canva.com/learn/design-basics/'],
      ['Typography', 'core', 3, 'intermediate', 'https://practicaltypography.com/'],
      ['Color Theory', 'core', 2, 'intermediate', 'https://www.interaction-design.org/literature/topics/color-theory'],
      ['Adobe Photoshop', 'core', 3, 'intermediate', 'https://helpx.adobe.com/photoshop/tutorials.html'],
      ['Adobe Illustrator', 'core', 2, 'intermediate', 'https://helpx.adobe.com/illustrator/tutorials.html'],
      ['Figma', 'core', 2, 'intermediate', 'https://help.figma.com/hc/en-us/categories/360002051613'],
      ['Portfolio Presentation', 'core', 2, 'intermediate', 'https://www.behance.net/'],
      ['Client Communication', 'optional', 1, 'beginner', null]
    ]
  },
  {
    key: 'digital-marketer',
    name: 'Digital Marketer',
    category: 'Marketing',
    minEducation: 'undergraduate',
    description: 'Plans and measures digital campaigns across search, social and email.',
    skills: [
      ['SEO', 'core', 3, 'intermediate', 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide'],
      ['Content Marketing', 'core', 2, 'intermediate', 'https://blog.hubspot.com/marketing/content-marketing'],
      ['Google Analytics', 'core', 3, 'intermediate', 'https://support.google.com/analytics/answer/9304153'],
      ['Social Media Marketing', 'core', 2, 'intermediate', 'https://business.instagram.com/'],
      ['Email Marketing', 'core', 2, 'intermediate', 'https://mailchimp.com/resources/email-marketing-guide/'],
      ['Copywriting', 'core', 2, 'intermediate', null],
      ['Paid Ads', 'optional', 1, 'beginner', 'https://support.google.com/google-ads/answer/6146252']
    ]
  },
  {
    key: 'mobile-developer',
    name: 'Mobile App Developer',
    category: 'Software Engineering',
    minEducation: 'undergraduate',
    description: 'Ships reliable mobile applications with native-quality interaction patterns.',
    skills: [
      ['Dart/Flutter', 'core', 3, 'intermediate', 'https://docs.flutter.dev/get-started/learn-flutter'],
      ['React Native', 'core', 3, 'intermediate', 'https://reactnative.dev/docs/getting-started'],
      ['REST APIs', 'core', 3, 'intermediate', 'https://restfulapi.net/'],
      ['Mobile UI Design', 'core', 2, 'intermediate', 'https://m3.material.io/'],
      ['Git/GitHub', 'core', 2, 'intermediate', 'https://docs.github.com/get-started'],
      ['App Store Deployment', 'optional', 1, 'beginner', 'https://developer.android.com/studio/publish'],
      ['Testing', 'optional', 1, 'beginner', 'https://docs.flutter.dev/testing']
    ]
  },
  {
    key: 'devops-engineer',
    name: 'DevOps Engineer',
    category: 'Infrastructure',
    minEducation: 'undergraduate',
    description: 'Automates delivery pipelines and operates reliable cloud infrastructure.',
    skills: [
      ['Linux', 'core', 3, 'intermediate', 'https://linuxjourney.com/'],
      ['Docker', 'core', 3, 'intermediate', 'https://docs.docker.com/get-started/'],
      ['CI/CD', 'core', 3, 'intermediate', 'https://docs.github.com/en/actions/quickstart'],
      ['Cloud Fundamentals', 'core', 3, 'intermediate', 'https://aws.amazon.com/getting-started/'],
      ['Networking', 'core', 2, 'intermediate', 'https://www.cloudflare.com/learning/network-layer/what-is-the-network-layer/'],
      ['Bash', 'core', 2, 'intermediate', 'https://www.gnu.org/software/bash/manual/'],
      ['Kubernetes', 'optional', 1, 'beginner', 'https://kubernetes.io/docs/tutorials/'],
      ['Monitoring', 'optional', 1, 'beginner', 'https://prometheus.io/docs/introduction/overview/']
    ]
  },
  {
    key: 'researcher',
    name: 'Academic Researcher',
    category: 'Academia',
    minEducation: 'masters',
    description: 'Conducts rigorous research and communicates findings through academic writing.',
    skills: [
      ['Research Methodology', 'core', 3, 'intermediate', null],
      ['Academic Writing', 'core', 3, 'intermediate', 'https://owl.purdue.edu/owl/research_and_citation/conducting_research/'],
      ['Statistics', 'core', 3, 'intermediate', 'https://www.khanacademy.org/math/statistics-probability'],
      ['Literature Review', 'core', 3, 'intermediate', null],
      ['Data Analysis', 'core', 2, 'intermediate', 'https://pandas.pydata.org/docs/'],
      ['Citation Management', 'optional', 1, 'beginner', 'https://www.zotero.org/support/quick_start_guide']
    ]
  }
];

module.exports = { ROLES };
