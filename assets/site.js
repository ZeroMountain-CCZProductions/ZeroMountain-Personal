/* EarthRise 昇寰 — site interactions
   No dependencies. Everything degrades gracefully. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var prefersReducedMotion = function () {
    return reduceMotion.matches;
  };

  /* ---------------------------------------------------------------------
     1. Reveal on scroll
     --------------------------------------------------------------------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if (revealEls.length) {
    if ("IntersectionObserver" in window && !prefersReducedMotion()) {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: "0px 0px -7% 0px" }
      );
      revealEls.forEach(function (el) {
        observer.observe(el);
      });
    } else {
      revealEls.forEach(function (el) {
        el.classList.add("is-visible");
      });
    }
  }

  /* ---------------------------------------------------------------------
     2. Header state, reading progress
     --------------------------------------------------------------------- */
  var header = document.getElementById("siteHeader");
  var progress = document.getElementById("scrollProgress");
  var ticking = false;

  function updateScrollUi() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset || 0;
    if (header) header.classList.toggle("is-scrolled", y > 24);
    if (progress) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progress.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    }
  }

  function requestScrollUpdate() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateScrollUi);
    }
  }

  updateScrollUi();
  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  window.addEventListener("resize", requestScrollUpdate);

  /* ---------------------------------------------------------------------
     3. Mobile menu
     --------------------------------------------------------------------- */
  var menuToggle = document.querySelector(".menu-toggle");
  var mobileMenu = document.getElementById("mobileMenu");
  var menuIsOpen = false;

  function setMenu(open, restoreFocus) {
    if (!menuToggle || !mobileMenu) return;
    menuIsOpen = open;
    document.body.classList.toggle("menu-open", open);
    menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    menuToggle.setAttribute("aria-label", open ? "关闭导航菜单" : "打开导航菜单");
    mobileMenu.setAttribute("aria-hidden", open ? "false" : "true");
    if (open) {
      var firstLink = mobileMenu.querySelector("a");
      if (firstLink) {
        // Visibility flips with the opening transition; wait a beat so the
        // link can actually receive focus in every browser.
        window.setTimeout(function () {
          if (menuIsOpen) firstLink.focus({ preventScroll: true });
        }, 60);
      }
    } else if (restoreFocus !== false) {
      menuToggle.focus({ preventScroll: true });
    }
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", function () {
      setMenu(!menuIsOpen);
    });

    mobileMenu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setMenu(false, false);
      });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menuIsOpen) {
        setMenu(false);
      }
      if (event.key !== "Tab" || !menuIsOpen) return;
      var focusable = Array.prototype.slice
        .call(mobileMenu.querySelectorAll("a[href], button:not([disabled])"))
        .filter(function (el) {
          return el.offsetParent !== null;
        });
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === menuToggle)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        menuToggle.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (menuIsOpen && window.innerWidth > 980) setMenu(false, false);
    });
  }

  /* ---------------------------------------------------------------------
     4. Hero pointer parallax (subtle, fine pointers only)
     --------------------------------------------------------------------- */
  var hero = document.querySelector(".home-hero");
  var lockup = hero ? hero.querySelector("[data-parallax]") : null;
  var finePointer = window.matchMedia("(pointer: fine)").matches;
  var parallaxFrame = null;

  if (hero && lockup && finePointer && !prefersReducedMotion()) {
    var strength = parseFloat(lockup.getAttribute("data-parallax")) || 0.035;
    hero.addEventListener("pointermove", function (event) {
      var rect = hero.getBoundingClientRect();
      var x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      var y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      if (parallaxFrame) window.cancelAnimationFrame(parallaxFrame);
      parallaxFrame = window.requestAnimationFrame(function () {
        lockup.style.transform =
          "translate3d(" +
          (x * 26 * strength * 10).toFixed(2) +
          "px," +
          (y * 20 * strength * 10).toFixed(2) +
          "px,0)";
      });
    });
    hero.addEventListener("pointerleave", function () {
      lockup.style.transform = "translate3d(0,0,0)";
    });
  }

  /* ---------------------------------------------------------------------
     5. Home — creed rotator
     --------------------------------------------------------------------- */
  var creedsStage = document.getElementById("creedsStage");
  if (creedsStage) {
    var creedSlides = Array.prototype.slice.call(creedsStage.querySelectorAll(".creed"));
    var creedTabs = Array.prototype.slice.call(document.querySelectorAll(".creed-tab"));
    var creedCurrent = document.getElementById("creedCurrent");
    var creedPause = document.getElementById("creedPause");
    var creedProgress = document.getElementById("creedProgress");
    var creedProgressWrap = creedProgress ? creedProgress.parentElement : null;
    var creedIndex = 0;
    var creedPaused = prefersReducedMotion();
    var creedTimer = null;
    var CREED_DURATION = 5800;

    function creedUpdatePauseUi() {
      if (!creedPause) return;
      creedPause.setAttribute("aria-pressed", creedPaused ? "true" : "false");
      var label = creedPause.querySelector(".pause-label");
      if (label) label.textContent = creedPaused ? "继续" : "暂停";
      if (prefersReducedMotion()) {
        creedPause.hidden = true;
        if (creedProgressWrap) creedProgressWrap.hidden = true;
      }
    }

    function creedRestartProgress() {
      if (!creedProgressWrap) return;
      if (prefersReducedMotion()) {
        creedProgressWrap.hidden = true;
        return;
      }
      creedProgressWrap.hidden = false;
      creedProgressWrap.classList.remove("is-running", "is-paused");
      // Force a reflow so the CSS animation restarts from zero.
      void creedProgressWrap.offsetWidth;
      creedProgressWrap.classList.add("is-running");
      if (creedPaused) creedProgressWrap.classList.add("is-paused");
    }

    function creedSchedule() {
      window.clearTimeout(creedTimer);
      if (creedPaused) return;
      creedTimer = window.setTimeout(function () {
        creedGo((creedIndex + 1) % creedSlides.length);
      }, CREED_DURATION);
    }

    function creedGo(nextIndex) {
      if (!creedSlides.length) return;
      creedIndex = (nextIndex + creedSlides.length) % creedSlides.length;
      creedsStage.setAttribute("data-active", String(creedIndex));
      creedSlides.forEach(function (slide, index) {
        var active = index === creedIndex;
        slide.classList.toggle("is-active", active);
        slide.setAttribute("aria-hidden", active ? "false" : "true");
      });
      creedTabs.forEach(function (tab, index) {
        var active = index === creedIndex;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tab.setAttribute("tabindex", active ? "0" : "-1");
      });
      if (creedCurrent) creedCurrent.textContent = creedIndex === 0 ? "01" : "02";
      creedRestartProgress();
      creedSchedule();
    }

    creedTabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        creedGo(index);
      });
      tab.addEventListener("keydown", function (event) {
        var next = null;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % creedTabs.length;
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + creedTabs.length) % creedTabs.length;
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = creedTabs.length - 1;
        if (next !== null) {
          event.preventDefault();
          creedGo(next);
          creedTabs[next].focus();
        }
      });
    });

    if (creedPause) {
      creedPause.addEventListener("click", function () {
        if (prefersReducedMotion()) return;
        creedPaused = !creedPaused;
        creedUpdatePauseUi();
        if (creedPaused) {
          window.clearTimeout(creedTimer);
          if (creedProgressWrap) {
            // Freeze the progress bar at its current position.
            creedProgressWrap.classList.add("is-paused");
          }
        } else {
          creedRestartProgress();
          creedSchedule();
        }
      });
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        window.clearTimeout(creedTimer);
      } else if (!creedPaused) {
        creedSchedule();
      }
    });

    creedUpdatePauseUi();
    creedGo(0);
  }

  /* ---------------------------------------------------------------------
     6. Works — feature explorer tabs
     --------------------------------------------------------------------- */
  var featureTabs = Array.prototype.slice.call(document.querySelectorAll(".feature-tab"));
  var featurePanels = Array.prototype.slice.call(document.querySelectorAll(".feature-panel"));

  function selectFeature(name) {
    featureTabs.forEach(function (tab) {
      var active = tab.getAttribute("data-feature") === name;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.setAttribute("tabindex", active ? "0" : "-1");
    });
    featurePanels.forEach(function (panel) {
      var active = panel.getAttribute("data-feature") === name;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    });
  }

  featureTabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () {
      selectFeature(tab.getAttribute("data-feature"));
    });
    tab.addEventListener("keydown", function (event) {
      var next = null;
      if (event.key === "ArrowRight") next = (index + 1) % featureTabs.length;
      if (event.key === "ArrowLeft") next = (index - 1 + featureTabs.length) % featureTabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = featureTabs.length - 1;
      if (next !== null) {
        event.preventDefault();
        var nextTab = featureTabs[next];
        selectFeature(nextTab.getAttribute("data-feature"));
        nextTab.focus();
        nextTab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
    });
  });

  /* ---------------------------------------------------------------------
     7. Works — campaign rail + lightbox
     --------------------------------------------------------------------- */
  var GALLERY = [
    { src: "assets/slides/01.webp", title: "封面" },
    { src: "assets/slides/02.webp", title: "首页 · 驾驶舱" },
    { src: "assets/slides/03.webp", title: "首页 · 实时数据" },
    { src: "assets/slides/04.webp", title: "抽卡分析" },
    { src: "assets/slides/05.webp", title: "博士生涯" },
    { src: "assets/slides/06.webp", title: "集成战略" },
    { src: "assets/slides/07.webp", title: "集成战略 · 战绩详情" },
    { src: "assets/slides/08.webp", title: "集成战略 · 历程回顾" },
    { src: "assets/slides/09.webp", title: "资讯与工具箱" },
    { src: "assets/slides/10.webp", title: "干员图鉴" },
    { src: "assets/slides/11.webp", title: "干员详情" },
    { src: "assets/slides/12.webp", title: "卫戍协议 · 战绩" },
    { src: "assets/slides/13.webp", title: "卫戍协议 · 规程" },
    { src: "assets/slides/14.webp", title: "卫戍协议 · 策略" },
    { src: "assets/slides/15.webp", title: "桌面与提醒" },
    { src: "assets/slides/16.webp", title: "更多功能" }
  ];

  var campaignRail = document.getElementById("campaignRail");
  var campaignCards = Array.prototype.slice.call(document.querySelectorAll(".campaign-card"));

  function railStep(direction) {
    if (!campaignRail) return;
    var card = campaignCards[0];
    var step = card ? card.getBoundingClientRect().width + 18 : campaignRail.clientWidth * 0.7;
    campaignRail.scrollBy({ left: step * direction, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  var galleryPrev = document.getElementById("galleryPrev");
  var galleryNext = document.getElementById("galleryNext");
  if (galleryPrev) galleryPrev.addEventListener("click", function () { railStep(-1); });
  if (galleryNext) galleryNext.addEventListener("click", function () { railStep(1); });

  var lightbox = document.getElementById("lightbox");
  if (lightbox && campaignCards.length) {
    var lightboxImage = document.getElementById("lightboxImage");
    var lightboxTitle = document.getElementById("lightboxTitle");
    var lightboxCount = document.getElementById("lightboxCount");
    var lightboxClose = document.getElementById("lightboxClose");
    var lightboxPrev = document.getElementById("lightboxPrev");
    var lightboxNext = document.getElementById("lightboxNext");
    var lightboxBackdrop = lightbox.querySelector("[data-lightbox-close]");
    var lightboxIndex = 0;
    var lastFocused = null;
    var backgroundEls = Array.prototype.slice.call(document.querySelectorAll("#siteHeader, #main, .site-footer"));

    function pad2(num) {
      return num < 10 ? "0" + num : String(num);
    }

    function renderLightbox(index) {
      lightboxIndex = (index + GALLERY.length) % GALLERY.length;
      var item = GALLERY[lightboxIndex];
      lightboxImage.src = item.src;
      lightboxImage.alt = "ArkSanity 宣传页 " + pad2(lightboxIndex + 1) + "：" + item.title;
      lightboxTitle.textContent = pad2(lightboxIndex + 1) + " — " + item.title;
      lightboxCount.textContent = pad2(lightboxIndex + 1) + " / " + pad2(GALLERY.length);
      // Warm the neighbours for snappier flipping.
      [lightboxIndex - 1, lightboxIndex + 1].forEach(function (neighbor) {
        var target = GALLERY[(neighbor + GALLERY.length) % GALLERY.length];
        var preload = new Image();
        preload.src = target.src;
      });
    }

    function openLightbox(index) {
      lastFocused = document.activeElement;
      backgroundEls.forEach(function (el) { el.inert = true; });
      document.body.classList.add("lightbox-open");
      lightbox.hidden = false;
      renderLightbox(index);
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

    campaignCards.forEach(function (card) {
      card.addEventListener("click", function () {
        openLightbox(parseInt(card.getAttribute("data-slide"), 10) || 0);
      });
    });

    lightboxClose.addEventListener("click", closeLightbox);
    if (lightboxBackdrop) lightboxBackdrop.addEventListener("click", closeLightbox);
    lightboxPrev.addEventListener("click", function () { renderLightbox(lightboxIndex - 1); });
    lightboxNext.addEventListener("click", function () { renderLightbox(lightboxIndex + 1); });

    document.addEventListener("keydown", function (event) {
      if (lightbox.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        renderLightbox(lightboxIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        renderLightbox(lightboxIndex + 1);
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

    // Click on the empty stage around the image (not on controls) closes the viewer.
    var lightboxStage = lightbox.querySelector(".lightbox-stage");
    if (lightboxStage) {
      lightboxStage.addEventListener("click", function (event) {
        if (event.target === lightboxStage) closeLightbox();
      });
    }
  }
})();
