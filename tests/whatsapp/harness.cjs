const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { randomUUID } = require('node:crypto');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');

function loadTs(relative, mocks = {}, cache = new Map()) {
  const filename = path.resolve(root, relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = new Module(filename, moduleParent);
  module.filename = filename;
  module.paths = Module._nodeModulePaths(path.dirname(filename));
  cache.set(filename, module);
  const nativeRequire = module.require.bind(module);
  module.require = (id) => {
    if (Object.hasOwn(mocks, id)) return mocks[id];
    if (id.startsWith('@/') || id.startsWith('.')) {
      const resolved = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(filename), id);
      if (fs.existsSync(`${resolved}.ts`)) return loadTs(path.relative(root, `${resolved}.ts`), mocks, cache);
    }
    return nativeRequire(id);
  };
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: filename,
  }).outputText, filename);
  return module.exports;
}
const moduleParent = module;

class FakeDb {
  data = new Map();
  chain = Promise.resolve();
  writes = 0;
  ref(fullPath) {
    const db = this;
    return {
      path: fullPath, id: fullPath.split('/').at(-1),
      get: async () => db.snapshot(fullPath),
      create: async value => { if (db.data.has(fullPath)) throw Object.assign(new Error('exists'), { code: 6 }); db.write(fullPath, value); },
      set: async (value, options) => db.write(fullPath, value, options?.merge),
      update: async value => { if (!db.data.has(fullPath)) throw new Error('not found'); db.write(fullPath, value, true); },
    };
  }
  snapshot(fullPath) {
    return { id: fullPath.split('/').at(-1), exists: this.data.has(fullPath), ref: this.ref(fullPath), data: () => structuredClone(this.data.get(fullPath)) };
  }
  write(fullPath, value, merge = false) {
    const previous = this.data.get(fullPath) || {};
    const next = merge ? { ...previous } : {};
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) throw new Error(`Undefined field ${key}`);
      next[key] = item && typeof item === 'object' && '__increment' in item ? (previous[key] || 0) + item.__increment : structuredClone(item);
    }
    this.data.set(fullPath, next); this.writes++;
  }
  collection(name) {
    const db = this;
    function query(filters = [], orders = [], count = Infinity, cursor = null) {
      return {
        doc: id => db.ref(`${name}/${id || randomUUID()}`),
        where: (field, op, value) => query([...filters, [field, op, value]], orders, count, cursor),
        orderBy: (field, direction) => query(filters, [...orders, [field, direction]], count, cursor),
        limit: n => query(filters, orders, n, cursor),
        startAfter: (...values) => query(filters, orders, count, values),
        get: async () => {
          let docs = [...db.data.keys()].filter(key => key.startsWith(`${name}/`) && key.split('/').length === name.split('/').length + 1).map(key => db.snapshot(key));
          docs = docs.filter(doc => filters.every(([field, op, value]) => op === '==' ? doc.data()[field] === value : doc.data()[field] > value));
          const values = doc => orders.map(([field]) => field === '__name__' ? doc.id : doc.data()[field]);
          const compare = (a, b) => { for (let i = 0; i < orders.length; i++) { if (a[i] !== b[i]) return (a[i] < b[i] ? -1 : 1) * (orders[i][1] === 'desc' ? -1 : 1); } return 0; };
          docs.sort((a, b) => compare(values(a), values(b)));
          if (cursor) docs = docs.filter(doc => compare(values(doc), cursor) > 0);
          docs = docs.slice(0, count);
          return { docs, size: docs.length, empty: !docs.length };
        },
      };
    }
    return query();
  }
  async runTransaction(callback) {
    const run = this.chain.then(async () => {
      const pending = [];
      let wrote = false;
      const tx = {
        get: async ref => { if (wrote) throw new Error('Read after write'); return ref.get(); },
        set: (ref, value, options) => { wrote = true; pending.push(() => this.write(ref.path, value, options?.merge)); },
        update: (ref, value) => { wrote = true; pending.push(() => { if (!this.data.has(ref.path)) throw new Error('not found'); this.write(ref.path, value, true); }); },
        create: (ref, value) => { wrote = true; pending.push(() => { if (this.data.has(ref.path)) throw new Error('exists'); this.write(ref.path, value); }); },
      };
      const result = await callback(tx);
      pending.forEach(write => write());
      return result;
    });
    this.chain = run.catch(() => {});
    return run;
  }
  bulkWriter() { return { onWriteError() {}, create: (ref, value) => ref.create(value), close: async () => {} }; }
}

function firebaseMocks(db, extra = {}) {
  return {
    '@/lib/firebase/admin': { adminDb: db, adminAuth: { verifyIdToken: async token => {
      if (token === 'valid') return { uid: 'staff', email: 'team@example.test' };
      throw new Error('invalid token');
    } } },
    'firebase-admin/firestore': { FieldValue: { increment: n => ({ __increment: n }) }, FieldPath: { documentId: () => '__name__' } },
    ...extra,
  };
}

module.exports = { loadTs, FakeDb, firebaseMocks };
