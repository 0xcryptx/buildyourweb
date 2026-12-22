document.documentElement.classList.add("js");

document.addEventListener("DOMContentLoaded", () => {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const navBase = (() => {
    const path = window.location.pathname.replace(/\/index\.html$/i, "");
    const segments = path.split("/").filter(Boolean);
    const last = (segments[segments.length - 1] || "").toLowerCase();
    return ["services", "projects", "about", "contact"].includes(last) ? "../" : "./";
  })();

  /* ---------- Header: scrolled state ---------- */
  const header = document.querySelector(".site-header");
  const syncHeader = () => header?.classList.toggle("is-scrolled", window.scrollY > 8);
  syncHeader();
  window.addEventListener("scroll", syncHeader, { passive: true });

  /* ---------- Active nav link ---------- */
  const page = document.body.dataset.page;
  document.querySelectorAll("[data-page-link]").forEach((link) => {
    const isActive = link.dataset.pageLink === page;
    link.classList.toggle("active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
  });

  /* ---------- Mobile menu ---------- */
  const menuToggle = document.querySelector(".menu-toggle");
  let menuScroll = 0;
  const setMenu = (open) => {
    if (!menuToggle) return;
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.classList.toggle("nav-open", open);
    menuScroll = window.scrollY;
  };
  document.addEventListener("click", (e) => {
    if (document.body.classList.contains("nav-open") && !header?.contains(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      setMenu(false);
    }
  }, true);
  window.addEventListener("scroll", () => {
    if (document.body.classList.contains("nav-open") && Math.abs(window.scrollY - menuScroll) > 60) setMenu(false);
  }, { passive: true });
  menuToggle?.addEventListener("click", () => {
    setMenu(menuToggle.getAttribute("aria-expanded") !== "true");
  });
  document.querySelectorAll(".nav-links a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
      setMenu(false);
      menuToggle?.focus();
    }
  });
  window.matchMedia("(min-width: 861px)").addEventListener("change", (e) => {
    if (e.matches) setMenu(false);
  });

  /* ---------- Footer year ---------- */
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------- Reveal on scroll ---------- */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !prefersReducedMotion) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------- FAQ accordion ---------- */
  document.querySelectorAll(".faq-question").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = btn.closest(".faq-item");
      const isOpen = item.classList.contains("open");
      document.querySelectorAll(".faq-item.open").forEach((openItem) => {
        openItem.classList.remove("open");
        openItem.querySelector(".faq-question").setAttribute("aria-expanded", "false");
      });
      if (!isOpen) {
        item.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
      }
    });
  });

  // Keep the selected collection when returning from a project.
  const filters = [...document.querySelectorAll("[data-filter]")];
  const cards = [...document.querySelectorAll(".project-grid .project")];
  function filterWork(kind) {
    filters.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.filter === kind)));
    cards.forEach(card => {
      card.hidden = kind !== "all" && kind !== card.dataset.kind;
      if (!card.hidden) card.classList.add("is-visible");
    });
  }
  if (filters.length) {
    const bar = filters[0].parentElement;
    const slot = bar.parentElement;
    let dockAt;
    function syncDock() {
      slot.classList.toggle("docked", window.scrollY >= dockAt);
    }
    function measureDock() {
      slot.style.minHeight = "calc(var(--dock) + " + bar.offsetHeight + "px)";
      dockAt = slot.getBoundingClientRect().top + window.scrollY;
      syncDock();
    }
    measureDock();
    new ResizeObserver(measureDock).observe(document.querySelector(".page-hero"));
    window.addEventListener("resize", measureDock);
    window.addEventListener("scroll", syncDock, { passive: true });
    window.addEventListener("pageshow", measureDock);
    filterWork(history.state?.collection || new URLSearchParams(location.search).get("filter") || "all");
    filters.forEach(button => button.addEventListener("click", () => {
      const collection = button.dataset.filter;
      history.replaceState({...history.state, collection}, "");
      const update = () => {
        filterWork(collection);
        if (window.scrollY > dockAt) window.scrollTo({top:Math.ceil(dockAt), behavior:"instant"});
      };
      if (!prefersReducedMotion && document.startViewTransition) {
        const transition = document.startViewTransition(update);
        transition.ready.catch(() => { /* Navigation may interrupt this animation. */ });
      }
      else update();
    }));
  }

  const gallery = document.querySelector(".gallery");
  if (gallery) {
    const pictures = [...gallery.querySelectorAll("img")];
    const pager = document.querySelector(".pager");
    const viewer = document.createElement("dialog");
    viewer.className = "zoom-view";
    viewer.setAttribute("aria-label", "Project screenshots");
    viewer.innerHTML = `
      <button class="dismiss" aria-label="Close viewer" autofocus>×</button>
      <div class="lightbox"></div>
      <div class="controls">
        <button aria-label="Previous screenshot">Previous</button>
        <output></output>
        <button aria-label="Next screenshot">Next</button>
      </div>`;
    document.body.append(viewer);
    const lightbox = viewer.querySelector(".lightbox");
    const controls = viewer.querySelector(".controls");
    const single = pictures.length === 1;
    controls.hidden = single;

    function slider(root, buttons, images, fullscreen) {
      const track = document.createElement("div");
      track.className = "swiper-wrapper";
      images.forEach((original, i) => {
        const slide = document.createElement("div");
        slide.className = "swiper-slide";
        const img = fullscreen ? original.cloneNode() : original;
        img.loading = i < 2 || i === images.length-1 ? "eager" : "lazy";
        slide.append(img);
        track.append(slide);
      });
      root.append(track);
      root.classList.add("slides");
      const count = buttons?.querySelector("output");
      const swiper = new Swiper(root, {
        loop: !single, speed: prefersReducedMotion ? 0 : 300, threshold: 8,
        resistanceRatio: .85, preventInteractionOnTransition: true,
        allowTouchMove: !single, simulateTouch: false, a11y: { enabled: false },
        on: { realIndexChange(s) { if (count) count.value = (s.realIndex+1)+" / "+images.length; } }
      });
      if (count) count.value = "1 / "+images.length;
      const move = dir => dir < 0 ? swiper.slidePrev() : swiper.slideNext();
      buttons?.querySelectorAll("button").forEach((button,i) => button.onclick = () => move(i ? 1 : -1));
      (fullscreen ? viewer : root).addEventListener("keydown", event => {
        if (["ArrowLeft","ArrowRight"].includes(event.key)) {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      });
      return swiper;
    }

    if (window.Swiper) {
      const inline = slider(gallery, pager, pictures, false);
      let large, offset, openedAt;
      function openViewer() {
        if (viewer.open || !inline.allowClick) return;
        offset = window.scrollY;
        openedAt = performance.now();
        document.body.style.top = -offset+"px";
        document.body.classList.add("viewing");
        viewer.showModal();
        large ||= slider(lightbox, controls, pictures, true);
        large.update();
        large.slideToLoop(inline.realIndex, 0);
      }
      gallery.setAttribute("role", "button");
      gallery.setAttribute("aria-label", "Open full screen screenshots");
      gallery.addEventListener("click", openViewer);
      gallery.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openViewer();
        }
      });
      viewer.querySelector(".dismiss").onclick = () => viewer.close();
      viewer.onclick = event => {
        if (performance.now()-openedAt > 500 && !event.target.closest("button,img,output")) viewer.close();
      };
      viewer.addEventListener("close", () => {
        document.body.classList.remove("viewing");
        document.body.style.top = "";
        window.scrollTo({top:offset,behavior:"instant"});
        inline.slideToLoop(large.realIndex, 0);
        gallery.focus({preventScroll:true});
      });
    }
  }

  /* ---------- Home metrics ---------- */
  const animateTo = (el, to, format, duration = 900) => {
    if (prefersReducedMotion) {
      el.textContent = format(to);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      el.textContent = format(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const projectsEl = document.getElementById("projectsDeliveredMetric");
  if (projectsEl) {
    fetch(new URL(`${navBase}projects/`, window.location.href), { cache: "no-store" })
      .then((r) => (r.ok ? r.text() : ""))
      .then((html) => {
        if (!html) return;
        const doc = new DOMParser().parseFromString(html, "text/html");
        const n = doc.querySelectorAll(".project-grid .project").length;
        if (n > 0) animateTo(projectsEl, n, (v) => String(Math.round(v)));
      })
      .catch(() => {});
  }

  const satisfactionEl = document.getElementById("clientSatisfactionMetric");
  const ratingEl = document.getElementById("averageRatingMetric");
  const reviewCountEl = document.getElementById("reviewCountNote");
  if (satisfactionEl && ratingEl) {
    fetch(
      "https://script.google.com/macros/s/AKfycbw1GAY8Rl9U1eW7KW46zne8WBWP8KF1SryZ2wBu2TepBWUaW5RTLweKv3GCcIvYrA/exec",
      { headers: { Accept: "application/json" } }
    )
      .then((r) => {
        if (!r.ok) throw new Error("Metrics request failed");
        return r.json();
      })
      .then((data) => {
        const rating = String(data?.averageRating || "").trim();
        const satisfaction = String(data?.satisfactionPercent || "").trim();
        const reviews = Number(data?.reviewCount ?? data?.totalReviews);
        if (/^\d+(\.\d+)?\/5$/.test(rating)) {
          animateTo(ratingEl, Number(rating.replace("/5", "")), (v) => `${v.toFixed(1)}/5`);
        }
        if (/^\d+%$/.test(satisfaction)) {
          animateTo(satisfactionEl, Number(satisfaction.replace("%", "")), (v) => `${Math.round(v)}%`);
        }
        if (reviewCountEl && Number.isFinite(reviews) && reviews > 0) {
          reviewCountEl.hidden = false;
          reviewCountEl.textContent = `Based on ${reviews} client review${reviews === 1 ? "" : "s"}`;
        }
      })
      .catch(() => {});
  }

  const initContactMap = async () => {
    const mapEl = document.getElementById("contactMap");
    if (!mapEl) return;

    const renderIframeFallback = () => {
      mapEl.innerHTML = `
        <iframe
          src="https://maps.google.com/maps?hl=en&q=Dubai,%20UAE&z=10&output=embed"
          title="Dubai, UAE on Google Maps"
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade"
        ></iframe>
      `;
    };

    const MAPS_API_SRC =
      "https://maps.googleapis.com/maps/api/js?key=YOUR_GOOGLE_MAPS_API_KEY&v=beta&loading=async";

    /*
     * Touch phones: use embed only (no Maps JS / WebGL). Script is not loaded on phone (see below).
     */
    const prefersCoarsePointer = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    if (prefersCoarsePointer) {
      renderIframeFallback();
      return;
    }

    let mapsApiKey = "";
    try {
      mapsApiKey = new URL(MAPS_API_SRC).searchParams.get("key") || "";
    } catch {
      mapsApiKey = "";
    }
    const useMapsJsApi = Boolean(mapsApiKey && mapsApiKey !== "YOUR_GOOGLE_MAPS_API_KEY");
    if (!useMapsJsApi) {
      renderIframeFallback();
      return;
    }

    const loadGoogleMapsScript = () => {
      if (document.querySelector("script[data-byw-google-maps]")) {
        return Promise.resolve();
      }
      return new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = MAPS_API_SRC;
        s.async = true;
        s.dataset.bywGoogleMaps = "true";
        s.onload = () => resolve();
        s.onerror = () => reject(new Error("Google Maps script failed to load"));
        document.head.appendChild(s);
      });
    };

    const waitForMapsApi = async (maxWaitMs = 9000) => {
      const start = Date.now();
      while (Date.now() - start < maxWaitMs) {
        if (window.google?.maps?.importLibrary) return true;
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
      return false;
    };

    try {
      await loadGoogleMapsScript();
    } catch {
      renderIframeFallback();
      return;
    }

    const mapsReady = await waitForMapsApi();
    if (!mapsReady) {
      renderIframeFallback();
      return;
    }

    try {
      const { Map } = await google.maps.importLibrary("maps");
      const dubaiCenter = { lat: 25.2048, lng: 55.2708 };

      const map = new Map(mapEl, {
        center: dubaiCenter,
        zoom: 10,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        gestureHandling: "cooperative",
        colorScheme: google.maps.ColorScheme.DARK,
      });

      const triggerResize = () => {
        if (window.google?.maps?.event) {
          google.maps.event.trigger(map, "resize");
        }
      };
      requestAnimationFrame(triggerResize);
      window.setTimeout(triggerResize, 320);

      if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(() => triggerResize());
        ro.observe(mapEl);
      } else {
        window.addEventListener("resize", triggerResize, { passive: true });
      }

      // If Google returns its auth/error overlay, swap to reliable iframe view.
      window.setTimeout(() => {
        if (mapEl.querySelector(".gm-err-container, .gm-err-message")) {
          renderIframeFallback();
        }
      }, 1200);
    } catch (error) {
      renderIframeFallback();
    }
  };

  initContactMap();

  const contactForm = document.getElementById("contact-form");
  const status = document.getElementById("formStatus");
  const testToastBtn = document.getElementById("testToastBtn");
  const inquiryToast = document.getElementById("inquiryToast");
  const inquiryToastOverlay = document.getElementById("inquiryToastOverlay");
  const requiredFieldsMessage = "Please complete all required fields.";
  let inquiryToastTimer = null;
  const phoneInput = document.getElementById("phone-number");
  /** True after the user focuses the national-number field (not the country selector). Used to avoid red “required” styling when only the country changes. */
  let phoneDigitsFieldWasFocused = false;
  const submitButton = contactForm?.querySelector('button[type="submit"]');
  const isContactPhoneNarrowViewport = () =>
    window.matchMedia("(max-width: 980px)").matches;

  const intlTelUtilsCdn = "https://cdn.jsdelivr.net/npm/intl-tel-input@27.0.0/dist/js/utils.js";

  const phoneInputInstance =
    phoneInput && window.intlTelInput
      ? window.intlTelInput(phoneInput, {
          initialCountry: "ae",
          countryOrder: ["ae"],
          separateDialCode: true,
          nationalMode: true,
          loadUtils: () => import(intlTelUtilsCdn),
          autoPlaceholder: "aggressive",
          placeholderNumberType: "MOBILE",
          // Visible field: intl-tel-input applies libphonenumber AsYouTypeFormatter via utils.formatNumberAsYouType(full, iso2).
          formatAsYouType: true,
          // Blur / setNumber: national display from libphonenumber formatNumber(..., NATIONAL) for the selected region.
          formatOnDisplay: true,
          // Enforce max digit count for the selected country and block junk keys; works with formatAsYouType
          // so spacing matches national format from libphonenumber (updated with each intl-tel-input release).
          strictMode: true,
          // Match placeholderNumberType ("MOBILE"): valid complete numbers must be mobiles for that country.
          allowedNumberTypes: ["MOBILE"],
          // Visible search UI is hidden in our CSS; disabling search avoids focus moving to a hidden field.
          // Typing letters in the open dropdown still filters countries (library "hidden search" behaviour).
          countrySearch: false,
          // Mobile only: fullscreen popup is a poor fit for our inline dropdown layout.
          ...(isContactPhoneNarrowViewport() ? { useFullscreenPopup: false } : {}),
        })
      : null;
  const updatePhoneInputOffset = () => {
    if (!phoneInput) return;
    const itiWrap = phoneInput.closest(".iti");
    const selectedCountryEl = itiWrap?.querySelector(".iti__selected-country");
    if (!itiWrap || !selectedCountryEl) return;
    const offset = Math.ceil(selectedCountryEl.getBoundingClientRect().width) + 22;
    itiWrap.style.setProperty("--phone-input-offset", `${offset}px`);
  };
  const pinUaeToTop = () => {
    if (!phoneInput) return;
    const itiWrap = phoneInput.closest(".iti");
    const listEl = itiWrap?.querySelector(".iti__country-list");
    if (!listEl) return;

    const uaeEl = listEl.querySelector('.iti__country[data-country-code="ae"]');
    if (!uaeEl) return;

    const divider = listEl.querySelector(".iti__divider");
    if (divider) divider.remove();

    if (listEl.firstElementChild !== uaeEl) {
      listEl.insertBefore(uaeEl, listEl.firstChild);
    }
  };

  /**
   * With `countrySearch: false`, the dropdown does not auto-highlight the selected row on open.
   * Align highlight and aria-activedescendant to the current country and scroll it into view.
   */
  const syncItiDropdownHighlightToSelection = () => {
    if (!phoneInputInstance || !phoneInput) return;
    const iso2 = phoneInputInstance.getSelectedCountryData()?.iso2;
    const itiWrap = phoneInput.closest(".iti");
    const listEl = itiWrap?.querySelector(".iti__country-list");
    const selectedCountryBtn = itiWrap?.querySelector(".iti__selected-country");
    if (!iso2 || !listEl || !selectedCountryBtn) return;

    const target = listEl.querySelector(`.iti__country[data-country-code="${iso2}"]`);
    if (!target) return;

    listEl.querySelectorAll(".iti__country.iti__highlight").forEach((li) => {
      li.classList.remove("iti__highlight");
      li.setAttribute("aria-selected", "false");
    });

    target.classList.add("iti__highlight");
    target.setAttribute("aria-selected", "true");

    const activeId = target.getAttribute("id") || "";
    selectedCountryBtn.setAttribute("aria-activedescendant", activeId);

    target.scrollIntoView({ block: "nearest", behavior: "auto" });
  };

  /**
   * Re-run intl-tel-input’s input handler so it applies libphonenumber’s as-you-type formatting for the
   * currently selected region (utils.formatNumberAsYouType). Use after utils load or country change when
   * the field already contains digits (e.g. user typed before utils finished loading).
   */
  const dispatchPhoneInputToApplyLibFormat = () => {
    if (!phoneInput || !window.intlTelInput?.utils) return;
    if (!String(phoneInput.value || "").trim()) return;
    const ev =
      typeof InputEvent !== "undefined"
        ? new InputEvent("input", { bubbles: true })
        : new Event("input", { bubbles: true });
    phoneInput.dispatchEvent(ev);
  };

  /**
   * Complete valid numbers: normalize visible national formatting via setNumber(E164) → lib formatNumber.
   * Partial numbers: trigger as-you-type formatting only (no manual dial+digit concatenation for display).
   */
  const polishVisiblePhoneFromLib = () => {
    if (!phoneInput || !phoneInputInstance || !window.intlTelInput?.utils) return;
    const utils = window.intlTelInput.utils;
    const trimmed = String(phoneInput.value || "").trim();
    if (!trimmed) return;
    if (phoneInputInstance.isValidNumber() === true) {
      const e164 = phoneInputInstance.getNumber(utils.numberFormat.E164);
      if (e164) phoneInputInstance.setNumber(e164);
    } else {
      dispatchPhoneInputToApplyLibFormat();
    }
  };

  const refreshPhoneFieldErrorForPartial = () => {
    if (!phoneInput || !phoneInputInstance) return;
    const t = String(phoneInput.value || "").trim();
    if (!t) {
      // Empty: do not show field error here (e.g. on country change). Red only after the user leaves the number field (blur) or on submit.
      setFieldErrorState(phoneInput, false);
      clearRequiredMessageIfComplete();
      return;
    }
    if (window.intlTelInput?.utils && phoneInputInstance.isValidNumber() === true) {
      setFieldErrorState(phoneInput, false);
      phoneInput.setCustomValidity("");
    }
    clearRequiredMessageIfComplete();
  };

  const validatePhoneBlurStrict = () => {
    if (!phoneInput || !phoneInputInstance || !window.intlTelInput?.utils) return;
    const t = String(phoneInput.value || "").trim();
    if (!t) {
      phoneInput.setCustomValidity("");
      setFieldErrorState(phoneInput, phoneDigitsFieldWasFocused);
      return;
    }
    if (phoneInputInstance.isValidNumber() !== true) {
      phoneInput.setCustomValidity(
        "Enter a complete mobile number in the format shown for this country."
      );
      setFieldErrorState(phoneInput, true);
    } else {
      phoneInput.setCustomValidity("");
      setFieldErrorState(phoneInput, false);
    }
  };

  if (phoneInputInstance && phoneInput) {
    phoneInputInstance.setCountry("ae");
    window.setTimeout(updatePhoneInputOffset, 0);
    window.setTimeout(pinUaeToTop, 0);
    phoneInputInstance.promise?.then?.(() => {
      updatePhoneInputOffset();
      pinUaeToTop();
      dispatchPhoneInputToApplyLibFormat();
      phoneInput.addEventListener("input", () => {
        refreshPhoneFieldErrorForPartial();
      });
    });
    phoneInput.addEventListener("countrychange", () => {
      updatePhoneInputOffset();
      pinUaeToTop();
      window.requestAnimationFrame(() => {
        dispatchPhoneInputToApplyLibFormat();
        refreshPhoneFieldErrorForPartial();
      });
      clearRequiredMessageIfComplete();
    });
    phoneInput.addEventListener("focus", () => {
      phoneDigitsFieldWasFocused = true;
      pinUaeToTop();
      phoneInput.setCustomValidity("");
      setFieldErrorState(phoneInput, false);
    });
    phoneInput.addEventListener("blur", () => {
      window.setTimeout(() => {
        const itiRoot = phoneInput.closest(".iti");
        const active = document.activeElement;
        if (itiRoot && active && itiRoot.contains(active)) return;
        polishVisiblePhoneFromLib();
        validatePhoneBlurStrict();
      }, 0);
    });
    phoneInput
      .closest(".iti")
      ?.querySelector(".iti__selected-country")
      ?.addEventListener("click", () => window.setTimeout(pinUaeToTop, 0));
    window.addEventListener("resize", updatePhoneInputOffset);

    phoneInput.addEventListener("open:countrydropdown", () => {
      window.requestAnimationFrame(() => {
        syncItiDropdownHighlightToSelection();
      });
    });
  }

  const setFieldErrorState = (field, hasError) => {
    const fieldWrap = field.closest(".field");
    fieldWrap?.classList.toggle("has-error", hasError);
  };

  const clearAllFieldErrors = () => {
    contactForm
      ?.querySelectorAll(".field.has-error")
      .forEach((el) => el.classList.remove("has-error"));
  };

  const validateRequiredFields = () => {
    if (!contactForm) return false;
    let hasError = false;
    const requiredFields = contactForm.querySelectorAll(
      "input[required], select[required], textarea[required]"
    );

    requiredFields.forEach((field) => {
      if (field === phoneInput && phoneInputInstance) {
        const value = String(field.value || "").trim();
        let isValid = false;
        if (!value) {
          isValid = false;
        } else if (window.intlTelInput?.utils) {
          isValid = phoneInputInstance.isValidNumber() === true;
        } else {
          isValid = value.replace(/\D/g, "").length >= 6;
        }
        setFieldErrorState(field, !isValid);
        if (!isValid) hasError = true;
        return;
      }
      const isCheckbox = field instanceof HTMLInputElement && field.type === "checkbox";
      const value = String(field.value || "").trim();
      const isValid = isCheckbox ? field.checked : Boolean(value);
      setFieldErrorState(field, !isValid);
      if (!isValid) hasError = true;
    });

    return hasError;
  };

  const areRequiredFieldsComplete = () => {
    if (!contactForm) return false;
    const requiredFields = contactForm.querySelectorAll(
      "input[required], select[required], textarea[required]"
    );

    for (const field of requiredFields) {
      if (field === phoneInput && phoneInputInstance) {
        const value = String(field.value || "").trim();
        if (!value) return false;
        if (window.intlTelInput?.utils) {
          if (phoneInputInstance.isValidNumber() !== true) return false;
        } else if (value.replace(/\D/g, "").length < 6) {
          return false;
        }
        continue;
      }
      const isCheckbox = field instanceof HTMLInputElement && field.type === "checkbox";
      const value = String(field.value || "").trim();
      const isValid = isCheckbox ? field.checked : Boolean(value);
      if (!isValid) return false;
    }

    return true;
  };

  const clearRequiredMessageIfComplete = () => {
    if (!status) return;
    if (
      status.classList.contains("error") &&
      status.textContent === requiredFieldsMessage &&
      areRequiredFieldsComplete()
    ) {
      status.textContent = "";
      status.className = "status";
    }
  };

  const autoResizeTextarea = (textarea) => {
    if (!(textarea instanceof HTMLTextAreaElement)) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  };

  const contactTextareas = contactForm ? Array.from(contactForm.querySelectorAll("textarea")) : [];
  contactTextareas.forEach((textarea) => {
    autoResizeTextarea(textarea);
    textarea.addEventListener("input", () => autoResizeTextarea(textarea));
  });

  const showInquiryToast = (
    message = "Thanks — your inquiry has been sent. We’ll get back to you as soon as possible."
  ) => {
    if (!inquiryToast || !inquiryToastOverlay) return;
    inquiryToast.textContent = message;
    inquiryToastOverlay.classList.add("is-visible");
    inquiryToastOverlay.setAttribute("aria-hidden", "false");
    if (inquiryToastTimer) {
      window.clearTimeout(inquiryToastTimer);
    }
    inquiryToastTimer = window.setTimeout(() => {
      inquiryToastOverlay.classList.remove("is-visible");
      inquiryToastOverlay.setAttribute("aria-hidden", "true");
    }, 3000);
  };
  window.__bywShowInquiryToast = showInquiryToast;

  testToastBtn?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    showInquiryToast();
  });

  contactForm
    ?.querySelectorAll("input[required], select[required], textarea[required]")
    .forEach((field) => {
      if (field === phoneInput) return;
      const eventName = field instanceof HTMLSelectElement ? "change" : "input";
      field.addEventListener(eventName, () => {
        const isCheckbox = field instanceof HTMLInputElement && field.type === "checkbox";
        const value = String(field.value || "").trim();
        const isValid = isCheckbox ? field.checked : Boolean(value);
        setFieldErrorState(field, !isValid);
        clearRequiredMessageIfComplete();
      });
      if (field instanceof HTMLInputElement && field.type === "checkbox") {
        field.addEventListener("change", () => {
          setFieldErrorState(field, !field.checked);
          clearRequiredMessageIfComplete();
        });
      }
    });

  const resolvePhoneForSubmit = async () => {
    if (!phoneInput) {
      const raw = String(contactForm ? new FormData(contactForm).get("phone_raw") || "" : "").trim();
      return raw ? { ok: true, value: raw } : { ok: false, reason: "empty" };
    }
    if (!phoneInputInstance) {
      const raw = String(phoneInput.value || "").trim();
      return raw ? { ok: true, value: raw } : { ok: false, reason: "empty" };
    }
    await phoneInputInstance.promise.catch(() => {});
    const trimmed = String(phoneInput.value || "").trim();
    if (!trimmed) return { ok: false, reason: "empty" };

    const utils = window.intlTelInput?.utils;
    if (utils) {
      if (phoneInputInstance.isValidNumber() !== true) {
        return { ok: false, reason: "invalid" };
      }
      // E.164 from libphonenumber (parse + format), not a naive "+dialCode + raw digits" join.
      const e164 = phoneInputInstance.getNumber(utils.numberFormat.E164);
      return e164 ? { ok: true, value: e164 } : { ok: false, reason: "invalid" };
    }

    const nationalDigits = trimmed.replace(/\D/g, "");
    const dialCode = phoneInputInstance.getSelectedCountryData().dialCode || "";
    if (!dialCode || nationalDigits.length < 6) {
      return { ok: false, reason: "invalid" };
    }
    // Fallback only if utils failed to load (should be rare).
    return { ok: true, value: `+${dialCode}${nationalDigits}` };
  };

  contactForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!status) return;

    clearAllFieldErrors();

    const formData = new FormData(contactForm);
    const fullName = String(formData.get("Full Name") || "").trim();
    const email = String(formData.get("Email Address") || "").trim();
    const service = String(formData.get("Service Needed") || "").trim();
    const timeline = String(formData.get("Timeline") || "").trim();
    const projectDetails = String(formData.get("Project Details") || "").trim();
    const designReferences = String(formData.get("Design References or Examples") || "").trim();
    const preferredContactMethod = String(formData.get("Preferred Contact Method") || "").trim();
    const consent = formData.get("Consent to Contact");
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const hasRequiredFieldErrors = validateRequiredFields();
    if (hasRequiredFieldErrors) {
      status.textContent = requiredFieldsMessage;
      status.className = "status error";
      return;
    }

    const phoneResult = await resolvePhoneForSubmit();
    if (!phoneResult.ok) {
      if (phoneInput) setFieldErrorState(phoneInput, true);
      status.textContent =
        phoneResult.reason === "invalid"
          ? "Enter a complete mobile number in the format shown for this country."
          : requiredFieldsMessage;
      status.className = "status error";
      return;
    }

    if (!emailRegex.test(email)) {
      const emailField = contactForm.querySelector("#email-address");
      if (emailField) setFieldErrorState(emailField, true);
      status.textContent = "Please enter a valid email address.";
      status.className = "status error";
      return;
    }

    if (!consent) {
      const consentField = contactForm.querySelector('input[name="Consent to Contact"]');
      if (consentField) setFieldErrorState(consentField, true);
      status.textContent = "Please agree to be contacted before sending.";
      status.className = "status error";
      return;
    }

    const accessKey =
      String(contactForm.querySelector('input[name="access_key"]')?.value || "").trim();
    const fromName =
      String(contactForm.querySelector('input[name="from_name"]')?.value || "").trim() ||
      "Build Your Web";
    const subject = service;

    if (!accessKey || accessKey === "YOUR_WEB3FORMS_ACCESS_KEY") {
      status.textContent = "Please add your Web3Forms access key to enable submissions.";
      status.className = "status error";
      return;
    }

    const submission = new FormData();
    submission.append("access_key", accessKey);
    submission.append("from_name", fromName);
    submission.append("subject", subject);
    submission.append("Full Name", fullName);
    submission.append("Email Address", email);
    submission.append("Phone Number", phoneResult.value);
    submission.append("Service Needed", service);
    if (timeline) submission.append("Timeline", timeline);
    submission.append("Project Details", projectDetails);
    if (designReferences) {
      submission.append("Design References or Examples", designReferences);
    }
    if (preferredContactMethod) {
      submission.append("Preferred Contact Method", preferredContactMethod);
    }

    const actionUrl = contactForm.getAttribute("action") || "https://api.web3forms.com/submit";
    submitButton?.setAttribute("disabled", "disabled");

    fetch(actionUrl, {
      method: "POST",
      body: submission,
      headers: {
        Accept: "application/json",
      },
    })
      .then((response) => response.json())
      .then((result) => {
        if (!result.success) {
          throw new Error(result.message || "Unable to send inquiry right now.");
        }

        status.textContent = "";
        status.className = "status";
        showInquiryToast();
        contactForm.reset();
        phoneDigitsFieldWasFocused = false;
        phoneInput?.setCustomValidity("");
        if (phoneInput) setFieldErrorState(phoneInput, false);
        phoneInputInstance?.setCountry("ae");
        updatePhoneInputOffset();
        window.setTimeout(() => {
          contactTextareas.forEach((textarea) => autoResizeTextarea(textarea));
        }, 0);
      })
      .catch((error) => {
        status.textContent = error.message || "Something went wrong. Please try again.";
        status.className = "status error";
      })
      .finally(() => {
        submitButton?.removeAttribute("disabled");
      });
  });
});

/* Project open: the iPhone slides off to the left and the laptop screen zooms to fill the view. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !Element.prototype.animate) return;
  const ease = "cubic-bezier(.7,0,.2,1)";
  let busy = null;
  const cleanup = () => {
    if (!busy) return;
    busy.layer.remove();
    busy.media.style.visibility = "";
    busy.media.style.viewTransitionName = busy.vtName;
    busy = null;
  };
  addEventListener("pageshow", cleanup);
  document.addEventListener("click", (e) => {
    const card = e.target.closest?.("a.project[href]");
    if (!card || busy || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || card.target === "_blank") return;
    const media = card.querySelector(".project-media"), nb = media?.querySelector(".notebook");
    if (!nb) return;
    e.preventDefault();
    const vw = innerWidth, vh = innerHeight, mr = media.getBoundingClientRect(), nr = nb.getBoundingClientRect();
    const layer = document.createElement("div");
    layer.className = "zoom-layer";
    const shade = document.createElement("i");
    shade.style.cssText = `position:absolute;inset:0;background:${getComputedStyle(document.body).backgroundColor}`;
    layer.append(shade);
    const clone = media.cloneNode(true);
    clone.style.cssText = `position:fixed;left:${mr.left}px;top:${mr.top}px;width:${mr.width}px;height:${mr.height}px;margin:0;transform-origin:0 0;transition:none;view-transition-name:none;will-change:transform`;
    clone.querySelectorAll("img").forEach((i) => (i.loading = "eager"));
    layer.append(clone);
    document.body.append(layer);
    busy = { layer, media, vtName: media.style.viewTransitionName };
    media.style.visibility = "hidden";
    media.style.viewTransitionName = "none";
    // A real camera dolly: perspective on the layer, the laptop travels toward the lens on Z.
    // On phones the camera flies into the iPhone; on larger screens into the laptop.
    const phoneShot = innerWidth <= 640 && media.querySelector(".phone-screen");
    const sr = (phoneShot || nb.querySelector("img") || nb).getBoundingClientRect();
    const cx = sr.left - mr.left + sr.width / 2, cy = sr.top - mr.top + sr.height / 2;
    const P = 1000, end = Math.max(vw / sr.width, vh / sr.height) * 1.15;
    const px = vw / 2 - mr.left - cx, py = vh / 2 - mr.top - cy;
    const z1 = P * (1 - 1 / 1.08), z2 = P * (1 - 1 / end);
    layer.style.perspective = P + "px";
    clone.style.isolation = "auto";
    clone.style.transformStyle = "preserve-3d";
    const flash = document.createElement("i");
    flash.style.cssText = shade.style.cssText;
    layer.append(flash);
    const T = 1100;
    shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, easing: "cubic-bezier(.3,0,.2,1)", fill: "both" });
    if (phoneShot) {
      // The laptop steps back and out of frame to the right while the camera locks onto the iPhone.
      clone.querySelectorAll(".notebook,.metal-base").forEach((el) => el.animate([
        { transform: "translate3d(0,0,0) rotateY(0deg)", opacity: 1 },
        { transform: "translate3d(18%,0,-160px) rotateY(-12deg)", opacity: 1, offset: .45 },
        { transform: "translate3d(70%,0,-420px) rotateY(-22deg)", opacity: 0 }
      ], { duration: T * .6, easing: "cubic-bezier(.45,0,.3,1)", fill: "forwards" }));
      clone.querySelector(".handset")?.style.setProperty("z-index", "3");
    } else {
      clone.querySelector(".metal-base")?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 260, fill: "forwards" });
      // The phone sits in front of the laptop, so it slides aside and sweeps past the lens.
      clone.querySelector(".handset")?.animate([
        { transform: "translate3d(0,0,0) rotateY(0deg)" },
        { transform: "translate3d(-38%,1%,40px) rotateY(10deg)", offset: .4, easing: "cubic-bezier(.4,0,.6,1)" },
        { transform: "translate3d(-260%,4%,420px) rotateY(24deg)" }
      ], { duration: T * .62, easing: "cubic-bezier(.45,0,.3,1)", fill: "forwards" });
    }
    // Sampled path: pan + tilt settle first, then a dolly whose apparent size grows geometrically.
    const io = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const sine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
    const frames = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40, a = io(Math.min(u / .42, 1)), d = sine(Math.max(0, (u - .2) / .8));
      const k = Math.pow(end, d), z = P * (1 - 1 / k), tilt = a * (1 - d);
      frames.push({ transform: `translate3d(${px * a}px,${py * a}px,${z}px) rotateX(${3 * tilt}deg) rotateY(${-5 * tilt}deg)` });
    }
    clone.animate(frames, { duration: T, fill: "forwards" });
    flash.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], { duration: T, easing: "ease-in", fill: "both" });
    const zoom = { finished: new Promise((r) => setTimeout(r, T + 10)) };
    const go = () => { try { sessionStorage.bywZoom = "1"; } catch {} location.href = card.href; };
    zoom.finished.then(go, go);
  });
})();

/* Desktop: once scrolled, the back pill docks in the free space left of the floating navbar. */
(() => {
  const back = document.querySelector(".case>.back"), nav = document.querySelector(".site-header .nav-wrap");
  if (!back || !nav) return;
  const ph = document.createElement("span");
  let docked = false, start = 0, raf = 0;
  const measure = () => { if (!docked) start = back.getBoundingClientRect().top + scrollY; };
  const update = () => {
    raf = 0;
    const n = nav.getBoundingClientRect(), w = back.offsetWidth, h = back.offsetHeight;
    const fits = innerWidth > 960 && n.left >= w + 32;
    const want = fits && scrollY > start - (n.top + n.height / 2 - h / 2);
    if (want !== docked) {
      docked = want;
      if (docked) { ph.style.cssText = `display:block;height:${h}px;margin-bottom:${getComputedStyle(back).marginBottom}`; back.before(ph); back.classList.add("docked"); }
      else { ph.remove(); back.classList.remove("docked"); back.style.left = back.style.top = ""; measure(); }
    }
    if (docked) { back.style.left = Math.round((n.left - w) / 2) + "px"; back.style.top = Math.round(n.top + n.height / 2 - h / 2) + "px"; }
    back.style.transition = "top .3s,left .3s,background .25s,color .25s,box-shadow .25s,transform .25s";
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
  measure(); update();
  addEventListener("scroll", queue, { passive: true });
  document.querySelector(".site-header").addEventListener("transitionend", queue);
  setInterval(() => { if (docked) queue(); }, 400);
  addEventListener("resize", () => { if (docked) { docked = false; ph.remove(); back.classList.remove("docked"); back.style.left = back.style.top = ""; } measure(); queue(); });
})();

/* Back button returns to where the visitor came from: home, or Projects with the same filter and scroll. */
(() => {
  const names = { all: "All projects", business: "Business websites", landing: "Landing pages", portfolio: "Portfolios", linkhub: "Link hubs" };
  document.addEventListener("click", (e) => {
    const card = e.target.closest?.("a[href*='/work/'], a[href^='work/']");
    if (!card || /\/work\//.test(location.pathname) || card.classList.contains("back")) return;
    const pressed = document.querySelector("[data-filter][aria-pressed=true]");
    const page = location.pathname.replace(/index\.html$/, "");
    const kind = pressed?.dataset.filter || "all";
    const label = pressed ? names[kind] || "All projects" : /\/about\/$/.test(page) ? "About" : /\/services\/$/.test(page) ? "Services" : /\/contact\/$/.test(page) ? "Contact" : /\/projects\/$/.test(page) ? "All projects" : "Home";
    try {
      sessionStorage.bywFrom = JSON.stringify({ url: location.pathname, kind: pressed ? kind : "", label });
    } catch {}
  }, true);
  const back = document.querySelector(".case>.back");
  if (!back) return;
  let from;
  try { from = JSON.parse(sessionStorage.bywFrom || "null"); } catch {}
  if (!from) return;
  const label = back.querySelector("span");
  if (label) label.textContent = from.label;
  back.setAttribute("aria-label", "Back to " + from.label);
  const target = new URL(from.url + (from.kind && from.kind !== "all" ? "?filter=" + from.kind : ""), location.href);
  back.href = target.pathname + target.search;
  back.addEventListener("click", (e) => {
    let ref;
    try { ref = new URL(document.referrer); } catch {}
    if (ref && ref.origin === location.origin && ref.pathname === from.url && history.length > 1) {
      e.preventDefault();
      history.back();
    }
  });
})();
