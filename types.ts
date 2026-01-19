
export type Language = 'ar' | 'en' | 'ru' | 'fr' | 'tr';

export interface TranslationStrings {
  title: string;
  subtitle: string;
  fullName: string;
  country: string;
  phone: string;
  email: string;
  hoursNeeded: string;
  preferredDays: string;
  selectCountry: string;
  uae: string;
  others: string;
  cost: string;
  total: string;
  bookNow: string;
  contactSupport: string;
  bookingSuccess: string;
  bookingSuccessDesc: string;
  copyDetails: string;
  sendEmail: string;
  morning: string;
  afternoon: string;
  evening: string;
  available: string;
  unavailable: string;
  fridayPrayer: string;
  closed: string;
  currencyAED: string;
  currencyUSD: string;
  perHour: string;
  step1: string;
  step2: string;
  step3: string;
  duration: string;
  oneMonth: string;
  threeMonths: string;
  sixMonths: string;
  discount: string;
  monthlyNote: string;
}

export interface BookingData {
  id: string;
  name: string;
  country: string;
  phone: string;
  email: string;
  hoursPerWeek: number;
  planMonths: number;
  slots: { day: string; time: string }[];
  totalCost: number;
  currency: 'AED' | 'USD';
  timestamp: number;
}
