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
