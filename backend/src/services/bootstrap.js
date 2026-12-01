// One-time schema bootstrap for an empty database (for example a freshly created hosting database).
// Production normally runs with DB_SYNC=false and applies migrations to an existing schema, so a new
// empty database has no base tables. This is allowed only when explicitly requested and only while the
// database has no `users` table, so it can never touch an existing schema.
function shouldBootstrapEmptyDatabase({ flag, existingTableCount }) {
  return String(flag || '').toLowerCase() === 'true' && Number(existingTableCount) === 0;
}

module.exports = { shouldBootstrapEmptyDatabase };
