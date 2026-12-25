import { Injectable } from '@nestjs/common';
import NepaliDate from 'nepali-date-converter';

@Injectable()
export class DateService {
  toBs(date: Date): string {
    return new NepaliDate(date).format('YYYY-MM-DD');
  }

  formatBs(date: Date, format = 'YYYY-MM-DD'): string {
    return new NepaliDate(date).format(format);
  }

  fromBs(value: string): Date {
    return new NepaliDate(value).toJsDate();
  }

  getFiscalYear(date: Date): string {
    const bs = new NepaliDate(date);
    const year = bs.getYear();
    const month = bs.getMonth();
    return month >= 3 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
  }

  bsMonthRange(year: number, monthIndex: number): { start: Date; end: Date } {
    const start = new NepaliDate(year, monthIndex, 1).toJsDate();
    const next =
      monthIndex === 11
        ? new NepaliDate(year + 1, 0, 1).toJsDate()
        : new NepaliDate(year, monthIndex + 1, 1).toJsDate();
    const end = new Date(next.getTime() - 1);
    return { start, end };
  }
}
