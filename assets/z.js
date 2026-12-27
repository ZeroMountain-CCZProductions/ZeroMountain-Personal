/* ZeroMountain personal pages — shared lightbox for the摄影 and 自设 galleries.
   No dependencies; the pages remain readable without JavaScript. */
(function () {
  "use strict";

  var data = window.Z_DATA || { photos: [], persona: [] };
  var sets = { photo: data.photos || [], persona: data.persona || [] };

  function toArray(list) {
    return Array.prototype.slice.call(list);
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  var lightbox = document.getElementById("lightbox");

  if (lightbox) {
    var lightboxImage = document.getElementById("lightboxImage");
    var lightboxCount = document.getElementById("lightboxCount");
    var lightboxKicker = document.getElementById("lightboxKicker");
    var lightboxClose = document.getElementById("lightboxClose");
    var lightboxPrev = document.getElementById("lightboxPrev");
    var lightboxNext = document.getElementById("lightboxNext");
    var lightboxStage = lightbox.querySelector(".lightbox-stage");
    var lightboxBackdrop = lightbox.querySelector("[data-lightbox-close]");
    var backgroundEls = toArray(document.querySelectorAll(".site-header, main, .site-footer, #mobileMenu"));
    var currentKind = "photo";
    var currentIndex = 0;
    var lastFocused = null;

    function renderLightbox(kind, index) {
      var items = sets[kind] || [];
      if (!items.length) return;
      currentKind = kind;
      currentIndex = (index + items.length) % items.length;
      var item = items[currentIndex];
      lightboxImage.src = item.large;
      lightboxImage.alt = item.alt || "";
      lightboxKicker.textContent = kind === "photo" ? "摄影" : "自设";
      lightboxCount.textContent = pad2(currentIndex + 1) + " / " + pad2(items.length);
      var prev = items[(currentIndex - 1 + items.length) % items.length];
      var next = items[(currentIndex + 1) % items.length];
      [prev, next].forEach(function (neighbor) {
        if (neighbor && neighbor.large) {
          var preload = new Image();
          preload.src = neighbor.large;
        }
      });
    }

    function openLightbox(kind, index, trigger) {
      lastFocused = trigger || document.activeElement;
      backgroundEls.forEach(function (el) { el.inert = true; });
      document.body.classList.add("lightbox-open");
      lightbox.hidden = false;
      renderLightbox(kind, index);
      window.requestAnimationFrame(function () {
        lightboxClose.focus({ preventScroll: true });
      });
    }

    function closeLightbox() {
      if (lightbox.hidden) return;
      lightbox.hidden = true;
      document.body.classList.remove("lightbox-open");
      backgroundEls.forEach(function (el) { el.inert = false; });
      if (lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus({ preventScroll: true });
      }
    }

    function stepLightbox(delta) {
      var items = sets[currentKind] || [];
      if (!items.length) return;
      renderLightbox(currentKind, currentIndex + delta);
    }

    toArray(document.querySelectorAll("[data-photo]")).forEach(function (button) {
      button.addEventListener("click", function () {
        openLightbox("photo", parseInt(button.getAttribute("data-photo"), 10) || 0, button);
      });
    });

    toArray(document.querySelectorAll("[data-persona]")).forEach(function (button) {
      button.addEventListener("click", function () {
        openLightbox("persona", parseInt(button.getAttribute("data-persona"), 10) || 0, button);
      });
    });

    lightboxClose.addEventListener("click", closeLightbox);
    if (lightboxBackdrop) lightboxBackdrop.addEventListener("click", closeLightbox);
    lightboxPrev.addEventListener("click", function () { stepLightbox(-1); });
    lightboxNext.addEventListener("click", function () { stepLightbox(1); });
    if (lightboxStage) {
      lightboxStage.addEventListener("click", function (event) {
        if (event.target === lightboxStage) closeLightbox();
      });
    }

    document.addEventListener("keydown", function (event) {
      if (lightbox.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepLightbox(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepLightbox(1);
      } else if (event.key === "Tab") {
        var focusable = [lightboxClose, lightboxPrev, lightboxNext];
        var current = focusable.indexOf(document.activeElement);
        if (current === -1) {
          event.preventDefault();
          focusable[0].focus();
        } else if (event.shiftKey && current === 0) {
          event.preventDefault();
          focusable[focusable.length - 1].focus();
        } else if (!event.shiftKey && current === focusable.length - 1) {
          event.preventDefault();
          focusable[0].focus();
        }
      }
    });
  }
})();
