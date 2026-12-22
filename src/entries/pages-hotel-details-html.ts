import hotels from "../../data/hotels.json";
import type { Destination, Hotel } from "../types/domain";
import { registerDestinations, registerHotels } from "../services/catalog";
import "../styles/tailwind.css";

async function bootstrap(): Promise<void> {
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/main.js");
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/navigation.js");
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/config.js");
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/utils.js");
  registerHotels(hotels as unknown as Hotel[]);
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/hotel-bookings.js");
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/hotel-details.js");
}

void bootstrap();
