const mysql=require('mysql2/promise');
async function main(){
 const required=['DB_HOST','DB_PORT','DB_NAME','DB_USER'];
 const missing=required.filter(k=>!process.env[k]);
 if(missing.length) throw new Error('Missing database configuration: '+missing.join(', '));
 const db=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASS||'',connectTimeout:15000});
 try{
  const [tables]=await db.execute('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?',[process.env.DB_NAME,'posts']);
  if(!tables.length) throw new Error('Required table posts does not exist; migration aborted.');
  await db.query(`CREATE TABLE IF NOT EXISTS series (id CHAR(36) NOT NULL PRIMARY KEY,creatorId CHAR(36) NOT NULL,title VARCHAR(120) NOT NULL,description VARCHAR(1000) NULL,coverUrl VARCHAR(512) NULL,status ENUM('active','removed') NOT NULL DEFAULT 'active',createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,INDEX series_creator_status (creatorId,status)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  for(const [name,definition] of Object.entries({seriesId:'CHAR(36) NULL',episodeNumber:'INT UNSIGNED NULL'})){
   const [rows]=await db.execute('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=?',[process.env.DB_NAME,'posts',name]);
   if(!rows.length) await db.query('ALTER TABLE posts ADD COLUMN `'+name+'` '+definition);
  }
  const [indexes]=await db.execute('SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND INDEX_NAME=?',[process.env.DB_NAME,'posts','posts_series_episode']);
  if(!indexes.length) await db.query('ALTER TABLE posts ADD UNIQUE INDEX posts_series_episode (seriesId,episodeNumber)');
  const [columns]=await db.execute('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME IN (?,?)',[process.env.DB_NAME,'posts','seriesId','episodeNumber']);
  if(columns.length!==2) throw new Error('Migration 048 verification failed: missing episode columns');
  console.log('Migration 048 verified: series table, episode columns and unique index are present.');
 } finally {await db.end();}
}
main().catch(e=>{console.error('Migration 048 failed:',e.message);process.exitCode=1;});
