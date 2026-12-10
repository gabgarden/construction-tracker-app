export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly httpStatus: number = 400
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class DomainValidationError extends DomainError {
  constructor(message: string) {
    super('DOMAIN_VALIDATION_ERROR', message, 400);
  }
}

export class NotFoundError extends DomainError {
  constructor(entity: string, id: string) {
    super('NOT_FOUND', `${entity} with id '${id}' was not found.`, 404);
  }
}

export class ConcurrencyException extends DomainError {
  constructor(entity: string, id: string) {
    super(
      'CONCURRENCY_CONFLICT',
      `Concurrent modification detected on ${entity} '${id}'. Please reload and try again.`,
      409
    );
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message: string = 'Authentication required.') {
    super('UNAUTHORIZED', message, 401);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message: string = 'You do not have permission to perform this action.') {
    super('FORBIDDEN', message, 403);
  }
}
