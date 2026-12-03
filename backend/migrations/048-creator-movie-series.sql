-- iTribe creator-led episodic movie series.
-- Additive only: no existing posts, wallets, creator earnings or payout rows are modified.
CREATE TABLE IF NOT EXISTS creator_series (
  id CHAR(36) NOT NULL PRIMARY KEY,
  ownerId CHAR(36) NOT NULL,
  title VARCHAR(140) NOT NULL,
  synopsis TEXT NOT NULL,
  coverUrl VARCHAR(512) NULL,
  genre VARCHAR(60) NULL,
  visibility ENUM('public','unlisted','private') NOT NULL DEFAULT 'public',
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  KEY creator_series_owner_status (ownerId, status),
  KEY creator_series_visibility_status_created (visibility, status, createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS creator_series_seasons (
  id CHAR(36) NOT NULL PRIMARY KEY,
  seriesId CHAR(36) NOT NULL,
  seasonNumber INT UNSIGNED NOT NULL,
  title VARCHAR(120) NOT NULL DEFAULT '',
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  UNIQUE KEY creator_series_season_number (seriesId, seasonNumber),
  KEY creator_series_seasons_series (seriesId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS creator_series_episodes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  seasonId CHAR(36) NOT NULL,
  postId CHAR(36) NOT NULL,
  episodeNumber INT UNSIGNED NOT NULL,
  title VARCHAR(140) NOT NULL,
  synopsis TEXT NOT NULL,
  thumbnailUrl VARCHAR(512) NULL,
  runtimeSeconds INT UNSIGNED NULL,
  displayOrder INT UNSIGNED NOT NULL DEFAULT 1,
  releaseAt DATETIME NULL,
  status ENUM('draft','scheduled','published','removed') NOT NULL DEFAULT 'draft',
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  UNIQUE KEY creator_series_episode_post (postId),
  UNIQUE KEY creator_series_episode_number (seasonId, episodeNumber),
  UNIQUE KEY creator_series_episode_order (seasonId, displayOrder),
  KEY creator_series_episode_release (status, releaseAt),
  KEY creator_series_episode_season (seasonId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS series_follows (
  seriesId CHAR(36) NOT NULL,
  userId CHAR(36) NOT NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (seriesId, userId),
  KEY series_follows_user_created (userId, createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS episode_watch_progress (
  userId CHAR(36) NOT NULL,
  postId CHAR(36) NOT NULL,
  positionSeconds INT UNSIGNED NOT NULL DEFAULT 0,
  durationSeconds INT UNSIGNED NOT NULL DEFAULT 0,
  completed TINYINT(1) NOT NULL DEFAULT 0,
  lastWatchedAt DATETIME NOT NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (userId, postId),
  KEY episode_progress_recent (userId, lastWatchedAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
