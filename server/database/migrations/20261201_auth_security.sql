SET @sigma_email_verified_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'email_verified'
);
SET @sigma_email_verified_sql = IF(
  @sigma_email_verified_exists = 0,
  'ALTER TABLE users ADD COLUMN email_verified tinyint(1) NOT NULL DEFAULT 0 AFTER email',
  'SELECT 1'
);
PREPARE sigma_email_verified_stmt FROM @sigma_email_verified_sql;
EXECUTE sigma_email_verified_stmt;
DEALLOCATE PREPARE sigma_email_verified_stmt;

SET @sigma_session_version_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'session_version'
);
SET @sigma_session_version_sql = IF(
  @sigma_session_version_exists = 0,
  'ALTER TABLE users ADD COLUMN session_version int unsigned NOT NULL DEFAULT 0 AFTER email_verified',
  'SELECT 1'
);
PREPARE sigma_session_version_stmt FROM @sigma_session_version_sql;
EXECUTE sigma_session_version_stmt;
DEALLOCATE PREPARE sigma_session_version_stmt;

UPDATE users
SET email_verified = 1
WHERE google_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS auth_tokens (
  id int(11) NOT NULL AUTO_INCREMENT,
  user_id int(11) NOT NULL,
  purpose enum('email_verification','password_reset') NOT NULL,
  token_hash char(64) NOT NULL,
  expires_at datetime NOT NULL,
  created_at timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (id),
  UNIQUE KEY token_hash (token_hash),
  KEY user_purpose (user_id, purpose),
  CONSTRAINT auth_tokens_ibfk_1 FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
