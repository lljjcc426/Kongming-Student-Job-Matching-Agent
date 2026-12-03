// Static SQL can be compiled once per connection. Bind request data at execution.
const statementsByConnection = new WeakMap();

export function prepareStatement(db, sql) {
  let statements = statementsByConnection.get(db);
  if (!statements) {
    statements = new Map();
    statementsByConnection.set(db, statements);
  }
  if (!statements.has(sql)) statements.set(sql, db.prepare(sql));
  return statements.get(sql);
}
