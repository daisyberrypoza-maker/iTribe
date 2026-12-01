-- Migration 048: series and episodes.
-- Additive and safe to re-run if execution stops part-way through.
-- Existing posts remain standalone because seriesId and episodeNumber are nullable.
CREATE TABLE IF NOT EXISTS series (
  id CHAR(36) NOT NULL PRIMARY KEY,
  creatorId CHAR(36) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(1000) NULL,
  coverUrl VARCHAR(512) NULL,
  status ENUM('active','removed') NOT NULL DEFAULT 'active',
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX series_creator_status (creatorId, status)
);

-- Add seriesId only if it is not already present (supports safe retry after partial execution).
SET @seriesIdExists = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'posts' AND column_name = 'seriesId'
);
SET @seriesIdDdl = IF(@seriesIdExists = 0,
  'ALTER TABLE posts ADD COLUMN seriesId CHAR(36) NULL',
  'SELECT 1');
PREPARE seriesIdStmt FROM @seriesIdDdl;
EXECUTE seriesIdStmt;
DEALLOCATE PREPARE seriesIdStmt;

-- Add episodeNumber only if it is not already present.
SET @episodeNumberExists = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'posts' AND column_name = 'episodeNumber'
);
SET @episodeNumberDdl = IF(@episodeNumberExists = 0,
  'ALTER TABLE posts ADD COLUMN episodeNumber INT UNSIGNED NULL',
  'SELECT 1');
PREPARE episodeNumberStmt FROM @episodeNumberDdl;
EXECUTE episodeNumberStmt;
DEALLOCATE PREPARE episodeNumberStmt;

-- Add the unique index only if it is not already present.
SET @seriesEpisodeIndexExists = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'posts' AND index_name = 'posts_series_episode'
);
SET @seriesEpisodeIndexDdl = IF(@seriesEpisodeIndexExists = 0,
  'ALTER TABLE posts ADD UNIQUE INDEX posts_series_episode (seriesId, episodeNumber)',
  'SELECT 1');
PREPARE seriesEpisodeIndexStmt FROM @seriesEpisodeIndexDdl;
EXECUTE seriesEpisodeIndexStmt;
DEALLOCATE PREPARE seriesEpisodeIndexStmt;
