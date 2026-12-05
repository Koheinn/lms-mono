import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

type ErrorDetail = {
  field?: string;
  message: string;
};

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, code, message, details } = this.normalize(exception);

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json({
      error: {
        code,
        message,
        details,
      },
    });
  }

  private normalize(exception: unknown): {
    status: number;
    code: string;
    message: string;
    details: ErrorDetail[];
  } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        return {
          status,
          code: this.codeFromStatus(status),
          message: body,
          details: [],
        };
      }

      const payload = body as Record<string, unknown>;
      const messageValue = payload.message;

      if (Array.isArray(messageValue)) {
        return {
          status,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: messageValue.map((item) => ({
            message: String(item),
          })),
        };
      }

      const explicitCode =
        typeof payload.code === 'string' ? payload.code : undefined;

      return {
        status,
        code:
          explicitCode ??
          (typeof payload.error === 'string'
            ? this.toErrorCode(payload.error)
            : this.codeFromStatus(status)),
        message: typeof messageValue === 'string' ? messageValue : exception.message,
        details: Array.isArray(payload.details)
          ? (payload.details as ErrorDetail[])
          : [],
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      details: [],
    };
  }

  private codeFromStatus(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      default:
        return status >= 500 ? 'INTERNAL_ERROR' : 'HTTP_ERROR';
    }
  }

  private toErrorCode(value: string): string {
    return value
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'HTTP_ERROR';
  }
}
