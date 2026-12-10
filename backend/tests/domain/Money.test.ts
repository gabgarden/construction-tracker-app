import { describe, expect, it } from 'vitest';
import { Money } from '../../src/domain/shared/Money.js';
import { DomainValidationError } from '../../src/domain/shared/DomainError.js';

describe('Money Value Object', () => {
  it('should create from decimal and convert back accurately without float drift', () => {
    const m = Money.fromDecimal(19.99);
    expect(m.cents).toBe(1999);
    expect(m.toDecimal()).toBe(19.99);
  });

  it('should add and multiply rounding to nearest cent', () => {
    const a = Money.fromDecimal(10.5);
    const b = Money.fromDecimal(2.25);
    expect(a.add(b).toDecimal()).toBe(12.75);
    expect(a.multiply(3).toDecimal()).toBe(31.5);
    expect(Money.fromDecimal(10).multiply(1.155).cents).toBe(1155);
  });

  it('should reject negative or non-integer cents', () => {
    expect(() => Money.fromCents(-1)).toThrow(DomainValidationError);
    expect(() => Money.fromCents(10.5)).toThrow(DomainValidationError);
    expect(() => Money.fromDecimal(NaN)).toThrow(DomainValidationError);
    expect(() => Money.zero().multiply(-1)).toThrow(DomainValidationError);
  });
});
