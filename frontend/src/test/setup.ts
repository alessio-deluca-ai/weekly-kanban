import "@testing-library/jest-dom/vitest";

// jsdom has no matchMedia. Here nobody asks for less motion.
window.matchMedia = (query) => ({ matches: false, media: query }) as MediaQueryList;

// jsdom has no showModal. A browser test checks what it really does.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
