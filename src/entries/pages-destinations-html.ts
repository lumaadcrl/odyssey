import destinations from "../../data/destinations.json";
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
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/map.js");
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/destinations.js");
}

void bootstrap();
