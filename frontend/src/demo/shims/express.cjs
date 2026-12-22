// Browser stand-in for Express: just enough Router for backend/routes/*.js.
// Requests come from demo/engine.js instead of the network.

function matchPath(pattern, path) {
  const a = pattern.split("/").filter(Boolean);
  const b = path.split("/").filter(Boolean);
  if (a.length !== b.length) return null;
  const params = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(":")) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

function Router() {
  const routes = [];
  const router = {
    // Returns false if no route matched.
    async handle(req, res) {
      for (const route of routes) {
        if (route.method !== req.method) continue;
        const params = matchPath(route.path, req.path);
        if (!params) continue;
        req.params = params;
        for (const handler of route.handlers) {
          let nextCalled = false;
          await handler(req, res, () => (nextCalled = true));
          if (!nextCalled) break;
        }
        return true;
      }
      return false;
    },
  };
  for (const method of ["get", "post", "put", "delete"]) {
    router[method] = (path, ...handlers) => {
      routes.push({ method: method.toUpperCase(), path, handlers });
      return router;
    };
  }
  return router;
}

class Response {
  constructor() {
    this.statusCode = 200;
    this.headers = {};
    this.body = null;
  }
  status(code) {
    this.statusCode = code;
    return this;
  }
  setHeader(name, value) {
    this.headers[name.toLowerCase()] = value;
    return this;
  }
  json(data) {
    this.setHeader("Content-Type", "application/json");
    this.body = JSON.stringify(data);
    return this;
  }
  send(data) {
    this.body = data;
    return this;
  }
  end() {
    return this;
  }
}

module.exports = { Router, Response };
