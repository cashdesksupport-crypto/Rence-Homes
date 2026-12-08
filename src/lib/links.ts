export const digits = (value: string | null | undefined) => String(value ?? '').replace(/\D/g, '');

export const waLink = (number: string | null | undefined, text = 'Hello Rence Homes') => {
  let d = digits(number);
  if (d.startsWith('0')) d = `254${d.slice(1)}`;
  if (d.startsWith('7') || d.startsWith('1')) d = `254${d}`;
  return `https://wa.me/${d || '254700288825'}?text=${encodeURIComponent(text)}`;
};

export const telLink = (phone: string | null | undefined) => `tel:${digits(phone) || ''}`;

export const mailLink = (email: string | null | undefined, subject?: string) =>
  `mailto:${email ?? ''}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;

export const mapsLink = (lat: number | null | undefined, lng: number | null | undefined, mapLink?: string | null) => {
  if (mapLink) return mapLink;
  if (lat != null && lng != null) return `https://www.google.com/maps?q=${lat},${lng}`;
  return null;
};

export const directionsLink = (lat: number | null | undefined, lng: number | null | undefined) =>
  lat != null && lng != null ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : null;

export const enquiryMessage = (title: string, url?: string, extra?: string) => {
  const lines = [`Hello Rence Homes, I am interested in "${title}".`];
  if (url) lines.push(`Listing: ${url}`);
  if (extra) lines.push(extra);
  return lines.join('\n');
};
