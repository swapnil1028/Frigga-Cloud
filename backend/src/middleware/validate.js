import { ZodError } from "zod";
import { ApiError } from "../utils/ApiError.js";

export function validate({ body, params, query } = {}) {
  return (req, _res, next) => {
    try {
      if (body) req.body = body.parse(req.body);
      if (params) req.params = params.parse(req.params);
      if (query) req.query = query.parse(req.query);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.errors.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }));
        return next(new ApiError(400, "Validation failed", "VALIDATION_ERROR", details));
      }
      next(error);
    }
  };
}
