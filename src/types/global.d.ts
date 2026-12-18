import type { Destination, Hotel } from "./domain";

declare global {
  interface Window {
    DESTINATIONS?: Destination[];
    HOTELS?: Hotel[];
    ODYSSEY_CONFIG?: {
      googleMapsApiKey: string;
      mapCenter: { lat: number; lng: number };
      mapZoom: number;
      pageSize: number;
      preview: boolean;
    };
    Odyssey?: Record<string, unknown> & {
      root?: string;
      esc?: (value: unknown) => string;
      query?: () => URLSearchParams;
      hotelBookings?: unknown;
    };
  }
}

export {};
