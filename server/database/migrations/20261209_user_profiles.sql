SET @sigma_account_role_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'account_role'
);
SET @sigma_account_role_sql = IF(
  @sigma_account_role_exists = 0,
  "ALTER TABLE users ADD COLUMN account_role enum('mahasiswa','dosen','dosen_pembimbing_klub') NOT NULL DEFAULT 'mahasiswa' AFTER role",
  'SELECT 1'
);
PREPARE sigma_account_role_stmt FROM @sigma_account_role_sql;
EXECUTE sigma_account_role_stmt;
DEALLOCATE PREPARE sigma_account_role_stmt;

SET @sigma_phone_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'phone'
);
SET @sigma_phone_sql = IF(
  @sigma_phone_exists = 0,
  'ALTER TABLE users ADD COLUMN phone varchar(32) DEFAULT NULL',
  'SELECT 1'
);
PREPARE sigma_phone_stmt FROM @sigma_phone_sql;
EXECUTE sigma_phone_stmt;
DEALLOCATE PREPARE sigma_phone_stmt;

SET @sigma_student_id_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'student_id'
);
SET @sigma_student_id_sql = IF(
  @sigma_student_id_exists = 0,
  'ALTER TABLE users ADD COLUMN student_id varchar(50) DEFAULT NULL',
  'SELECT 1'
);
PREPARE sigma_student_id_stmt FROM @sigma_student_id_sql;
EXECUTE sigma_student_id_stmt;
DEALLOCATE PREPARE sigma_student_id_stmt;

SET @sigma_department_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'department'
);
SET @sigma_department_sql = IF(
  @sigma_department_exists = 0,
  'ALTER TABLE users ADD COLUMN department varchar(150) DEFAULT NULL',
  'SELECT 1'
);
PREPARE sigma_department_stmt FROM @sigma_department_sql;
EXECUTE sigma_department_stmt;
DEALLOCATE PREPARE sigma_department_stmt;

SET @sigma_bio_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'bio'
);
SET @sigma_bio_sql = IF(
  @sigma_bio_exists = 0,
  'ALTER TABLE users ADD COLUMN bio varchar(500) DEFAULT NULL',
  'SELECT 1'
);
PREPARE sigma_bio_stmt FROM @sigma_bio_sql;
EXECUTE sigma_bio_stmt;
DEALLOCATE PREPARE sigma_bio_stmt;

SET @sigma_avatar_url_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'avatar_url'
);
SET @sigma_avatar_url_sql = IF(
  @sigma_avatar_url_exists = 0,
  'ALTER TABLE users ADD COLUMN avatar_url varchar(255) DEFAULT NULL',
  'SELECT 1'
);
PREPARE sigma_avatar_url_stmt FROM @sigma_avatar_url_sql;
EXECUTE sigma_avatar_url_stmt;
DEALLOCATE PREPARE sigma_avatar_url_stmt;
