import { DatabaseSync } from "node:sqlite";
export function adapter(file) {
  const db = new DatabaseSync(file);
  const DB = {
    local: true,
    prepare(sql) {
      const q = db.prepare(sql);
      let params = [];
      return {
        bind(...p) {
          params = p;
          return this;
        },
        first: () => q.get(...params),
        all: () => ({ results: q.all(...params) }),
        run: () => ({ meta: q.run(...params) }),
      };
    },
  };
  return DB;
}
