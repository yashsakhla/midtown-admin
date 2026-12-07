import { addDays } from './format';

/** The hotel day starts at this time (24h, HH:MM). An earlier arrival is charged as the previous night. */
export const HOTEL_DAY_START = '08:00';

/** The date whose night an arrival belongs to: 22nd at 01:00 -> 21st. */
export const hotelDate = (date, time) => (date && time && time < HOTEL_DAY_START ? addDays(date, -1) : date);

/** Check-out date for a number of nights, counted from the hotel day of arrival. */
export const checkOutFor = (date, time, nights) => addDays(hotelDate(date, time), Number(nights) || 1);

/** Nights charged between arrival and the check-out date (at least one). */
export const stayNights = (date, time, checkOut) =>
  Math.max(1, Math.round((new Date(checkOut) - new Date(hotelDate(date, time))) / 86400000) || 1);
