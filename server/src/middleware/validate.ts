import type { RequestHandler } from 'express';
import type { ZodTypeAny, z } from 'zod';

export function validate<T extends ZodTypeAny>(
  schema: T,
  target: 'body' | 'query' | 'params' = 'body',
): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      next(result.error);
      return;
    }
    req[target] = result.data as z.infer<T>;
    next();
  };
}
