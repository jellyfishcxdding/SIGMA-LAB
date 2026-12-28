ALTER TABLE users
  MODIFY COLUMN password varchar(255) DEFAULT NULL;

SET @sigma_google_id_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'google_id'
);
SET @sigma_google_id_column_sql = IF(
  @sigma_google_id_column_exists = 0,
  'ALTER TABLE users ADD COLUMN google_id varchar(255) DEFAULT NULL AFTER email',
  'SELECT 1'
);
PREPARE sigma_google_id_column_stmt FROM @sigma_google_id_column_sql;
EXECUTE sigma_google_id_column_stmt;
DEALLOCATE PREPARE sigma_google_id_column_stmt;

SET @sigma_google_id_index_exists = (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND index_name = 'google_id'
);
SET @sigma_google_id_index_sql = IF(
  @sigma_google_id_index_exists = 0,
  'ALTER TABLE users ADD UNIQUE KEY google_id (google_id)',
  'SELECT 1'
);
PREPARE sigma_google_id_index_stmt FROM @sigma_google_id_index_sql;
EXECUTE sigma_google_id_index_stmt;
DEALLOCATE PREPARE sigma_google_id_index_stmt;
