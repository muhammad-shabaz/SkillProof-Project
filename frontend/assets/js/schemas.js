/* Shared form schemas for library records used by the dashboard. */

const DEGREE = [
  { value: 'high_school', label: 'High school' },
  { value: 'diploma', label: 'Diploma' },
  { value: 'undergraduate', label: "Bachelor's (undergraduate)" },
  { value: 'masters', label: "Master's" },
  { value: 'phd', label: 'PhD' },
  { value: 'other', label: 'Other' }
];
const STATUS = [
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
  { value: 'incomplete', label: 'Incomplete' }
];
const LEVEL = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'expert', label: 'Expert' }
];
const EMPLOYMENT = [
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'internship', label: 'Internship' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'volunteer', label: 'Volunteer' },
  { value: 'contract', label: 'Contract' }
];
const ACHIEVEMENT = [
  { value: 'academic', label: 'Academic' },
  { value: 'award', label: 'Award' },
  { value: 'competition', label: 'Competition' },
  { value: 'publication', label: 'Publication' },
  { value: 'volunteer', label: 'Volunteer' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'other', label: 'Other' }
];
const PLATFORM = [
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'github', label: 'GitHub' },
  { value: 'upwork', label: 'Upwork' },
  { value: 'behance', label: 'Behance' },
  { value: 'dribbble', label: 'Dribbble' },
  { value: 'website', label: 'Personal website' },
  { value: 'kaggle', label: 'Kaggle' },
  { value: 'stackoverflow', label: 'Stack Overflow' },
  { value: 'other', label: 'Other' }
];

export const LIBRARY = {
  education: {
    endpoint: '/api/education',
    title: 'Education',
    singular: 'education record',
    icon: 'book',
    addLabel: 'Add education',
    attachment: { path: 'document', label: 'Transcript / document' },
    fields: [
      { name: 'institution', label: 'Institution', required: true, placeholder: 'University of Mianwali' },
      { name: 'degree', label: 'Degree', required: true, placeholder: 'BS Computer Science' },
      { name: 'field_of_study', label: 'Field of study', placeholder: 'Computer Science' },
      { name: 'degree_level', label: 'Degree level', type: 'select', options: DEGREE },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'end_date', label: 'End date', type: 'date' },
      { name: 'education_status', label: 'Status', type: 'select', options: STATUS },
      { name: 'gpa', label: 'GPA / CGPA', type: 'number', step: '0.01', min: 0 },
      { name: 'grading_scale', label: 'Grading scale', type: 'number', step: '0.01', min: 1, placeholder: '4.00' },
      { name: 'academic_description', label: 'Description', type: 'textarea', span: 2 },
      { name: 'academic_achievements', label: 'Academic achievements', type: 'textarea', span: 2 }
    ]
  },
  skills: {
    endpoint: '/api/skills',
    title: 'Skills',
    singular: 'skill',
    icon: 'zap',
    addLabel: 'Add skill',
    fields: [
      { name: 'skill_name', label: 'Skill name', required: true, placeholder: 'React' },
      { name: 'skill_category', label: 'Category', placeholder: 'Frontend' },
      { name: 'proficiency_level', label: 'Proficiency', type: 'select', options: LEVEL },
      { name: 'experience_months', label: 'Experience (months)', type: 'number', min: 0 },
      { name: 'last_used', label: 'Last used', type: 'date' },
      { name: 'description', label: 'How you have used it', type: 'textarea', span: 2 }
    ]
  },
  projects: {
    endpoint: '/api/projects',
    title: 'Projects',
    singular: 'project',
    icon: 'folder',
    addLabel: 'Add project',
    attachment: { path: 'image', label: 'Screenshot' },
    fields: [
      { name: 'project_name', label: 'Project name', required: true },
      { name: 'project_category', label: 'Category' },
      { name: 'project_role', label: 'Your role' },
      { name: 'technologies', label: 'Technologies', placeholder: 'HTML, CSS, JavaScript' },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'end_date', label: 'Completion date', type: 'date' },
      { name: 'project_url', label: 'Project URL', type: 'url' },
      { name: 'github_url', label: 'GitHub URL', type: 'url' },
      { name: 'live_demo_url', label: 'Live demo URL', type: 'url' },
      { name: 'description', label: 'Description', type: 'textarea', span: 2 }
    ]
  },
  certificates: {
    endpoint: '/api/certificates',
    title: 'Certificates',
    singular: 'certificate',
    icon: 'award',
    addLabel: 'Add certificate',
    attachment: { path: 'file', label: 'Certificate file' },
    fields: [
      { name: 'certificate_name', label: 'Certificate name', required: true },
      { name: 'issuing_organization', label: 'Issuing organization', required: true },
      { name: 'issue_date', label: 'Issue date', type: 'date' },
      { name: 'expiration_date', label: 'Expiration date', type: 'date' },
      { name: 'credential_id', label: 'Credential ID' },
      { name: 'credential_url', label: 'Credential URL', type: 'url' }
    ]
  },
  experience: {
    endpoint: '/api/experience',
    title: 'Experience',
    singular: 'role',
    icon: 'briefcase',
    addLabel: 'Add experience',
    fields: [
      { name: 'organization', label: 'Organization', required: true },
      { name: 'job_title', label: 'Job title', required: true },
      { name: 'employment_type', label: 'Employment type', type: 'select', options: EMPLOYMENT },
      { name: 'location', label: 'Location' },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'end_date', label: 'End date', type: 'date' },
      { name: 'responsibilities', label: 'Responsibilities', type: 'textarea', span: 2 },
      { name: 'achievements', label: 'Achievements', type: 'textarea', span: 2 },
      { name: 'skills_used', label: 'Skills used', span: 2 }
    ]
  },
  achievements: {
    endpoint: '/api/achievements',
    title: 'Achievements',
    singular: 'achievement',
    icon: 'sparkles',
    addLabel: 'Add achievement',
    fields: [
      { name: 'achievement_title', label: 'Title', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ACHIEVEMENT },
      { name: 'achievement_date', label: 'Date', type: 'date' },
      { name: 'evidence_url', label: 'Evidence URL', type: 'url' },
      { name: 'description', label: 'Description', type: 'textarea', span: 2 }
    ]
  },
  links: {
    endpoint: '/api/professional-links',
    title: 'Professional links',
    singular: 'link',
    icon: 'link',
    addLabel: 'Add link',
    fields: [
      { name: 'platform', label: 'Platform', type: 'select', options: PLATFORM },
      { name: 'profile_url', label: 'Profile URL', type: 'url', required: true }
    ]
  },
  evidence: {
    endpoint: '/api/evidence',
    title: 'Evidence Library',
    singular: 'evidence item',
    icon: 'paperclip',
    addLabel: 'Add evidence',
    attachment: { path: 'file', label: 'Supporting file' },
    fields: [
      { name: 'evidence_type', label: 'Type', type: 'select', required: true, options: [
        { value: 'project', label: 'Project' },
        { value: 'certificate', label: 'Certificate' },
        { value: 'experience', label: 'Experience' },
        { value: 'achievement', label: 'Achievement' },
        { value: 'external_link', label: 'External link' },
        { value: 'document', label: 'Document' },
        { value: 'work_sample', label: 'Work sample' }
      ] },
      { name: 'title', label: 'Title', required: true },
      { name: 'external_url', label: 'External URL', type: 'url' },
      { name: 'description', label: 'Description', type: 'textarea', span: 2 }
    ]
  }
};

export const PROFILE_FIELDS = [
  { name: 'full_name', label: 'Full name', required: true, span: 2 },
  { name: 'professional_headline', label: 'Professional headline', span: 2 },
  { name: 'country', label: 'Country' },
  { name: 'city', label: 'City' },
  { name: 'phone', label: 'Phone (private by default)' },
  { name: 'preferred_job_role', label: 'Preferred job role' },
  { name: 'preferred_industry', label: 'Preferred industry' },
  { name: 'preferred_location', label: 'Preferred location' },
  { name: 'work_preference', label: 'Work preference', type: 'select', options: [
    { value: 'any', label: 'Any' }, { value: 'remote', label: 'Remote' },
    { value: 'hybrid', label: 'Hybrid' }, { value: 'onsite', label: 'On-site' }
  ] },
  { name: 'experience_level', label: 'Experience level', type: 'select', options: [
    { value: 'student', label: 'Student' }, { value: 'entry', label: 'Entry level' },
    { value: 'junior', label: 'Junior' }, { value: 'mid', label: 'Mid level' }, { value: 'senior', label: 'Senior' }
  ] },
  { name: 'financial_need', label: 'Financial need (for scholarships)', type: 'select', options: [
    { value: 'not_provided', label: 'Prefer not to say' },
    { value: 'none', label: 'No demonstrated need' },
    { value: 'moderate', label: 'Moderate need' },
    { value: 'high', label: 'High need' }
  ] },
  { name: 'date_of_birth', label: 'Date of birth', type: 'date' },
  { name: 'about_me', label: 'About me', type: 'textarea', span: 2 },
  { name: 'career_summary', label: 'Career summary', type: 'textarea', span: 2 }
];
