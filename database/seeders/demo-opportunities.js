'use strict';

/**
 * DEMO DATA ONLY.
 * Every record here is written with is_demo = 1 and verification_status 'demo'.
 * Company/provider names are fictional, application URLs are intentionally empty,
 * and the UI renders these with an explicit DEMO badge. They are never mixed with
 * verified records and can be excluded with DEMO_DATA=false.
 */
const JOBS = [
  {
    title: 'Junior Frontend Developer',
    company: 'Demo Labs (sample employer)',
    location: 'Lahore, Pakistan',
    workType: 'hybrid',
    experienceLevel: 'entry',
    employmentType: 'full_time',
    minEducation: 'undergraduate',
    minExperienceMonths: 6,
    salaryMin: 70000,
    salaryMax: 110000,
    currency: 'PKR',
    roleKey: 'frontend-developer',
    description:
      'DEMO RECORD. Sample entry-level frontend role used to demonstrate matching. You would build responsive interfaces in React, integrate REST APIs and collaborate with designers. Not a live vacancy.',
    education: 'Bachelor\'s degree in Computer Science, Software Engineering or a related discipline (or final-year student).',
    experience: '6+ months of personal, internship or freelance frontend work with a portfolio.',
    skills: [
      ['HTML', 'required', 1, 'intermediate'],
      ['CSS', 'required', 1, 'intermediate'],
      ['JavaScript', 'required', 1, 'advanced'],
      ['React', 'required', 1, 'intermediate'],
      ['Git/GitHub', 'preferred', 0, 'intermediate'],
      ['Responsive Design', 'preferred', 0, 'intermediate']
    ]
  },
  {
    title: 'Backend Developer Internship',
    company: 'Demo Systems (sample employer)',
    location: 'Remote',
    workType: 'remote',
    experienceLevel: 'entry',
    employmentType: 'internship',
    minEducation: 'undergraduate',
    minExperienceMonths: 0,
    salaryMin: null,
    salaryMax: null,
    currency: null,
    roleKey: 'backend-developer',
    description:
      'DEMO RECORD. Sample internship for students learning server-side development with Node.js and SQL. Includes mentorship and a small stipend. Not a live vacancy.',
    education: 'Currently enrolled in an undergraduate computing programme.',
    experience: 'No professional experience required; coursework and personal projects expected.',
    skills: [
      ['Node.js', 'required', 1, 'beginner'],
      ['SQL', 'required', 1, 'beginner'],
      ['Git/GitHub', 'preferred', 0, 'beginner']
    ]
  },
  {
    title: 'Full-Stack Developer (Graduate Programme)',
    company: 'Demo Ventures (sample employer)',
    location: 'Islamabad, Pakistan',
    workType: 'onsite',
    experienceLevel: 'entry',
    employmentType: 'graduate',
    minEducation: 'undergraduate',
    minExperienceMonths: 3,
    salaryMin: 90000,
    salaryMax: 140000,
    currency: 'PKR',
    roleKey: 'full-stack-developer',
    description:
      'DEMO RECORD. Sample graduate programme covering React, Node.js and MySQL. Rotates across product teams. Not a live vacancy.',
    education: 'Bachelor\'s degree completed within the last two years.',
    experience: 'Internship or substantial project work in web development.',
    skills: [
      ['JavaScript', 'required', 1, 'advanced'],
      ['React', 'required', 1, 'intermediate'],
      ['Node.js', 'required', 1, 'intermediate'],
      ['MySQL', 'required', 1, 'intermediate'],
      ['REST APIs', 'preferred', 0, 'intermediate']
    ]
  },
  {
    title: 'Data Analyst',
    company: 'Demo Insights (sample employer)',
    location: 'Karachi, Pakistan',
    workType: 'hybrid',
    experienceLevel: 'junior',
    employmentType: 'full_time',
    minEducation: 'undergraduate',
    minExperienceMonths: 12,
    salaryMin: 100000,
    salaryMax: 160000,
    currency: 'PKR',
    roleKey: 'data-analyst',
    description:
      'DEMO RECORD. Sample analyst role focused on SQL reporting, dashboards and data quality. Not a live vacancy.',
    education: 'Degree in Statistics, Computer Science, Economics or related field.',
    experience: 'One year of applied analysis experience or a strong portfolio of data projects.',
    skills: [
      ['SQL', 'required', 1, 'intermediate'],
      ['Python', 'required', 1, 'intermediate'],
      ['Data Visualization', 'required', 1, 'intermediate'],
      ['Statistics', 'preferred', 0, 'intermediate'],
      ['Excel/Spreadsheets', 'preferred', 0, 'intermediate']
    ]
  },
  {
    title: 'Graphic Designer (Remote)',
    company: 'Demo Studio (sample employer)',
    location: 'Remote',
    workType: 'remote',
    experienceLevel: 'junior',
    employmentType: 'freelance',
    minEducation: 'none',
    minExperienceMonths: 12,
    salaryMin: 50,
    salaryMax: 80,
    currency: 'USD',
    roleKey: 'graphic-designer',
    description:
      'DEMO RECORD. Sample freelance design engagement producing brand and social assets. Hourly rate shown for demonstration. Not a live engagement.',
    education: 'Not required; portfolio quality is the primary signal.',
    experience: 'One year of design work with a shareable portfolio.',
    skills: [
      ['Design Fundamentals', 'required', 1, 'intermediate'],
      ['Typography', 'preferred', 0, 'intermediate'],
      ['Adobe Photoshop', 'required', 1, 'intermediate'],
      ['Figma', 'required', 1, 'intermediate'],
      ['Portfolio Presentation', 'preferred', 0, 'intermediate']
    ]
  },
  {
    title: 'Digital Marketing Associate',
    company: 'Demo Growth (sample employer)',
    location: 'Lahore, Pakistan',
    workType: 'onsite',
    experienceLevel: 'entry',
    employmentType: 'full_time',
    minEducation: 'undergraduate',
    minExperienceMonths: 6,
    salaryMin: 60000,
    salaryMax: 90000,
    currency: 'PKR',
    roleKey: 'digital-marketer',
    description:
      'DEMO RECORD. Sample marketing role covering SEO, content and campaign reporting. Not a live vacancy.',
    education: 'Degree in Marketing, Business or Communications preferred.',
    experience: 'Internship or freelance campaign experience.',
    skills: [
      ['SEO', 'required', 1, 'intermediate'],
      ['Google Analytics', 'required', 1, 'intermediate'],
      ['Content Marketing', 'preferred', 0, 'intermediate'],
      ['Social Media Marketing', 'preferred', 0, 'beginner']
    ]
  },
  {
    title: 'Mobile Developer (Flutter)',
    company: 'Demo Apps (sample employer)',
    location: 'Remote',
    workType: 'remote',
    experienceLevel: 'junior',
    employmentType: 'full_time',
    minEducation: 'undergraduate',
    minExperienceMonths: 12,
    salaryMin: 120000,
    salaryMax: 180000,
    currency: 'PKR',
    roleKey: 'mobile-developer',
    description:
      'DEMO RECORD. Sample Flutter role building consumer mobile features. Not a live vacancy.',
    education: 'Bachelor\'s degree in a computing discipline.',
    experience: 'One year of Flutter or React Native development, including a published or shared app.',
    skills: [
      ['Dart/Flutter', 'required', 1, 'intermediate'],
      ['REST APIs', 'required', 1, 'intermediate'],
      ['Mobile UI Design', 'preferred', 0, 'intermediate'],
      ['Git/GitHub', 'preferred', 0, 'intermediate']
    ]
  },
  {
    title: 'Junior DevOps Engineer',
    company: 'Demo Cloud (sample employer)',
    location: 'Hybrid — Islamabad',
    workType: 'hybrid',
    experienceLevel: 'entry',
    employmentType: 'full_time',
    minEducation: 'undergraduate',
    minExperienceMonths: 6,
    salaryMin: 110000,
    salaryMax: 150000,
    currency: 'PKR',
    roleKey: 'devops-engineer',
    description:
      'DEMO RECORD. Sample junior DevOps role supporting CI/CD pipelines and container platforms. Not a live vacancy.',
    education: 'Degree in Computer Science, IT or related field.',
    experience: 'Coursework or internship exposure to Linux and containers.',
    skills: [
      ['Linux', 'required', 1, 'intermediate'],
      ['Docker', 'required', 1, 'intermediate'],
      ['CI/CD', 'required', 1, 'beginner'],
      ['Cloud Fundamentals', 'preferred', 0, 'beginner'],
      ['Bash', 'preferred', 0, 'intermediate']
    ]
  }
];

const SCHOLARSHIPS = [
  {
    name: 'Demo Merit Scholarship for Undergraduate Computing',
    provider: 'SkillProof Demo Scholarship Board',
    type: 'merit',
    country: 'Pakistan',
    degreeLevel: 'undergraduate',
    fields: 'Computer Science, Software Engineering, Information Technology',
    nationalities: 'Pakistan',
    minGpa: 3.2,
    gpaScale: 4,
    minAge: 17,
    maxAge: 25,
    fundingType: 'partially_funded',
    amount: 150000,
    currency: 'PKR',
    coverage: 'Partial tuition support for one academic year',
    documents: 'Transcript, CNIC or B-Form, admission letter, two reference letters',
    description:
      'DEMO DATA. Sample merit-based undergraduate award used to demonstrate eligibility screening. This is not a real scholarship and has no official application portal.'
  },
  {
    name: 'Demo Women in Technology Grant',
    provider: 'SkillProof Demo Foundation',
    type: 'need',
    country: 'Pakistan',
    degreeLevel: 'undergraduate',
    fields: 'Computer Science, Data Science, Software Engineering',
    nationalities: 'Pakistan',
    minGpa: 3.0,
    gpaScale: 4,
    minAge: 18,
    maxAge: 30,
    financialNeed: 1,
    fundingType: 'partially_funded',
    amount: 100000,
    currency: 'PKR',
    coverage: 'Stipend and mentoring for one year',
    documents: 'Transcript, income statement, personal statement, enrolment proof',
    description:
      'DEMO DATA. Sample need-aware grant for women in technology. Financial need documentation is mandatory. Not a real funding programme.'
  },
  {
    name: 'Demo Global Masters Excellence Award',
    provider: 'SkillProof Demo International Office',
    type: 'merit',
    country: 'United Kingdom',
    degreeLevel: 'masters',
    fields: 'Any',
    nationalities: 'Any',
    minGpa: 3.5,
    gpaScale: 4,
    minAge: 20,
    maxAge: 35,
    fundingType: 'fully_funded',
    amount: 24000,
    currency: 'GBP',
    coverage: 'Full tuition plus monthly living stipend',
    documents: 'Transcripts, degree certificate, IELTS or equivalent, two references, research statement',
    description:
      'DEMO DATA. Sample fully funded master\'s award used to demonstrate eligibility screening against GPA and document requirements. Not a real award.'
  },
  {
    name: 'Demo Research Fellowship in Artificial Intelligence',
    provider: 'SkillProof Demo Research Council',
    type: 'research',
    country: 'Germany',
    degreeLevel: 'phd',
    fields: 'Artificial Intelligence, Machine Learning, Computer Vision',
    nationalities: 'Any',
    minGpa: 3.4,
    gpaScale: 4,
    minAge: 21,
    maxAge: 40,
    fundingType: 'fully_funded',
    amount: 18000,
    currency: 'EUR',
    coverage: 'Stipend, research budget and conference travel',
    documents: 'Research proposal, master\'s transcript, publications list, two academic references',
    description:
      'DEMO DATA. Sample PhD research fellowship for demonstration only. No official application channel exists for this record.'
  },
  {
    name: 'Demo Need-Based Undergraduate Fee Waiver',
    provider: 'SkillProof Demo University Aid Office',
    type: 'need',
    country: 'Pakistan',
    degreeLevel: 'undergraduate',
    fields: 'Any',
    nationalities: 'Pakistan',
    minGpa: 2.8,
    gpaScale: 4,
    financialNeed: 1,
    fundingType: 'tuition',
    amount: 80000,
    currency: 'PKR',
    coverage: '50% tuition fee waiver',
    documents: 'Income certificate, transcript, guardian CNIC',
    description:
      'DEMO DATA. Sample fee waiver conditioned on demonstrated financial need. Not a real waiver programme.'
  },
  {
    name: 'Demo High School STEM Scholarship',
    provider: 'SkillProof Demo STEM Trust',
    type: 'merit',
    country: 'Pakistan',
    degreeLevel: 'undergraduate',
    fields: 'Engineering, Computer Science, Mathematics, Physics',
    nationalities: 'Pakistan',
    minGpa: 3.6,
    gpaScale: 4,
    minAge: 16,
    maxAge: 20,
    fundingType: 'fully_funded',
    amount: 200000,
    currency: 'PKR',
    coverage: 'Full tuition and books for four years',
    documents: 'Intermediate or A-Level transcript, CNIC or B-Form, entry test result',
    description:
      'DEMO DATA. Sample scholarship requiring very strong academic results. Used to demonstrate a GPA mismatch. Not a real scholarship.'
  }
];

module.exports = { JOBS, SCHOLARSHIPS };
