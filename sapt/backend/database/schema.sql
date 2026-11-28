CREATE DATABASE IF NOT EXISTS sapt_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sapt_db;

CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS student_profiles (
  profile_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  university VARCHAR(150), course VARCHAR(150),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS grading_scales (
  scale_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  scale_name VARCHAR(100) NOT NULL,
  is_default BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS grade_scale_items (
  item_id INT AUTO_INCREMENT PRIMARY KEY,
  scale_id INT NOT NULL,
  grade VARCHAR(8) NOT NULL,
  grade_point DECIMAL(4,2) NULL,
  UNIQUE KEY uq_scale_grade (scale_id, grade),
  FOREIGN KEY (scale_id) REFERENCES grading_scales(scale_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS semesters (
  semester_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  scale_id INT NOT NULL,
  semester_name VARCHAR(100) NOT NULL,
  academic_year VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (scale_id) REFERENCES grading_scales(scale_id)
);
CREATE TABLE IF NOT EXISTS subjects (
  subject_id INT AUTO_INCREMENT PRIMARY KEY,
  semester_id INT NOT NULL,
  subject_code VARCHAR(30),
  subject_name VARCHAR(150) NOT NULL,
  credit_hours DECIMAL(5,2) NOT NULL,
  grade VARCHAR(8),
  grade_point DECIMAL(4,2),
  FOREIGN KEY (semester_id) REFERENCES semesters(semester_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS academic_goals (
  goal_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  target_cgpa DECIMAL(4,2) NOT NULL,
  remaining_credits DECIMAL(6,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);


CREATE TABLE IF NOT EXISTS academic_files (
  file_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  semester_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT,
  category ENUM(
    'Assignment',
    'Project',
    'Notes',
    'Presentation',
    'Other'
  ) NOT NULL DEFAULT 'Other',
  status ENUM(
    'In Progress',
    'Completed'
  ) NOT NULL DEFAULT 'In Progress',
  file_name VARCHAR(255) NOT NULL,
  storage_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(150),
  file_size BIGINT NOT NULL DEFAULT 0,
  due_date DATE NULL,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_academic_files_user (user_id),
  INDEX idx_academic_files_semester (semester_id),

  FOREIGN KEY (user_id)
    REFERENCES users(user_id) ON DELETE CASCADE,

  FOREIGN KEY (semester_id)
    REFERENCES semesters(semester_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS academic_events (
  event_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  semester_id INT NOT NULL,
  subject_id INT NULL,

  title VARCHAR(150) NOT NULL,
  description TEXT NULL,

  event_type ENUM(
    'Assignment',
    'Project',
    'Quiz',
    'Examination',
    'Presentation',
    'Other'
  ) NOT NULL DEFAULT 'Other',

  due_date DATE NOT NULL,

  priority ENUM(
    'High',
    'Medium',
    'Low'
  ) NOT NULL DEFAULT 'Medium',

  status ENUM(
    'Pending',
    'Completed'
  ) NOT NULL DEFAULT 'Pending',

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_events_user_date (user_id, due_date),
  INDEX idx_events_semester (semester_id),
  INDEX idx_events_subject (subject_id),
  INDEX idx_events_status (status),

  FOREIGN KEY (user_id)
    REFERENCES users(user_id) ON DELETE CASCADE,

  FOREIGN KEY (semester_id)
    REFERENCES semesters(semester_id) ON DELETE CASCADE,

  FOREIGN KEY (subject_id)
    REFERENCES subjects(subject_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);
