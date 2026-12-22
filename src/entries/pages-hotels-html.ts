import destinations from "../../data/destinations.json";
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
  registerDestinations(destinations as unknown as Destination[]);
  registerHotels(hotels as unknown as Hotel[]);
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/hotels.js");
}

void bootstrap();
