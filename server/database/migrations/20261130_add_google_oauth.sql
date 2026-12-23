ALTER TABLE users
  MODIFY COLUMN password varchar(255) DEFAULT NULL,
  ADD COLUMN google_id varchar(255) DEFAULT NULL AFTER email,
  ADD UNIQUE KEY google_id (google_id);
