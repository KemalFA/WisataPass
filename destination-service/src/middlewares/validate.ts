import { RequestHandler } from 'express';
import { ZodTypeAny } from 'zod';

export interface RequestValidationSchemas {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
}

/**
 * Memvalidasi `body`, `params`, dan/atau `query` menggunakan Zod.
 * Hasil parse (termasuk hasil transformasi/coercion) ditulis kembali ke request
 * sehingga controller selalu menerima data yang sudah bersih dan bertipe benar.
 */
export const validate =
  (schemas: RequestValidationSchemas): RequestHandler =>
  (req, _res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }

      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }

      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }

      next();
    } catch (error) {
      next(error);
    }
  };

export default validate;
