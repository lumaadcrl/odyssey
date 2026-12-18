/* ODYSSEY - browser-local reservation management page. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var list = document.getElementById("hotel-reservation-list");
  var status = document.getElementById("hotel-reservation-status");

  function render() {
    try {
      O.hotelBookings.render(list);
    } catch (error) {
      list.innerHTML = '<li class="hotel-reservation-error">' + O.esc(error.message) + "</li>";
      status.setAttribute("role", "alert");
      status.textContent = "Reservations could not be loaded.";
    }
  }

  O.hotelBookings.bindCancel(list, function () {
    render();
    status.setAttribute("role", "status");
    status.textContent = "Reservation cancelled in this browser. The hotel was not notified.";
  }, function (error) {
    status.setAttribute("role", "alert");
    status.textContent = error.message;
  });
  window.addEventListener("storage", render);
  render();
})();
