ALTER TABLE users
  ADD COLUMN email_verified tinyint(1) NOT NULL DEFAULT 0 AFTER email,
  ADD COLUMN session_version int unsigned NOT NULL DEFAULT 0 AFTER email_verified;

UPDATE users
SET email_verified = 1
WHERE google_id IS NOT NULL;

CREATE TABLE auth_tokens (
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
