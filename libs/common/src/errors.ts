/** Application error with a machine-readable code and HTTP/gRPC mapping. */
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "ACCOUNT_LOCKED"
  | "INTERNAL_ERROR";

const HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  ACCOUNT_LOCKED: 423,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly httpStatus: number;
  readonly fields?: Record<string, string>;

  constructor(code: ErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.httpStatus = HTTP_STATUS[code];
    this.fields = fields;
  }

  static validation(message: string, fields?: Record<string, string>): AppError {
    return new AppError("VALIDATION_ERROR", message, fields);
  }
  static unauthorized(message = "Authentication required"): AppError {
    return new AppError("UNAUTHORIZED", message);
  }
  static forbidden(message = "Permission denied"): AppError {
    return new AppError("FORBIDDEN", message);
  }
  static notFound(resource: string): AppError {
    return new AppError("NOT_FOUND", `${resource} not found`);
  }
  static conflict(message: string): AppError {
    return new AppError("CONFLICT", message);
  }

  /** Safe client-facing shape; never leaks stack traces or internals. */
  toJSON(): { code: ErrorCode; message: string; fields?: Record<string, string> } {
    return { code: this.code, message: this.message, fields: this.fields };
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
