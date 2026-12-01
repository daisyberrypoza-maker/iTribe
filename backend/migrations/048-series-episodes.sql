-- Migration 048: series and episodes. Additive; existing posts stay standalone (seriesId NULL).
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

ALTER TABLE posts
  ADD COLUMN seriesId CHAR(36) NULL,
  ADD COLUMN episodeNumber INT UNSIGNED NULL,
  ADD UNIQUE INDEX posts_series_episode (seriesId, episodeNumber);
