import { randomInt } from 'node:crypto';

const BOOKING_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const BOOKING_CODE_LENGTH = 6;

/**
 * Menghasilkan kode booking unik berformat `WST-XXXXXX`.
 * Menggunakan alfabet tanpa karakter ambigu (0/O, 1/I) agar mudah dibaca pengunjung.
 */
export const generateBookingCode = (): string => {
  let suffix = '';
  for (let i = 0; i < BOOKING_CODE_LENGTH; i += 1) {
    suffix += BOOKING_CODE_ALPHABET[randomInt(BOOKING_CODE_ALPHABET.length)];
  }
  return `WST-${suffix}`;
};

export default generateBookingCode;
