import { createApiHandler, type HttpRequestLike, type HttpResponseLike } from '../lib/http/router.js';

const handler = createApiHandler();

export default async function endpointHandler(
  req: HttpRequestLike,
  res: HttpResponseLike,
): Promise<void> {
  await handler(req, res);
}
