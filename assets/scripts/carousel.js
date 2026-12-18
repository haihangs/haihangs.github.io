for (const carousel of document.querySelectorAll(".carousel")) {
  const track = carousel.querySelector(".track");
  const slides = [...track.children];
  const dots = [...carousel.querySelectorAll(".dot")];
  const caption = carousel.querySelector(".caption");
  let current = 0;

  function show(index) {
    current = (index + slides.length) % slides.length;
    track.style.transform = `translateX(-${current * 100}%)`;
    slides.forEach((slide, position) => {
      const active = position === current;
      slide.inert = !active;
      slide.setAttribute("aria-hidden", String(!active));
      dots[position].setAttribute("aria-pressed", String(active));
    });
    if (caption) caption.textContent = dots[current].getAttribute("aria-label");
  }

  dots.forEach((dot, index) => dot.addEventListener("click", () => show(index)));
  carousel.querySelector(".previous")?.addEventListener("click", () => show(current - 1));
  carousel.querySelector(".next")?.addEventListener("click", () => show(current + 1));
  carousel.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") show(0);
    if (event.key === "End") show(slides.length - 1);
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
    dots[current].focus({ preventScroll: true });
  });
}
