import "../styles/tailwind.css";

async function bootstrap(): Promise<void> {
  await import("../../js/main.js");
  await import("../../js/navigation.js");
  await import("../../js/config.js");
  await import("../../js/utils.js");
  await import("../../js/hotel-bookings.js");
  await import("../../js/reservations.js");
}

void bootstrap();
