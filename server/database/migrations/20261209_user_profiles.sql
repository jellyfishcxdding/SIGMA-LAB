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

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS phone varchar(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS student_id varchar(50) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS department varchar(150) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS bio varchar(500) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS avatar_url varchar(255) DEFAULT NULL;
