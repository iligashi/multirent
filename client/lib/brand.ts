/**
 * The storefront's name and contact details, in one place. The name is the platform's until the
 * API serves each company's own branding (docs/multirent-redesign.md); the contact details are
 * the store's, unchanged.
 */
export const storefrontBrand = {
  name: 'MultiRent',
  tagline: 'Car rental, simply booked',
  phone: '+383 44 123 456',
  phoneHref: 'tel:+38344123456',
  whatsappHref: 'https://wa.me/38344123456',
  email: 'info@nexorarentacar.com',
  address: 'Rruga Adem Jashari, Drenas, Kosovo',
  hours: [
    { days: 'Mon–Fri', time: '08:00 – 20:00' },
    { days: 'Saturday', time: '09:00 – 18:00' },
    { days: 'Sunday', time: '10:00 – 16:00' },
  ],
} as const;
