import * as fc from 'fast-check';
import { Decimal } from '@prisma/client/runtime/library';
import { MoneyService } from './money.service';

describe('MoneyService', () => {
  const money = new MoneyService();

  it('rounds 0.005 half up', () => {
    expect(money.round(new Decimal('0.005')).toFixed(2)).toBe('0.01');
  });

  it('calculates 13 percent tax with fixed Decimal inputs', () => {
    const result = money.calculate([{ quantity: 1, unitPrice: '100.00' }], '10.00', '13.00');
    expect(result.subtotal.toFixed(2)).toBe('100.00');
    expect(result.tax.toFixed(2)).toBe('11.70');
    expect(result.total.toFixed(2)).toBe('101.70');
  });

  it('preserves total and no-negative invariants for random lines', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            quantity: fc.integer({ min: 1, max: 10 }),
            unitPrice: fc
              .integer({ min: 0, max: 100000 })
              .map((value) => new Decimal(value).dividedBy(100)),
          }),
          { minLength: 1, maxLength: 20 },
        ),
        fc.integer({ min: 0, max: 100000 }),
        fc.integer({ min: 0, max: 10000 }),
        (lines, subtotalPercent, taxHundredths) => {
          const subtotal = lines.reduce(
            (sum, line) => sum.plus(line.unitPrice.times(line.quantity)),
            new Decimal(0),
          );
          const discount = subtotal
            .times(subtotalPercent)
            .dividedBy(100000)
            .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
          const taxPercent = new Decimal(taxHundredths).dividedBy(100);
          const result = money.calculate(lines, discount, taxPercent);
          expect(result.total.gte(0)).toBe(true);
          expect(result.discount.lte(result.subtotal)).toBe(true);
          expect(result.total.toFixed(2)).toBe(
            result.subtotal.minus(result.discount).plus(result.tax).toFixed(2),
          );
        },
      ),
    );
  });
});
