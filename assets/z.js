/* ZeroMountain personal page — gallery filter, shared lightbox, nav spy
   No dependencies. Degrades to a fully readable static page without JS. */
(function () {
  "use strict";

  var data = window.Z_DATA || { photos: [], persona: [] };
  var photos = data.photos || [];
  var persona = data.persona || [];

  function toArray(list) {
    return Array.prototype.slice.call(list);
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  /* ---------------------------------------------------------------------
     1. Photography filter tabs
     --------------------------------------------------------------------- */
  var filterButtons = toArray(document.querySelectorAll(".z-filter"));
  var photoButtons = toArray(document.querySelectorAll(".z-photo"));
  var photoStatus = document.getElementById("photoStatus");

  function applyFilter(key, label) {
    var shown = 0;
    photoButtons.forEach(function (button) {
      var visible = key === "all" || button.getAttribute("data-cat") === key;
      button.hidden = !visible;
      if (visible) shown += 1;
    });
    filterButtons.forEach(function (button) {
      var active = button.getAttribute("data-filter") === key;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    if (photoStatus) {
      photoStatus.textContent = key === "all"
        ? "已显示全部 " + shown + " 张照片"
        : "已筛选「" + label + "」，共 " + shown + " 张照片";
    }
  }

  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      applyFilter(button.getAttribute("data-filter") || "all", button.childNodes[0].textContent.trim());
    });
  });

  /* ---------------------------------------------------------------------
     2. Shared lightbox for both the photography and persona galleries
     --------------------------------------------------------------------- */
  var lightbox = document.getElementById("lightbox");
  if (lightbox) {
    var lightboxImage = document.getElementById("lightboxImage");
    var lightboxTitle = document.getElementById("lightboxTitle");
    var lightboxMeta = document.getElementById("lightboxMeta");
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

    var sets = { photo: photos, persona: persona };

    function renderLightbox(kind, index) {
      var items = sets[kind] || [];
      if (!items.length) return;
      currentKind = kind;
      currentIndex = (index + items.length) % items.length;
      var item = items[currentIndex];
      lightboxImage.src = item.large;
      lightboxImage.alt = item.alt || "";
      if (kind === "photo") {
        lightboxKicker.textContent = "FIELD NOTES / 摄影集";
        lightboxTitle.textContent = "《" + item.title + "》";
        lightboxMeta.textContent = item.cat + (item.date ? " · " + item.date : "");
      } else {
        lightboxKicker.textContent = "THE OTHER ME / 自设影像";
        lightboxTitle.textContent = item.title;
        lightboxMeta.textContent = (currentIndex < 2 ? "设定图" : "自设影像") + " · " + item.id + " / " + pad2(items.length);
      }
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

    photoButtons.forEach(function (button) {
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

  /* ---------------------------------------------------------------------
     3. Desktop nav: highlight the section currently in view
     --------------------------------------------------------------------- */
  var navLinks = toArray(document.querySelectorAll(".desktop-nav .nav-link"));
  var sectionIds = ["about", "photography", "persona"];
  var navSections = sectionIds.map(function (id) { return document.getElementById(id); }).filter(Boolean);

  if (navLinks.length && navSections.length) {
    var spyTicking = false;

    function updateNavSpy() {
      spyTicking = false;
      var marker = window.innerHeight * 0.45;
      var activeId = "";
      navSections.forEach(function (section) {
        var rect = section.getBoundingClientRect();
        if (rect.top <= marker && rect.bottom > marker) activeId = section.id;
      });
      navLinks.forEach(function (link) {
        link.classList.toggle("is-active", link.getAttribute("href") === "#" + activeId);
      });
    }

    function requestNavSpy() {
      if (spyTicking) return;
      spyTicking = true;
      window.requestAnimationFrame(updateNavSpy);
    }

    window.addEventListener("scroll", requestNavSpy, { passive: true });
    window.addEventListener("resize", requestNavSpy);
    updateNavSpy();
  }
})();
