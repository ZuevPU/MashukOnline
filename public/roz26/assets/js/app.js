/* Сборка программы · РОЗ · декабрь 2026
   Небольшой набор поведений: меню, табы дней, видео, лайтбокс, появление блоков. */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  /* --- Шапка: фон при прокрутке и мобильное меню --------------------------- */
  const header = $(".hdr");
  const burger = $(".hdr__burger");
  const nav = $(".hdr__nav");

  const onScroll = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  if (burger && nav) {
    nav.id = "nav-menu";
    const closeNav = () => {
      header.classList.remove("is-open");
      burger.setAttribute("aria-expanded", "false");
    };
    burger.addEventListener("click", () => {
      const open = !header.classList.contains("is-open");
      header.classList.toggle("is-open", open);
      burger.setAttribute("aria-expanded", String(open));
    });
    $$("a", nav).forEach((link) => link.addEventListener("click", closeNav));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeNav();
    });
    document.addEventListener("click", (event) => {
      if (!header.contains(event.target)) closeNav();
    });
  }

  /* --- Активный раздел в меню ---------------------------------------------- */
  const sections = $$("main section[id]");
  const navLinks = $$(".hdr__nav a");

  const markActive = () => {
    if (!sections.length) return;
    const line = window.scrollY + 150;
    let active = "";
    sections.forEach((section) => {
      if (section.offsetTop <= line) active = section.id;
    });
    navLinks.forEach((link) => {
      link.classList.toggle("is-active", link.getAttribute("href") === `#${active}`);
    });
  };
  markActive();
  window.addEventListener("scroll", markActive, { passive: true });

  /* --- Табы по дням -------------------------------------------------------- */
  const tabs = $$(".days__btn");
  const days = $$(".day");

  const selectDay = (index, focus = false) => {
    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active && focus) tab.focus();
    });
    days.forEach((day, i) => {
      day.hidden = i !== index;
      if (i === index) {
        day.querySelectorAll(".reveal").forEach((item) => item.classList.add("is-in"));
      }
    });
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectDay(index));
    tab.addEventListener("keydown", (event) => {
      if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      let next = index;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = tabs.length - 1;
      selectDay(next, true);
    });
  });

  /* --- Видео --------------------------------------------------------------- */
  const modal = $("#video-modal");
  const video = $("#promo-video");
  let lastFocused = null;

  const openVideo = () => {
    if (!modal) return;
    lastFocused = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (video) {
      video.currentTime = 0;
      const started = video.play();
      if (started && typeof started.catch === "function") started.catch(() => {});
      $(".modal__close", modal)?.focus();
    }
  };

  const closeVideo = () => {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = "";
    if (video) video.pause();
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  };

  $$("[data-video-open]").forEach((button) => button.addEventListener("click", openVideo));
  $$("[data-video-close]").forEach((button) => button.addEventListener("click", closeVideo));

  /* --- Лайтбокс ------------------------------------------------------------ */
  const lightbox = $("#lightbox");
  const lbImage = $("#lb-img");
  const lbCaption = $("#lb-caption");
  const lbCount = $("#lb-count");
  const shots = $$(".gallery__item");
  let current = 0;

  const showShot = (index) => {
    if (!shots.length || !lightbox) return;
    current = (index + shots.length) % shots.length;
    const shot = shots[current];
    const full = shot.dataset.full;
    const caption = shot.dataset.caption ?? "";
    const thumb = $("img", shot);
    lbImage.src = full;
    lbImage.alt = caption || thumb?.alt || "";
    lbCaption.textContent = caption;
    lbCount.textContent = `${current + 1} / ${shots.length}`;
  };

  const openLightbox = (index) => {
    if (!lightbox) return;
    lastFocused = document.activeElement;
    showShot(index);
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    $(".lb__close", lightbox)?.focus();
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = "";
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  };

  shots.forEach((shot, index) => shot.addEventListener("click", () => openLightbox(index)));
  $("[data-lb-close]")?.addEventListener("click", closeLightbox);
  $("[data-lb-prev]")?.addEventListener("click", () => showShot(current - 1));
  $("[data-lb-next]")?.addEventListener("click", () => showShot(current + 1));

  /* Клавиатура для обоих оверлеев */
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeVideo();
      closeLightbox();
    }
    if (lightbox && !lightbox.hidden) {
      if (event.key === "ArrowRight") showShot(current + 1);
      if (event.key === "ArrowLeft") showShot(current - 1);
    }
  });

  /* --- Появление блоков ----------------------------------------------------
     Проверяем положение блоков при прокрутке и изменении окна: так ни один
     блок не остаётся скрытым, даже если страницу открыли сразу с якорем. */
  const revealItems = $$(".reveal");
  let revealing = false;

  const revealInView = () => {
    revealing = false;
    if (!revealItems.length) return;
    const limit = window.innerHeight * 0.94;
    revealItems.forEach((item) => {
      if (item.classList.contains("is-in")) return;
      const rect = item.getBoundingClientRect();
      if (rect.top < limit && rect.bottom > -40) item.classList.add("is-in");
    });
  };

  const requestReveal = () => {
    if (revealing) return;
    revealing = true;
    requestAnimationFrame(revealInView);
  };

  revealInView();
  window.addEventListener("scroll", requestReveal, { passive: true });
  window.addEventListener("resize", requestReveal);
  window.addEventListener("load", requestReveal);
  setTimeout(revealInView, 600);
  setTimeout(revealInView, 1800);
})();
