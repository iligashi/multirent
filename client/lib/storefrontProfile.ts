/**
 * The company a storefront belongs to: its name, story and contact details, served by the API's
 * GET /api/v1/storefront (docs/adr/0025-storefront-profile.md in nexorarent-api) and set by the
 * company in Admin → Settings. The API checks every value; the helpers here check again before a
 * value becomes a link, so a bad setting can never turn into a `javascript:` URL.
 */
export interface StorefrontProfile {
  name: string;
  tagline: string | null;
  about: string | null;
  contact: {
    phone: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    whatsapp: string | null;
  };
  hours: { weekday: string | null; weekend: string | null };
  social: { facebook: string | null; instagram: string | null; tiktok: string | null };
}

/** Shown when the API cannot be reached: the platform's name and no company's contact details. */
export const fallbackProfile: StorefrontProfile = {
  name: 'MultiRent',
  tagline: null,
  about: null,
  contact: { phone: null, email: null, address: null, city: null, whatsapp: null },
  hours: { weekday: null, weekend: null },
  social: { facebook: null, instagram: null, tiktok: null },
};

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

const section = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

/** The API's response as a profile; anything missing or of the wrong type becomes null. */
export function toStorefrontProfile(data: unknown): StorefrontProfile {
  const body = section(data);
  const contact = section(body.contact);
  const hours = section(body.hours);
  const social = section(body.social);
  return {
    name: text(body.name) ?? fallbackProfile.name,
    tagline: text(body.tagline),
    about: text(body.about),
    contact: {
      phone: text(contact.phone),
      email: text(contact.email),
      address: text(contact.address),
      city: text(contact.city),
      whatsapp: text(contact.whatsapp),
    },
    hours: { weekday: text(hours.weekday), weekend: text(hours.weekend) },
    social: { facebook: text(social.facebook), instagram: text(social.instagram), tiktok: text(social.tiktok) },
  };
}

/** A `tel:` link from a phone number (digits and a leading +), or null. */
export function telHref(phone: string | null): string | null {
  const digits = phone?.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  return digits && /\d{6,}/.test(digits) ? `tel:${digits}` : null;
}

/** A WhatsApp chat link (8–15 digits), with an optional prefilled message, or null. */
export function whatsappHref(number: string | null, message?: string): string | null {
  const digits = number?.replace(/\D/g, '');
  if (!digits || digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

/** The URL if it is absolute `https:`; anything else is null. */
export function httpsUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

/** A Google Maps search link for an address. */
export const mapsHref = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

/** "Street, City", or whichever part is set. */
export const fullAddress = (profile: StorefrontProfile) =>
  [profile.contact.address, profile.contact.city].filter(Boolean).join(', ') || null;
