import handle from '../server.js';

export const config = {
  api: {
    bodyParser: false
  }
};

export default function apiHandler(req, res) {
  const route = req.query && req.query.route;
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (route) {
    const segments = (Array.isArray(route) ? route : [route])
      .flatMap((part) => String(part).split('/'))
      .filter(Boolean);
    if (segments[0] === 'api') segments.shift();
    req.url = `/api/${segments.map((part) => encodeURIComponent(part)).join('/')}${url.search}`;
  } else if (!url.pathname.startsWith('/api/')) {
    req.url = `/api${url.pathname}${url.search}`;
  }
  return handle(req, res);
}
