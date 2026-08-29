export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('content-type', 'application/json; charset=utf-8');
  responseHeaders.set('cache-control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers: responseHeaders });
}

export async function readJson<T>(request: Request): Promise<T> {
  if (!request.headers.get('content-type')?.includes('application/json')) {
    throw new HttpError(415, '請使用 application/json 格式');
  }
  try {
    return await request.json<T>();
  } catch {
    throw new HttpError(400, 'JSON 格式不正確');
  }
}

export function requiredText(value: unknown, message: string) {
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, message);
  return value.trim();
}

export function requiredInteger(value: unknown, message: string, minimum = 0) {
  if (!Number.isInteger(value) || Number(value) < minimum) throw new HttpError(400, message);
  return Number(value);
}

export function errorResponse(error: unknown, requestId?: string) {
  if (error instanceof HttpError) return json({ error: error.message, requestId }, error.status);
  console.error(error);
  return json({ error: '伺服器暫時無法處理此要求', requestId }, 500);
}
