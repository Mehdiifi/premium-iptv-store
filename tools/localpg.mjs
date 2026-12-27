import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
const pg = new EmbeddedPostgres({
  databaseDir: '/tmp/pgdata',
  user: 'postgres', password: 'postgres', port: 55432, persistent: true,
});
if (!fs.existsSync('/tmp/pgdata/PG_VERSION')) await pg.initialise();
await pg.start();
try { await pg.createDatabase('iptv'); } catch { /* exists */ }
console.log('postgres ready on 55432');
setInterval(() => {}, 1 << 30);
