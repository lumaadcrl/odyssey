export type DestinationCategory = "h" | "b" | "p" | "w" | "m" | "f";

export interface Destination {
  id: string;
  name: string;
  title: string;
  cats: DestinationCategory[];
  label: string;
  region: string;
  lat: number | null;
  lng: number | null;
  address: string;
  hours: string;
  fee: string;
  short: string;
  story: string;
  activities: string[];
  facilities: string[];
  how: string;
  tips: string[];
  im: string[] | null;
  wp?: string;
  k: string | null;
  note?: string;
}

export interface Hotel {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  price: number;
  rating: number;
  type: string;
  tags: string[];
  amenities: string[];
  description: string;
  photo: string;
  photoAlt: string;
  photoCredit: string;
  photoDate: string;
  photoSource: string;
  photoLicense: string;
  photoLicenseUrl: string;
  propertySource: string;
  propertySourceLabel: string;
}

export type BookingStatus = "active" | "cancelled";

export interface HotelBooking {
  id: string;
  hotelId: string;
  hotelName: string;
  hotelArea: string;
  checkin: string;
  checkout: string;
  guests: number;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  estimatedTotal: number;
  createdAt: string;
  status: BookingStatus;
  cancelledAt?: string;
}
