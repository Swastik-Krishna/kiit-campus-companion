import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

function check(ok, status = 400) {
  if (!ok) throw Object.assign(new Error('Invalid request'), { status });
}

export function operation(project, input) {
  const root = 'projects/' + project + '/databases/(default)/documents';
  function path(parts, list = false) {
    check(Array.isArray(parts) && parts.length > 0 && parts.length <= 4 &&
      parts.length % 2 === Number(list) &&
      parts.every(x => typeof x === 'string' && x && !/[\/\x00-\x1f]/.test(x) && x !== '.' && x !== '..'));
    return root + '/' + parts.join('/');
  }
  const { action, transaction, parts } = input;
  check(transaction === undefined || typeof transaction === 'string');
  switch (action) {
    case 'beginTransaction': return [root + ':beginTransaction', {}];
    case 'rollback':
      check(transaction);
      return [root + ':rollback', { transaction }];
    case 'get': return [root + ':batchGet', { documents: [path(parts)], transaction }];
    case 'list': {
      path(parts, true);
      const parent = parts.slice(0,-1).map(x => '/' + encodeURIComponent(x)).join('');
      check(Array.isArray(input.filters) && input.filters.length <= 10);
      const filters = input.filters.map(({ field, op, value }) => {
        check(/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(field) && ['==','array-contains'].includes(op));
        return { fieldFilter: { field: { fieldPath: field }, op: op === '==' ? 'EQUAL' : 'ARRAY_CONTAINS', value } };
      });
      const where = filters.length ? { compositeFilter: { op: 'AND', filters } } : undefined;
      return [root + parent + ':runQuery', { structuredQuery: { from: [{ collectionId: parts.at(-1) }], where } }];
    }
    case 'commit': {
      check(Array.isArray(input.writes) && input.writes.length <= 500);
      const writes = input.writes.map(({ parts, kind, fields, timestamps }) => {
        const name = path(parts);
        if (kind === 'delete') return { delete: name };
        check(['set','update'].includes(kind) && fields && Array.isArray(timestamps));
        const write = { update: { name, fields },
          updateTransforms: timestamps.map(fieldPath => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })) };
        if (kind === 'update') {
          write.updateMask = { fieldPaths: Object.keys(fields) };
          write.currentDocument = { exists: true };
        }
        return write;
      });
      return [root + ':commit', { writes, transaction }];
    }
    default: check(false);
  }
}

export function campusServer(project, origin, send = fetch) {
  check(/^[a-z][a-z0-9-]{4,29}$/.test(project || ''));
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    try {
      check(req.url === '/api/campus', 404);
      if (req.headers.origin) {
        check(req.headers.origin === origin, 403);
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      }
      if (req.method === 'OPTIONS') return res.writeHead(204).end();
      check(req.method === 'POST', 405);
      const authorization = req.headers.authorization;
      check(/^Bearer [\w.-]+$/.test(authorization || ''), 401);
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        check((size += chunk.length) <= 10 * 1024 * 1024, 413);
        chunks.push(chunk);
      }
      const [route, payload] = operation(project, JSON.parse(Buffer.concat(chunks).toString()));
      const response = await send('https://firestore.googleapis.com/v1/' + route, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(25000),
        headers: { authorization, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      res.writeHead(response.status).end(JSON.stringify(data));
    } catch (error) {
      const status = error.status || (error instanceof SyntaxError || error instanceof TypeError ? 400 : 502);
      res.writeHead(status).end(JSON.stringify({ error: { message: 'Campus request failed' } }));
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  campusServer(process.env.FIREBASE_PROJECT_ID, process.env.WEB_ORIGIN)
    .listen(Number(process.env.PORT || 4173), process.env.HOST || '127.0.0.1');
}
