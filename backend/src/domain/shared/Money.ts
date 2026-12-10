import { DomainValidationError } from './DomainError.js';

/**
 * Immutable Value Object representing monetary values in integer cents
 * to eliminate floating-point arithmetic inaccuracies.
 */
export class Money {
  private constructor(public readonly cents: number) {
    if (!Number.isInteger(cents)) {
      throw new DomainValidationError('Money cents must be an integer.');
    }
    if (cents < 0) {
      throw new DomainValidationError('Money cannot be negative.');
    }
  }

  static zero(): Money {
    return new Money(0);
  }

  static fromCents(cents: number): Money {
    return new Money(cents);
  }

  static fromDecimal(amount: number): Money {
    if (!Number.isFinite(amount)) {
      throw new DomainValidationError('Money amount must be a finite number.');
    }
    return new Money(Math.round(amount * 100));
  }

  add(other: Money): Money {
    return new Money(this.cents + other.cents);
  }

  multiply(factor: number): Money {
    if (!Number.isFinite(factor) || factor < 0) {
      throw new DomainValidationError('Multiplication factor must be a non-negative finite number.');
    }
    return new Money(Math.round(this.cents * factor));
  }

  toDecimal(): number {
    return this.cents / 100;
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }
}
