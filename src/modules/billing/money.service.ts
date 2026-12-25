import { Injectable } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';

export interface InvoiceLineInput {
  quantity: number;
  unitPrice: Decimal | string | number;
}

@Injectable()
export class MoneyService {
  round(value: Decimal): Decimal {
    return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  calculate(
    lines: InvoiceLineInput[],
    discountInput: Decimal | string | number = 0,
    taxPercentInput: Decimal | string | number = 0,
  ): { subtotal: Decimal; discount: Decimal; taxable: Decimal; tax: Decimal; total: Decimal } {
    const subtotal = this.round(
      lines.reduce(
        (sum, line) => sum.plus(new Decimal(line.unitPrice).times(new Decimal(line.quantity))),
        new Decimal(0),
      ),
    );
    const discount = this.round(new Decimal(discountInput));
    if (discount.gt(subtotal)) throw new Error('DISCOUNT_EXCEEDS_SUBTOTAL');
    const taxable = this.round(subtotal.minus(discount));
    const taxPercent = this.round(new Decimal(taxPercentInput));
    const tax = this.round(taxable.times(taxPercent).dividedBy(100));
    const total = this.round(taxable.plus(tax));
    return { subtotal, discount, taxable, tax, total };
  }
}
