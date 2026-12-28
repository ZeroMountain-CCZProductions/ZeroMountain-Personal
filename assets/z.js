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

  function addSwipe(el, onSwipe) {
    if (!el) return;
    var startX = 0;
    var startY = 0;
    var tracking = false;

    el.addEventListener("touchstart", function (event) {
      if (event.touches.length !== 1) {
        tracking = false;
        return;
      }
      tracking = true;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
    }, { passive: true });

    el.addEventListener("touchend", function (event) {
      if (!tracking || !event.changedTouches.length) return;
      tracking = false;
      var dx = event.changedTouches[0].clientX - startX;
      var dy = event.changedTouches[0].clientY - startY;
      if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        onSwipe(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    el.addEventListener("touchcancel", function () {
      tracking = false;
    }, { passive: true });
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
      addSwipe(lightboxStage, function (direction) {
        stepLightbox(direction);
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
     3. 生平 · 五段引文的自动轮播（与主站「两句信条」同一套节奏）
     --------------------------------------------------------------------- */
  var quoteRotator = document.getElementById("quoteRotator");

  if (quoteRotator) {
    var quoteSlides = toArray(quoteRotator.querySelectorAll(".z-quote-slide"));
    var quoteTabs = toArray(quoteRotator.querySelectorAll(".z-quote-tab"));
    var quoteCurrent = document.getElementById("zQuoteCurrent");
    var quotePause = document.getElementById("zQuotePause");
    var quoteProgressWrap = document.getElementById("zQuoteProgressWrap");
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var quoteIndex = 0;
    var quotePaused = reduceMotion.matches;
    var quoteTimer = null;
    var QUOTE_DURATION = 5800;

    function quoteUpdatePauseUi() {
      if (!quotePause) return;
      quotePause.setAttribute("aria-pressed", quotePaused ? "true" : "false");
      var label = quotePause.querySelector(".z-quote-pause-label");
      if (label) label.textContent = quotePaused ? "继续" : "暂停";
      if (reduceMotion.matches) {
        quotePause.hidden = true;
        if (quoteProgressWrap) quoteProgressWrap.hidden = true;
      }
    }

    function quoteRestartProgress() {
      if (!quoteProgressWrap) return;
      if (reduceMotion.matches) {
        quoteProgressWrap.hidden = true;
        return;
      }
      quoteProgressWrap.hidden = false;
      quoteProgressWrap.classList.remove("is-running", "is-paused");
      void quoteProgressWrap.offsetWidth;
      quoteProgressWrap.classList.add("is-running");
      if (quotePaused) quoteProgressWrap.classList.add("is-paused");
    }

    function quoteSchedule() {
      window.clearTimeout(quoteTimer);
      if (quotePaused) return;
      quoteTimer = window.setTimeout(function () {
        quoteGo((quoteIndex + 1) % quoteSlides.length);
      }, QUOTE_DURATION);
    }

    function quoteGo(nextIndex) {
      if (!quoteSlides.length) return;
      quoteIndex = (nextIndex + quoteSlides.length) % quoteSlides.length;
      quoteRotator.setAttribute("data-active", String(quoteIndex));
      quoteSlides.forEach(function (slide, index) {
        var active = index === quoteIndex;
        slide.classList.toggle("is-active", active);
        slide.setAttribute("aria-hidden", active ? "false" : "true");
      });
      quoteTabs.forEach(function (tab, index) {
        var active = index === quoteIndex;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tab.setAttribute("tabindex", active ? "0" : "-1");
      });
      if (quoteCurrent) quoteCurrent.textContent = pad2(quoteIndex + 1);
      quoteRestartProgress();
      quoteSchedule();
    }

    quoteTabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        quoteGo(index);
      });
      tab.addEventListener("keydown", function (event) {
        var next = null;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % quoteTabs.length;
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + quoteTabs.length) % quoteTabs.length;
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = quoteTabs.length - 1;
        if (next !== null) {
          event.preventDefault();
          quoteGo(next);
          quoteTabs[next].focus();
        }
      });
    });

    var quoteStage = quoteRotator.querySelector(".z-quote-stage");
    addSwipe(quoteStage, function (direction) {
      quoteGo(quoteIndex + direction);
    });

    if (quotePause) {
      quotePause.addEventListener("click", function () {
        if (reduceMotion.matches) return;
        quotePaused = !quotePaused;
        quoteUpdatePauseUi();
        if (quotePaused) {
          window.clearTimeout(quoteTimer);
          if (quoteProgressWrap) quoteProgressWrap.classList.add("is-paused");
        } else {
          quoteRestartProgress();
          quoteSchedule();
        }
      });
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        window.clearTimeout(quoteTimer);
      } else if (!quotePaused) {
        quoteSchedule();
      }
    });

    quoteUpdatePauseUi();
    quoteGo(0);
  }

  /* ---------------------------------------------------------------------
     4. 自设 · 3D 模型按需加载（接近「自设」时才下载 three-vrm 与模型）
     --------------------------------------------------------------------- */
  var vrmRoot = document.getElementById("zVrm");

  if (vrmRoot) {
    var vrmScriptStarted = false;
    var startVrmViewer = function () {
      if (vrmScriptStarted) return;
      vrmScriptStarted = true;
      var script = document.createElement("script");
      script.src = "assets/z-vrm-viewer.js";
      script.async = true;
      script.onerror = function () {
        vrmRoot.classList.add("is-fallback");
        var poster = document.getElementById("zVrmPoster");
        if (poster) poster.alt = "ZeroMountain 的自设 3D 模型";
      };
      document.body.appendChild(script);
    };

    if ("IntersectionObserver" in window) {
      var vrmWatcher = new IntersectionObserver(function (entries) {
        if (entries.some(function (entry) { return entry.isIntersecting; })) {
          vrmWatcher.disconnect();
          startVrmViewer();
        }
      }, { rootMargin: "1000px 0px" });
      vrmWatcher.observe(vrmRoot);
    } else {
      startVrmViewer();
    }

    window.setTimeout(startVrmViewer, 5000);
  }
})();
