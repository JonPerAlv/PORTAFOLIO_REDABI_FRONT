import { Inject } from "@angular/core";
import { MAT_DATE_LOCALE } from "@angular/material/core";
import { DateAdapter } from "@angular/material/core";

export class DatepickerLocaleExample {
  constructor(
    private adapter: DateAdapter<any>,
    @Inject(MAT_DATE_LOCALE) private locale: string,
  ) {}

  spanish() {
    this.locale = 'es-ES';
    this.adapter.setLocale(this.locale);
  }

}
