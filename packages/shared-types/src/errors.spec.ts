import { describe, expect, it } from 'vitest';

import { AppError, httpStatusForCode, isAppError } from './errors.js';

describe('AppError', () => {
  it('exposes the stable code and its HTTP status mapping', () => {
    const error = new AppError('NOT_FOUND', { message: 'project not found' });
    expect(error.code).toBe('NOT_FOUND');
    expect(error.httpStatus).toBe(404);
    expect(httpStatusForCode('GITHUB_RATE_LIMITED')).toBe(429);
  });

  it('carries structured details and cause without leaking them into the message', () => {
    const error = new AppError('VALIDATION_FAILED', {
      details: { field: 'name' },
      cause: new Error('inner'),
    });
    expect(error.message).toBe('VALIDATION_FAILED');
    expect(error.details).toEqual({ field: 'name' });
    expect(error.cause).toBeInstanceOf(Error);
  });

  it('narrows unknown values via isAppError', () => {
    expect(isAppError(new AppError('INTERNAL_ERROR'))).toBe(true);
    expect(isAppError(new Error('plain'))).toBe(false);
    expect(isAppError('nope')).toBe(false);
  });
});
