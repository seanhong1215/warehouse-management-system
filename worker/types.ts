export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

export interface RequestContext {
  env: Env;
  request: Request;
  sandboxId: string;
}
