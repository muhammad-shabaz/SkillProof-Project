-- ===========================================================================
-- SkillProof — MySQL schema
-- Engine: InnoDB · Charset: utf8mb4 · Collation: utf8mb4_unicode_ci
--
-- The schema is intentionally portable between MySQL 8.x and MariaDB 10.11+.
-- JSON payloads are stored as LONGTEXT (LONGTEXT is valid JSON in MariaDB too)
-- and are always written by the server, never by raw client input.
-- ===========================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------------
-- 1. Accounts
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS admin_audit_log;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS applications;
DROP TABLE IF EXISTS saved_opportunities;
DROP TABLE IF EXISTS scholarship_matches;
DROP TABLE IF EXISTS job_matches;
DROP TABLE IF EXISTS scholarship_skills;
DROP TABLE IF EXISTS scholarships;
DROP TABLE IF EXISTS job_required_skills;
DROP TABLE IF EXISTS jobs;
DROP TABLE IF EXISTS learning_tasks;
DROP TABLE IF EXISTS skill_gap_reports;
DROP TABLE IF EXISTS portfolio_analyses;
DROP TABLE IF EXISTS portfolio_sections;
DROP TABLE IF EXISTS portfolios;
DROP TABLE IF EXISTS career_role_skills;
DROP TABLE IF EXISTS career_roles;
DROP TABLE IF EXISTS skill_evidence;
DROP TABLE IF EXISTS evidence;
DROP TABLE IF EXISTS professional_links;
DROP TABLE IF EXISTS achievements;
DROP TABLE IF EXISTS work_experience;
DROP TABLE IF EXISTS certificates;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS skills;
DROP TABLE IF EXISTS education;
DROP TABLE IF EXISTS career_goals;
DROP TABLE IF EXISTS user_profiles;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name       VARCHAR(120) NOT NULL,
  email           VARCHAR(190) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  role            ENUM('user','admin') NOT NULL DEFAULT 'user',
  user_type       ENUM('student','job_seeker') NOT NULL DEFAULT 'student',
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  date_of_birth   DATE NULL,
  reset_token_hash CHAR(64) NULL,
  reset_token_expires DATETIME NULL,
  last_login      DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role),
  KEY idx_users_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Session store managed by express-mysql-session (schema matches its defaults)
CREATE TABLE sessions (
  session_id VARCHAR(128) NOT NULL,
  expires INT UNSIGNED NOT NULL,
  data MEDIUMTEXT,
  PRIMARY KEY (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_profiles (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             INT UNSIGNED NOT NULL,
  professional_headline VARCHAR(180) NULL,
  profile_photo       VARCHAR(255) NULL,
  about_me            TEXT NULL,
  career_summary      TEXT NULL,
  country             VARCHAR(80) NULL,
  city                VARCHAR(80) NULL,
  phone               VARCHAR(30) NULL,
  preferred_job_role  VARCHAR(120) NULL,
  preferred_industry  VARCHAR(120) NULL,
  preferred_location  VARCHAR(120) NULL,
  work_preference     ENUM('remote','onsite','hybrid','any') NOT NULL DEFAULT 'any',
  experience_level    ENUM('student','entry','junior','mid','senior') NOT NULL DEFAULT 'student',
  financial_need      ENUM('not_provided','none','moderate','high') NOT NULL DEFAULT 'not_provided',
  profile_visibility  ENUM('public','private') NOT NULL DEFAULT 'private',
  onboarding_step     TINYINT UNSIGNED NOT NULL DEFAULT 1,
  onboarding_completed TINYINT(1) NOT NULL DEFAULT 0,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_profiles_user (user_id),
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE career_goals (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id        INT UNSIGNED NOT NULL,
  goal_type      ENUM('job','internship','scholarship','freelance','education','skill_development') NOT NULL,
  goal_title     VARCHAR(160) NOT NULL,
  target_role_key VARCHAR(60) NULL,
  description    TEXT NULL,
  priority       TINYINT UNSIGNED NOT NULL DEFAULT 1,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_goals_user (user_id),
  KEY idx_goals_role (target_role_key),
  CONSTRAINT fk_goals_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE education (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  institution     VARCHAR(180) NOT NULL,
  degree          VARCHAR(160) NOT NULL,
  field_of_study  VARCHAR(160) NULL,
  degree_level    ENUM('high_school','diploma','undergraduate','masters','phd','other') NOT NULL DEFAULT 'undergraduate',
  start_date      DATE NULL,
  end_date        DATE NULL,
  education_status ENUM('ongoing','completed','incomplete') NOT NULL DEFAULT 'ongoing',
  gpa             DECIMAL(4,2) NULL,
  grading_scale   DECIMAL(4,2) NOT NULL DEFAULT 4.00,
  academic_description TEXT NULL,
  academic_achievements TEXT NULL,
  document_path   VARCHAR(255) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_education_user (user_id),
  CONSTRAINT fk_education_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE skills (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id           INT UNSIGNED NOT NULL,
  skill_name        VARCHAR(100) NOT NULL,
  skill_category    VARCHAR(80) NOT NULL DEFAULT 'General',
  proficiency_level ENUM('beginner','intermediate','advanced','expert') NOT NULL DEFAULT 'beginner',
  experience_months SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  last_used         DATE NULL,
  description       TEXT NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_skills_user_name (user_id, skill_name),
  KEY idx_skills_name (skill_name),
  CONSTRAINT fk_skills_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE projects (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  project_name    VARCHAR(180) NOT NULL,
  description     TEXT NULL,
  technologies    VARCHAR(500) NULL,
  project_category VARCHAR(80) NULL,
  project_role    VARCHAR(120) NULL,
  start_date      DATE NULL,
  end_date        DATE NULL,
  project_url     VARCHAR(500) NULL,
  github_url      VARCHAR(500) NULL,
  live_demo_url   VARCHAR(500) NULL,
  image_path      VARCHAR(255) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_projects_user (user_id),
  CONSTRAINT fk_projects_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE certificates (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             INT UNSIGNED NOT NULL,
  certificate_name    VARCHAR(180) NOT NULL,
  issuing_organization VARCHAR(180) NOT NULL,
  issue_date          DATE NULL,
  expiration_date     DATE NULL,
  credential_id       VARCHAR(160) NULL,
  credential_url      VARCHAR(500) NULL,
  file_path           VARCHAR(255) NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_certificates_user (user_id),
  CONSTRAINT fk_certificates_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE work_experience (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  organization    VARCHAR(180) NOT NULL,
  job_title       VARCHAR(160) NOT NULL,
  employment_type ENUM('full_time','part_time','internship','freelance','volunteer','contract') NOT NULL DEFAULT 'internship',
  location        VARCHAR(120) NULL,
  start_date      DATE NULL,
  end_date        DATE NULL,
  responsibilities TEXT NULL,
  achievements    TEXT NULL,
  skills_used     VARCHAR(500) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_experience_user (user_id),
  CONSTRAINT fk_experience_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE achievements (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id           INT UNSIGNED NOT NULL,
  achievement_title VARCHAR(180) NOT NULL,
  category          ENUM('academic','award','competition','publication','volunteer','leadership','other') NOT NULL DEFAULT 'other',
  description       TEXT NULL,
  achievement_date  DATE NULL,
  evidence_url      VARCHAR(500) NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_achievements_user (user_id),
  KEY idx_achievements_category (category),
  CONSTRAINT fk_achievements_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE professional_links (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             INT UNSIGNED NOT NULL,
  platform            ENUM('linkedin','github','upwork','behance','dribbble','website','kaggle','stackoverflow','other') NOT NULL,
  profile_url         VARCHAR(500) NOT NULL,
  verification_status ENUM('user_provided','verified') NOT NULL DEFAULT 'user_provided',
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_links_user_platform (user_id, platform),
  CONSTRAINT fk_links_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Evidence library. `source_ref` points at the library record it was derived
-- from (e.g. project id) so the server can deduplicate and trace provenance.
CREATE TABLE evidence (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             INT UNSIGNED NOT NULL,
  evidence_type       ENUM('project','certificate','experience','achievement','external_link','document','work_sample') NOT NULL,
  title               VARCHAR(180) NOT NULL,
  description         TEXT NULL,
  file_path           VARCHAR(255) NULL,
  external_url        VARCHAR(500) NULL,
  source_ref          VARCHAR(120) NULL,
  verification_status ENUM('unverified','self_reported','verified') NOT NULL DEFAULT 'unverified',
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_evidence_user (user_id),
  KEY idx_evidence_type (evidence_type),
  CONSTRAINT fk_evidence_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE skill_evidence (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  skill_id       INT UNSIGNED NOT NULL,
  evidence_id    INT UNSIGNED NOT NULL,
  relevance_type ENUM('primary','supporting') NOT NULL DEFAULT 'supporting',
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_skill_evidence (skill_id, evidence_id),
  KEY idx_se_evidence (evidence_id),
  CONSTRAINT fk_se_skill FOREIGN KEY (skill_id) REFERENCES skills (id) ON DELETE CASCADE,
  CONSTRAINT fk_se_evidence FOREIGN KEY (evidence_id) REFERENCES evidence (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Career role intelligence (drives goal analysis + skill gaps)
-- ---------------------------------------------------------------------------
CREATE TABLE career_roles (
  role_key         VARCHAR(60) NOT NULL,
  role_name        VARCHAR(140) NOT NULL,
  category         VARCHAR(80) NOT NULL DEFAULT 'Technology',
  description      TEXT NULL,
  min_education    ENUM('none','high_school','undergraduate','masters','phd') NOT NULL DEFAULT 'undergraduate',
  PRIMARY KEY (role_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE career_role_skills (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_key        VARCHAR(60) NOT NULL,
  skill_name      VARCHAR(100) NOT NULL,
  requirement_type ENUM('core','optional') NOT NULL DEFAULT 'core',
  importance      TINYINT UNSIGNED NOT NULL DEFAULT 3,
  min_proficiency ENUM('beginner','intermediate','advanced','expert') NOT NULL DEFAULT 'intermediate',
  resource_url    VARCHAR(500) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_role_skill (role_key, skill_name),
  CONSTRAINT fk_role_skills_role FOREIGN KEY (role_key) REFERENCES career_roles (role_key) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Portfolio
-- ---------------------------------------------------------------------------
CREATE TABLE portfolios (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id        INT UNSIGNED NOT NULL,
  portfolio_title VARCHAR(180) NOT NULL,
  slug           VARCHAR(80) NOT NULL,
  template_name  ENUM('modern','minimal','creative','technical','academic','corporate') NOT NULL DEFAULT 'modern',
  accent_color   CHAR(7) NOT NULL DEFAULT '#3B82F6',
  hero_tagline   VARCHAR(200) NULL,
  about_section  TEXT NULL,
  visibility     ENUM('public','private') NOT NULL DEFAULT 'private',
  is_published   TINYINT(1) NOT NULL DEFAULT 0,
  show_email     TINYINT(1) NOT NULL DEFAULT 0,
  show_phone     TINYINT(1) NOT NULL DEFAULT 0,
  view_count     INT UNSIGNED NOT NULL DEFAULT 0,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_portfolio_user (user_id),
  UNIQUE KEY uq_portfolio_slug (slug),
  CONSTRAINT fk_portfolios_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE portfolio_sections (
  id                   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  portfolio_id         INT UNSIGNED NOT NULL,
  section_type         ENUM('intro','education','skills','projects','certificates','experience','achievements','publications','links','contact') NOT NULL,
  display_order        SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_visible           TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_section (portfolio_id, section_type),
  CONSTRAINT fk_sections_portfolio FOREIGN KEY (portfolio_id) REFERENCES portfolios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE portfolio_analyses (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id            INT UNSIGNED NOT NULL,
  portfolio_id       INT UNSIGNED NULL,
  overall_score      DECIMAL(5,2) NOT NULL DEFAULT 0,
  completeness_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  evidence_score     DECIMAL(5,2) NOT NULL DEFAULT 0,
  skill_score        DECIMAL(5,2) NOT NULL DEFAULT 0,
  goal_match_score   DECIMAL(5,2) NOT NULL DEFAULT 0,
  analysis_result    LONGTEXT NULL,
  analysis_details   LONGTEXT NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_analyses_user (user_id, created_at),
  CONSTRAINT fk_analyses_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_analyses_portfolio FOREIGN KEY (portfolio_id) REFERENCES portfolios (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE skill_gap_reports (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             INT UNSIGNED NOT NULL,
  career_goal_id      INT UNSIGNED NULL,
  target_role_key     VARCHAR(60) NULL,
  readiness_score     DECIMAL(5,2) NOT NULL DEFAULT 0,
  missing_skills      LONGTEXT NULL,
  weak_skills         LONGTEXT NULL,
  improvement_summary TEXT NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gap_user (user_id, created_at),
  CONSTRAINT fk_gap_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_gap_goal FOREIGN KEY (career_goal_id) REFERENCES career_goals (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE learning_tasks (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id            INT UNSIGNED NOT NULL,
  skill_gap_report_id INT UNSIGNED NULL,
  skill_name         VARCHAR(100) NULL,
  task_title         VARCHAR(200) NOT NULL,
  description        TEXT NULL,
  task_type          ENUM('learn','build','evidence','certificate','portfolio','custom') NOT NULL DEFAULT 'learn',
  priority           ENUM('high','medium','low') NOT NULL DEFAULT 'medium',
  resource_url       VARCHAR(500) NULL,
  estimated_duration VARCHAR(60) NULL,
  status             ENUM('pending','in_progress','completed') NOT NULL DEFAULT 'pending',
  completed_at       DATETIME NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_tasks_user (user_id, status),
  CONSTRAINT fk_tasks_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_tasks_report FOREIGN KEY (skill_gap_report_id) REFERENCES skill_gap_reports (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Opportunities
-- ---------------------------------------------------------------------------
CREATE TABLE jobs (
  id                     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title                  VARCHAR(180) NOT NULL,
  company_name           VARCHAR(180) NOT NULL,
  description            TEXT NOT NULL,
  location               VARCHAR(140) NULL,
  work_type              ENUM('remote','onsite','hybrid','any') NOT NULL DEFAULT 'any',
  experience_level       ENUM('entry','junior','mid','senior') NOT NULL DEFAULT 'entry',
  employment_type        ENUM('full_time','part_time','internship','freelance','graduate') NOT NULL DEFAULT 'full_time',
  min_experience_months  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  min_education          ENUM('none','high_school','undergraduate','masters','phd') NOT NULL DEFAULT 'none',
  education_requirements TEXT NULL,
  experience_requirements TEXT NULL,
  salary_min             DECIMAL(12,2) NULL,
  salary_max             DECIMAL(12,2) NULL,
  salary_currency        CHAR(3) NULL,
  application_url        VARCHAR(500) NULL,
  source_name            VARCHAR(160) NULL,
  source_url             VARCHAR(500) NULL,
  target_role_key        VARCHAR(60) NULL,
  date_posted            DATE NULL,
  deadline               DATE NULL,
  verification_status    ENUM('verified','needs_recheck','unverified','expired','demo') NOT NULL DEFAULT 'unverified',
  last_verified_at       DATETIME NULL,
  status                 ENUM('open','closed','expired') NOT NULL DEFAULT 'open',
  is_demo                TINYINT(1) NOT NULL DEFAULT 0,
  created_by             INT UNSIGNED NULL,
  created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_jobs_status (status, deadline),
  KEY idx_jobs_verified (verification_status),
  KEY idx_jobs_role (target_role_key),
  CONSTRAINT fk_jobs_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE job_required_skills (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  job_id           INT UNSIGNED NOT NULL,
  skill_name       VARCHAR(100) NOT NULL,
  requirement_type ENUM('required','preferred') NOT NULL DEFAULT 'required',
  is_mandatory     TINYINT(1) NOT NULL DEFAULT 0,
  min_proficiency  ENUM('beginner','intermediate','advanced','expert') NOT NULL DEFAULT 'intermediate',
  PRIMARY KEY (id),
  UNIQUE KEY uq_job_skill (job_id, skill_name),
  CONSTRAINT fk_jrs_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE job_matches (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             INT UNSIGNED NOT NULL,
  job_id              INT UNSIGNED NOT NULL,
  match_score         DECIMAL(5,2) NOT NULL DEFAULT 0,
  eligibility_status  ENUM('eligible','partial','not_eligible') NOT NULL DEFAULT 'partial',
  matched_skills      LONGTEXT NULL,
  missing_skills      LONGTEXT NULL,
  matching_explanation TEXT NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_job_match (user_id, job_id),
  KEY idx_job_match_score (user_id, match_score),
  CONSTRAINT fk_jm_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_jm_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE scholarships (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  scholarship_name      VARCHAR(200) NOT NULL,
  provider              VARCHAR(180) NOT NULL,
  scholarship_type      ENUM('merit','need','research','general') NOT NULL DEFAULT 'general',
  description           TEXT NOT NULL,
  country               VARCHAR(100) NULL,
  institution           VARCHAR(180) NULL,
  eligible_nationalities TEXT NULL,
  eligible_countries    TEXT NULL,
  degree_level          ENUM('undergraduate','masters','phd','any') NOT NULL DEFAULT 'any',
  eligible_fields       TEXT NULL,
  min_gpa               DECIMAL(4,2) NULL,
  gpa_scale             DECIMAL(4,2) NULL,
  min_age               TINYINT UNSIGNED NULL,
  max_age               TINYINT UNSIGNED NULL,
  financial_need_required TINYINT(1) NOT NULL DEFAULT 0,
  funding_type          ENUM('fully_funded','partially_funded','tuition','stipend') NOT NULL DEFAULT 'partially_funded',
  funding_amount        DECIMAL(14,2) NULL,
  funding_currency      CHAR(3) NULL,
  funding_coverage      VARCHAR(300) NULL,
  required_documents    TEXT NULL,
  opening_date          DATE NULL,
  deadline              DATE NULL,
  official_url          VARCHAR(500) NULL,
  source_url            VARCHAR(500) NULL,
  verification_status   ENUM('verified','needs_recheck','unverified','expired','demo') NOT NULL DEFAULT 'unverified',
  last_verified_at      DATETIME NULL,
  status                ENUM('open','closed','expired','upcoming') NOT NULL DEFAULT 'open',
  is_demo               TINYINT(1) NOT NULL DEFAULT 0,
  created_by            INT UNSIGNED NULL,
  created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sch_status (status, deadline),
  KEY idx_sch_verified (verification_status),
  CONSTRAINT fk_sch_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE scholarship_matches (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id               INT UNSIGNED NOT NULL,
  scholarship_id        INT UNSIGNED NOT NULL,
  match_score           DECIMAL(5,2) NOT NULL DEFAULT 0,
  eligibility_status    ENUM('eligible','likely_eligible','not_eligible','more_info_required','deadline_passed','upcoming') NOT NULL DEFAULT 'more_info_required',
  matched_criteria      LONGTEXT NULL,
  missing_criteria      LONGTEXT NULL,
  matching_explanation  TEXT NULL,
  created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sch_match (user_id, scholarship_id),
  CONSTRAINT fk_sm_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_sm_scholarship FOREIGN KEY (scholarship_id) REFERENCES scholarships (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Polymorphic references are validated by the API layer (no FK possible for
-- a column that points at either jobs or scholarships).
CREATE TABLE saved_opportunities (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          INT UNSIGNED NOT NULL,
  opportunity_type ENUM('job','scholarship') NOT NULL,
  opportunity_id   INT UNSIGNED NOT NULL,
  saved_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_saved (user_id, opportunity_type, opportunity_id),
  KEY idx_saved_user (user_id),
  CONSTRAINT fk_saved_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE applications (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          INT UNSIGNED NOT NULL,
  opportunity_type ENUM('job','scholarship') NOT NULL,
  opportunity_id   INT UNSIGNED NOT NULL,
  title            VARCHAR(200) NOT NULL,
  organization     VARCHAR(200) NOT NULL,
  application_status ENUM('interested','preparing','ready','applied','assessment','interview','accepted','rejected','withdrawn') NOT NULL DEFAULT 'interested',
  application_date DATE NULL,
  deadline         DATE NULL,
  notes            TEXT NULL,
  documents        VARCHAR(500) NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_application (user_id, opportunity_type, opportunity_id),
  KEY idx_app_user (user_id, application_status),
  KEY idx_app_deadline (deadline),
  CONSTRAINT fk_app_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id           INT UNSIGNED NOT NULL,
  notification_type VARCHAR(50) NOT NULL DEFAULT 'system',
  title             VARCHAR(180) NOT NULL,
  message           TEXT NULL,
  link              VARCHAR(300) NULL,
  is_read           TINYINT(1) NOT NULL DEFAULT 0,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user (user_id, is_read),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_audit_log (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_user_id INT UNSIGNED NOT NULL,
  action        VARCHAR(80) NOT NULL,
  entity_type   VARCHAR(40) NOT NULL,
  entity_id     INT UNSIGNED NULL,
  details       TEXT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_admin (admin_user_id, created_at),
  KEY idx_audit_entity (entity_type, entity_id),
  CONSTRAINT fk_audit_admin FOREIGN KEY (admin_user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
