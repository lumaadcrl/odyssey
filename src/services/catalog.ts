import type { Destination, Hotel } from "../types/domain";

/** Registers JSON catalog data for the existing page scripts. */
export function registerDestinations(items: Destination[]): void {
  window.DESTINATIONS = items;
}

/** Registers JSON hotel data for the existing page scripts. */
export function registerHotels(items: Hotel[]): void {
  window.HOTELS = items;
}
