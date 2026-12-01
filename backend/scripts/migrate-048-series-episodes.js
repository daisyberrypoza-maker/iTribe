const mysql = require('mysql2/promise');

async function main() {
  const required = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) throw new Error('Missing database configuration: ' + missing.join(', '));

  const db = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASS || '',
    connectTimeout: 15000,
  });

  try {
    const [tables] = await db.execute(
      'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [process.env.DB_NAME, 'posts'],
    );
    if (!tables.length) throw new Error('Required table posts does not exist; migration aborted.');

    await db.query(`CREATE TABLE IF NOT EXISTS series (
      id CHAR(36) NOT NULL PRIMARY KEY,
      creatorId CHAR(36) NOT NULL,
      title VARCHAR(120) NOT NULL,
      description VARCHAR(1000) NULL,
      coverUrl VARCHAR(512) NULL,
      status ENUM('active','removed') NOT NULL DEFAULT 'active',
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX series_creator_status (creatorId, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

    const columns = {
      seriesId: 'CHAR(36) NULL',
      episodeNumber: 'INT UNSIGNED NULL',
    };
    for (const [name, definition] of Object.entries(columns)) {
      const [found] = await db.execute(
        'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?',
        [process.env.DB_NAME, 'posts', name],
      );
      if (found.length) {
        console.log('Migration 048: posts.' + name + ' already exists; skipping.');
        continue;
      }
      await db.query('ALTER TABLE posts ADD COLUMN `' + name + '` ' + definition);
      console.log('Migration 048: added posts.' + name + '.');
    }

    const [indexes] = await db.execute(
      'SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?',
      [process.env.DB_NAME, 'posts', 'posts_series_episode'],
    );
    if (!indexes.length) {
      await db.query('ALTER TABLE posts ADD UNIQUE INDEX posts_series_episode (seriesId, episodeNumber)');
      console.log('Migration 048: added unique posts_series_episode index.');
    } else {
      console.log('Migration 048: posts_series_episode index already exists; skipping.');
    }

    const [postColumns] = await db.execute(
      'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME IN (?, ?)',
      [process.env.DB_NAME, 'posts', 'seriesId', 'episodeNumber'],
    );
    const [seriesColumns] = await db.execute(
      'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [process.env.DB_NAME, 'series'],
    );
    const postNames = new Set(postColumns.map((row) => row.COLUMN_NAME));
    const seriesNames = new Set(seriesColumns.map((row) => row.COLUMN_NAME));
    const missingPost = ['seriesId', 'episodeNumber'].filter((name) => !postNames.has(name));
    const missingSeries = ['id', 'creatorId', 'title', 'status', 'createdAt', 'updatedAt'].filter((name) => !seriesNames.has(name));
    if (missingPost.length || missingSeries.length) {
      throw new Error('Migration 048 verification failed. Missing: ' + [...missingPost.map((x) => 'posts.' + x), ...missingSeries.map((x) => 'series.' + x)].join(', '));
    }
    console.log('Migration 048 verified: series table, episode columns, and unique index are present.');
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error('Migration 048 failed:', error.message);
  process.exitCode = 1;
});
