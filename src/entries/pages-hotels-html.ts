import destinations from "../../data/destinations.json";
import hotels from "../../data/hotels.json";
import type { Destination, Hotel } from "../types/domain";
import { registerDestinations, registerHotels } from "../services/catalog";
import "../styles/tailwind.css";

async function bootstrap(): Promise<void> {
  await import("../../js/main.js");
  await import("../../js/navigation.js");
  await import("../../js/config.js");
  await import("../../js/utils.js");
  registerDestinations(destinations as unknown as Destination[]);
  registerHotels(hotels as unknown as Hotel[]);
  await import("../../js/hotels.js");
}

void bootstrap();
