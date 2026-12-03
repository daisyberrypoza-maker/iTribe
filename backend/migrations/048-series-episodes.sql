-- Migration 048: creator series and ordered video episodes. Nullable columns preserve existing posts.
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @hasSeriesId = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='posts' AND column_name='seriesId');
SET @ddl = IF(@hasSeriesId=0,'ALTER TABLE posts ADD COLUMN seriesId CHAR(36) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @hasEpisodeNumber = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='posts' AND column_name='episodeNumber');
SET @ddl = IF(@hasEpisodeNumber=0,'ALTER TABLE posts ADD COLUMN episodeNumber INT UNSIGNED NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @hasIndex = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='posts' AND index_name='posts_series_episode');
SET @ddl = IF(@hasIndex=0,'ALTER TABLE posts ADD UNIQUE INDEX posts_series_episode (seriesId, episodeNumber)','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
