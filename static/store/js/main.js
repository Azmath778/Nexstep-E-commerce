/* NEXSTEP storefront frontend
 * Django-backed cart, browser-local wishlist, product filters, quick view,
 * pointer motion, scroll reveals and responsive navigation.
 */
(() => {
  "use strict";

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) =>
    Array.from(scope.querySelectorAll(selector));
  const body = document.body;
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const finePointer = window.matchMedia(
    "(hover: hover) and (pointer: fine)",
  ).matches;

  const money = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);

  function escapeHTML(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  }

  function safeReadArray(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (error) {
      console.warn("NEXSTEP could not read browser storage.", error);
      return [];
    }
  }

  function safeWrite(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn("NEXSTEP could not save browser storage.", error);
      showToast("Your browser could not save this change.");
      return false;
    }
  }

  /* Toast messages */
  const toast = $("#toast");
  let toastTimer = null;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = String(message || "");
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(
      () => toast.classList.remove("is-visible"),
      2600,
    );
  }

  /* Branded opening intro */
  const intro = $("#nexstepIntro");
  if (intro) {
    if (reduceMotion) {
      intro.remove();
    } else {
      body.classList.add("nx-intro-running");
      requestAnimationFrame(() => intro.classList.add("is-active"));
      const finishIntro = () => {
        if (!intro.isConnected) return;
        intro.classList.add("is-leaving");
        body.classList.remove("nx-intro-running");
        window.setTimeout(() => intro.remove(), 520);
      };
      if (document.readyState === "complete") {
        window.setTimeout(finishIntro, 750);
      } else {
        window.addEventListener(
          "load",
          () => window.setTimeout(finishIntro, 450),
          { once: true },
        );
        // Do not leave the page covered indefinitely if a remote image is slow.
        window.setTimeout(finishIntro, 2200);
      }
    }
  }

  /* Custom desktop cursor */
  const cursor = $("#nexstepCursor");
  const cursorDot = $("#nexstepCursorDot");
  const cursorRing = $("#nexstepCursorRing");
  const cursorLabel = $("#nexstepCursorLabel");

  if (!reduceMotion && finePointer && cursor && cursorDot && cursorRing) {
    body.classList.add("nx-cursor-enabled");
    let targetX = -80;
    let targetY = -80;
    let currentX = -80;
    let currentY = -80;
    let cursorFrame = 0;

    const renderCursor = () => {
      currentX += (targetX - currentX) * 0.23;
      currentY += (targetY - currentY) * 0.23;
      cursorRing.style.transform = `translate3d(${currentX}px,${currentY}px,0) translate(-50%,-50%)`;
      if (
        Math.abs(targetX - currentX) > 0.2 ||
        Math.abs(targetY - currentY) > 0.2
      ) {
        cursorFrame = requestAnimationFrame(renderCursor);
      } else {
        cursorFrame = 0;
      }
    };

    document.addEventListener(
      "pointermove",
      (event) => {
        targetX = event.clientX;
        targetY = event.clientY;
        cursorDot.style.transform = `translate3d(${targetX}px,${targetY}px,0) translate(-50%,-50%)`;
        cursor.classList.add("is-visible");
        if (!cursorFrame) cursorFrame = requestAnimationFrame(renderCursor);
        const target = event.target instanceof Element ? event.target : null;
        const interactive = target?.closest(
          'a,button,[role="button"],.product-card,.category-card,.collection-card',
        );
        cursor.classList.toggle("is-hovering", Boolean(interactive));
        if (cursorLabel) {
          cursorLabel.textContent =
            interactive?.dataset.cursorLabel ||
            (interactive?.closest(".product-card")
              ? "VIEW"
              : interactive?.matches("a")
                ? "OPEN"
                : "");
        }
      },
      { passive: true },
    );
    document.addEventListener("pointerdown", () =>
      cursor.classList.add("is-pressed"),
    );
    document.addEventListener("pointerup", () =>
      cursor.classList.remove("is-pressed"),
    );
    document.addEventListener("pointerleave", () =>
      cursor.classList.remove("is-visible"),
    );
    window.addEventListener("blur", () =>
      cursor.classList.remove("is-visible"),
    );
  } else {
    cursor?.remove();
  }

  /* Header, scroll progress, mobile navigation */
  const header = $(".site-header");
  const progress = $("#scrollProgress");
  const backToTop = $("#backToTop");
  const mobileToggle = $("#mobileMenuToggle");
  const mainNav = $("#mainNav");
  const cartButton = $("#cartButton");

  function updateScrollUI() {
    const total = document.documentElement.scrollHeight - window.innerHeight;
    const percentage = total > 0 ? (window.scrollY / total) * 100 : 0;
    if (progress)
      progress.style.width = `${Math.max(0, Math.min(100, percentage))}%`;
    header?.classList.toggle("is-scrolled", window.scrollY > 18);
    backToTop?.classList.toggle("is-visible", window.scrollY > 520);
  }
  window.addEventListener("scroll", updateScrollUI, { passive: true });
  window.addEventListener("resize", updateScrollUI);
  updateScrollUI();

  let topScrollFrame = 0;
  function scrollToTop() {
    if (topScrollFrame) cancelAnimationFrame(topScrollFrame);
    const root = document.scrollingElement || document.documentElement;
    const startY = Math.max(
      window.scrollY || 0,
      root.scrollTop || 0,
      document.body.scrollTop || 0,
    );
    if (reduceMotion || startY < 2) {
      window.scrollTo(0, 0);
      root.scrollTop = 0;
      document.body.scrollTop = 0;
      return;
    }
    const html = document.documentElement;
    const previousBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    const startTime = performance.now();
    const duration = Math.min(950, Math.max(420, startY * 0.32));
    const animateTop = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextY = Math.max(0, Math.round(startY * (1 - eased)));
      window.scrollTo(0, nextY);
      root.scrollTop = nextY;
      if (progress < 1) {
        topScrollFrame = requestAnimationFrame(animateTop);
      } else {
        window.scrollTo(0, 0);
        root.scrollTop = 0;
        document.body.scrollTop = 0;
        html.style.scrollBehavior = previousBehavior;
        topScrollFrame = 0;
      }
    };
    topScrollFrame = requestAnimationFrame(animateTop);
  }
  backToTop?.addEventListener("click", scrollToTop);
  $("#backToTopFooter")?.addEventListener("click", scrollToTop);
  // Handle old #top links and the newer explicit #pageTop links consistently.
  document.addEventListener("click", (event) => {
    const link =
      event.target instanceof Element
        ? event.target.closest(
            'a[href="#top"], a[href="#pageTop"], [data-scroll-top]',
          )
        : null;
    if (!link) return;
    event.preventDefault();
    scrollToTop();
  });

  function closeMobileMenu() {
    mainNav?.classList.remove("is-open");
    mobileToggle?.setAttribute("aria-expanded", "false");
    mobileToggle?.setAttribute("aria-label", "Open menu");
  }
  mobileToggle?.addEventListener("click", () => {
    const open = mainNav?.classList.toggle("is-open") || false;
    mobileToggle.setAttribute("aria-expanded", String(open));
    mobileToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  $$(".main-nav a").forEach((link) =>
    link.addEventListener("click", closeMobileMenu),
  );

  /* Wishlist: one implementation for homepage cards and detail page */
  const WISHLIST_KEY = "nexstep-wishlist-v1";
  const wishlist = new Set(safeReadArray(WISHLIST_KEY).map(String));
  const wishlistButton = $(".wishlist-button");
  const wishlistCount = $("#wishlistCount");
  let wishlistOnly = false;

  function getWishlistId(button) {
    const card = button.closest("[data-product-card]");
    const detail = button.closest("[data-product-detail]");
    return String(
      button.dataset.productId || card?.dataset.id || detail?.dataset.id || "",
    ).trim();
  }

  function updateWishlistUI() {
    $$("[data-wishlist-toggle],.product-favorite").forEach((button) => {
      const id = getWishlistId(button);
      const active = Boolean(id && wishlist.has(id));
      button.classList.toggle("is-favorite", active);
      button.classList.toggle("is-active", active);
      button.textContent = active ? "♥" : "♡";
      button.setAttribute("aria-pressed", String(active));
      const productName =
        button
          .closest("[data-product-card]")
          ?.querySelector("h3")
          ?.textContent.trim() ||
        button.closest("[data-product-detail]")?.dataset.name ||
        "product";
      button.setAttribute(
        "aria-label",
        `${active ? "Remove" : "Add"} ${productName} ${active ? "from" : "to"} wishlist`,
      );
    });
    if (wishlistCount) {
      wishlistCount.textContent = String(wishlist.size);
      wishlistCount.hidden = wishlist.size === 0;
    }
    wishlistButton?.classList.toggle("is-active", wishlistOnly);
    wishlistButton?.setAttribute("aria-pressed", String(wishlistOnly));
  }

  function toggleWishlist(button) {
    const id = getWishlistId(button);
    if (!id) {
      showToast("This product is missing its ID and cannot be saved.");
      return;
    }
    const name =
      button
        .closest("[data-product-card]")
        ?.querySelector("h3")
        ?.textContent.trim() ||
      button.closest("[data-product-detail]")?.dataset.name ||
      "Product";
    if (wishlist.has(id)) {
      wishlist.delete(id);
      showToast(`${name} removed from your wishlist.`);
    } else {
      wishlist.add(id);
      showToast(`${name} saved to your wishlist.`);
    }
    safeWrite(WISHLIST_KEY, Array.from(wishlist));
    updateWishlistUI();
    applyFilters();
  }

  document.addEventListener("click", (event) => {
    const button =
      event.target instanceof Element
        ? event.target.closest("[data-wishlist-toggle],.product-favorite")
        : null;
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    toggleWishlist(button);
  });

  /* Product search and filters */
  const productGrid = $("#productGrid");
  const productCards = productGrid
    ? $$("[data-product-card]", productGrid)
    : [];
  const filterButtons = $$(".filter-tab");
  const searchInput = $("#searchInput");
  const searchForm = $("#searchForm");
  const emptyState = $("#emptyState");
  let activeFilter = "all";
  let activeQuery = "";

  function applyFilters() {
    let visible = 0;
    productCards.forEach((card) => {
      const category = String(card.dataset.category || "").toLowerCase();
      const name = String(card.dataset.name || "").toLowerCase();
      const type = String(card.dataset.type || "").toLowerCase();
      const oldPrice = Number(card.dataset.oldPrice || 0);
      const price = Number(card.dataset.price || 0);
      const isSale = oldPrice > price && oldPrice > 0;
      const categoryMatches =
        activeFilter === "all" ||
        category === activeFilter ||
        (activeFilter === "sale" && isSale);
      const queryMatches =
        !activeQuery || `${name} ${type} ${category}`.includes(activeQuery);
      const wishlistMatches =
        !wishlistOnly || wishlist.has(String(card.dataset.id || ""));
      const show = categoryMatches && queryMatches && wishlistMatches;
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (emptyState) {
      emptyState.hidden = visible > 0;
      if (wishlistOnly && wishlist.size === 0) {
        emptyState.textContent =
          "Your wishlist is empty. Tap a heart on any product to save it here.";
      } else if (wishlistOnly) {
        emptyState.textContent =
          "No saved products match the current search or category.";
      } else {
        emptyState.textContent =
          "No products match that search. Try another keyword or category.";
      }
    }
  }

  function setFilter(filter, shouldScroll = false) {
    activeFilter = filter || "all";
    filterButtons.forEach((button) =>
      button.classList.toggle(
        "is-active",
        button.dataset.filter === activeFilter,
      ),
    );
    applyFilters();
    if (shouldScroll)
      $("#products")?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
      });
  }
  filterButtons.forEach((button) =>
    button.addEventListener("click", () => setFilter(button.dataset.filter)),
  );
  $$("[data-category-link]").forEach((link) =>
    link.addEventListener("click", (event) => {
      const category = String(link.dataset.categoryLink || "").toLowerCase();
      if (!category) return;
      event.preventDefault();
      wishlistOnly = false;
      if (searchInput) searchInput.value = "";
      activeQuery = "";
      updateWishlistUI();
      setFilter(category, true);
      closeMobileMenu();
    }),
  );
  $$("[data-show-all]").forEach((link) =>
    link.addEventListener("click", (event) => {
      event.preventDefault();
      wishlistOnly = false;
      if (searchInput) searchInput.value = "";
      activeQuery = "";
      updateWishlistUI();
      setFilter("all", true);
      closeMobileMenu();
    }),
  );
  $('[data-filter-link="sale"]')?.addEventListener("click", (event) => {
    event.preventDefault();
    wishlistOnly = false;
    updateWishlistUI();
    setFilter("sale", true);
  });
  searchForm?.addEventListener("click", (event) => {
    const submit =
      event.target instanceof Element
        ? event.target.closest('button[type="submit"]')
        : null;
    if (
      submit &&
      window.matchMedia("(max-width: 760px)").matches &&
      !searchForm.classList.contains("is-open")
    ) {
      event.preventDefault();
      searchForm.classList.add("is-open");
      searchInput?.focus();
    }
  });
  searchInput?.addEventListener("input", () => {
    activeQuery = searchInput.value.trim().toLowerCase();
    applyFilters();
  });
  searchForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    activeQuery = String(searchInput?.value || "")
      .trim()
      .toLowerCase();
    applyFilters();
    searchForm.classList.remove("is-open");
    if (activeQuery)
      $("#products")?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
      });
  });
  wishlistButton?.addEventListener("click", () => {
    wishlistOnly = !wishlistOnly;
    updateWishlistUI();
    applyFilters();
    if (wishlistOnly && !wishlist.size)
      showToast("Your wishlist is empty. Tap a product heart to save an item.");
    else
      showToast(
        wishlistOnly ? "Showing your saved products." : "Showing all products.",
      );
    $("#products")?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
    });
  });
  updateWishlistUI();
  applyFilters();

  /* Hero shoe pointer interaction */
  const heroVisual = $("#heroVisual");
  const heroShoe = $("#heroShoe");
  if (!reduceMotion && finePointer && heroVisual && heroShoe) {
    heroVisual.addEventListener(
      "pointermove",
      (event) => {
        const rect = heroVisual.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        heroShoe.style.setProperty("--shoe-x", `${(x * 13).toFixed(1)}px`);
        heroShoe.style.setProperty("--shoe-y", `${(y * 9).toFixed(1)}px`);
        heroShoe.style.setProperty("--shoe-ry", `${(x * 4).toFixed(2)}deg`);
      },
      { passive: true },
    );
    heroVisual.addEventListener("pointerleave", () => {
      heroShoe.style.setProperty("--shoe-x", "0px");
      heroShoe.style.setProperty("--shoe-y", "0px");
      heroShoe.style.setProperty("--shoe-ry", "0deg");
    });
  }

  /* Spotlight and scroll reveal */
  if (!reduceMotion && finePointer) {
    $$(".product-image-wrap,.category-card,.collection-card").forEach(
      (element) => {
        const spotlight = document.createElement("span");
        spotlight.className = "nx-spotlight";
        spotlight.setAttribute("aria-hidden", "true");
        element.prepend(spotlight);
        element.addEventListener(
          "pointermove",
          (event) => {
            const rect = element.getBoundingClientRect();
            element.style.setProperty(
              "--spot-x",
              `${event.clientX - rect.left}px`,
            );
            element.style.setProperty(
              "--spot-y",
              `${event.clientY - rect.top}px`,
            );
            element.classList.add("is-spotlit");
          },
          { passive: true },
        );
        element.addEventListener("pointerleave", () =>
          element.classList.remove("is-spotlit"),
        );
      },
    );
  }

  const revealItems = $$(".reveal-on-scroll");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  } else if (revealItems.length) {
    body.classList.add("reveal-ready");
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -30px 0px" },
    );
    revealItems.forEach((item, index) => {
      item.style.setProperty("--reveal-delay", `${(index % 4) * 55}ms`);
      revealObserver.observe(item);
    });
  }

  const parallaxItems = $$("[data-scroll-parallax]");
  if (!reduceMotion && parallaxItems.length) {
    let parallaxFrame = 0;
    const updateParallax = () => {
      parallaxFrame = 0;
      parallaxItems.forEach((item) => {
        const image = $("img", item);
        if (!image) return;
        const rect = item.getBoundingClientRect();
        if (rect.bottom < -80 || rect.top > window.innerHeight + 80) return;
        const center = rect.top + rect.height / 2;
        const distance =
          (center - window.innerHeight / 2) / Math.max(window.innerHeight, 1);
        image.style.setProperty(
          "--parallax-y",
          `${Math.max(-15, Math.min(15, distance * -18)).toFixed(1)}px`,
        );
      });
    };
    const scheduleParallax = () => {
      if (!parallaxFrame) parallaxFrame = requestAnimationFrame(updateParallax);
    };
    window.addEventListener("scroll", scheduleParallax, { passive: true });
    window.addEventListener("resize", scheduleParallax);
    scheduleParallax();
  }

  /* Product options shared by quick-view and product-detail pages */
  function parseArray(value) {
    try {
      const parsed = JSON.parse(value || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.warn("NEXSTEP could not parse product options.", error);
      return [];
    }
  }

  function normalizeProductSizes(rawSizes) {
    const sizes = rawSizes.map((item) => String(item).trim()).filter(Boolean);
    return sizes.length ? sizes : ["One size"];
  }

  function normalizeProductColours(rawColours) {
    const colours = rawColours
      .map((item) => {
        if (typeof item === "string")
          return { name: item.trim(), hex: "#8a8580" };
        const name = String(item?.name || "").trim();
        const suppliedHex = String(item?.hex || "#8a8580");
        const hex = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(
          suppliedHex,
        )
          ? suppliedHex
          : "#8a8580";
        return { name, hex };
      })
      .filter((item) => item.name);
    return colours.length
      ? colours
      : [{ name: "Colour as pictured", hex: "#8a8580" }];
  }

  function renderSizeButtons(container, sizes, selected) {
    if (!container) return;
    container.innerHTML = sizes
      .map(
        (size) => `
      <button type="button" data-size-option="${escapeHTML(size)}" class="${size === selected ? "selected" : ""}" aria-pressed="${size === selected}">${escapeHTML(size)}</button>
    `,
      )
      .join("");
  }

  function renderColourButtons(container, colours, selected) {
    if (!container) return;
    container.innerHTML = colours
      .map(
        (colour) => `
      <button type="button" class="colour-swatch ${colour.name === selected ? "selected" : ""}" data-colour-option="${escapeHTML(colour.name)}" title="${escapeHTML(colour.name)}" aria-label="${escapeHTML(colour.name)}" aria-pressed="${colour.name === selected}" style="--swatch-color:${escapeHTML(colour.hex)}"></button>
    `,
      )
      .join("");
  }

  function getSelectedOption(container, attribute, fallback) {
    return (
      $(`[${attribute}].selected`, container || document)?.getAttribute(
        attribute,
      ) || fallback
    );
  }

  /* Quick-view modal */
  const modal = $("#quickViewModal");
  const modalImage = $("#modalImage");
  const modalName = $("#modalProductName");
  const modalPrice = $("#modalPrice");
  const modalType = $("#modalType");
  const modalDescription = $("#modalDescription");
  const modalSizeOptions = $("#modalSizeOptions");
  const modalColourOptions = $("#modalColourOptions");
  const modalColourLabel = $("#modalColourLabel");
  const modalAddButton = $("#modalAddToCart");
  let selectedProduct = null;
  let selectedSize = "One size";
  let selectedColour = "Colour as pictured";
  let modalOpener = null;

  function readCardProduct(card) {
    return {
      id: String(card.dataset.id || ""),
      name: $("h3", card)?.textContent.trim() || "NEXSTEP item",
      price: Number(card.dataset.price || 0),
      image: card.dataset.image || $("img", card)?.src || "",
      type: card.dataset.type || "Selected item",
      category: String(card.dataset.category || "accessories").toLowerCase(),
      description: card.dataset.description || "",
      sizes: parseArray(card.dataset.sizes),
      colours: parseArray(card.dataset.colours),
    };
  }

  function openModal(card, opener) {
    if (!modal || !card) return;
    selectedProduct = readCardProduct(card);
    modalOpener = opener || $("[data-quick-view]", card);
    if (modalImage) {
      modalImage.src = selectedProduct.image;
      modalImage.alt = selectedProduct.name;
    }
    if (modalName) modalName.textContent = selectedProduct.name;
    if (modalPrice) modalPrice.textContent = money(selectedProduct.price);
    if (modalType) modalType.textContent = selectedProduct.type;
    if (modalDescription)
      modalDescription.textContent = selectedProduct.description;

    const sizes = normalizeProductSizes(selectedProduct.sizes);
    const colours = normalizeProductColours(selectedProduct.colours);
    selectedSize = sizes[0];
    selectedColour = colours[0].name;
    renderSizeButtons(modalSizeOptions, sizes, selectedSize);
    renderColourButtons(modalColourOptions, colours, selectedColour);
    if (modalColourLabel)
      modalColourLabel.textContent = `${colours.length} option${colours.length === 1 ? "" : "s"} listed`;
    const stock = Number(card.dataset.stock || 0);
    if (modalAddButton) {
      modalAddButton.disabled = stock < 1;
      modalAddButton.textContent =
        stock < 1 ? "Currently out of stock" : "Add to bag  ↗";
      modalAddButton.setAttribute(
        "aria-label",
        stock < 1 ? "Product is out of stock" : "Add selected product to bag",
      );
    }
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    body.classList.add("no-scroll");
    $(".modal-close", modal)?.focus();
  }

  function closeModal(restoreFocus = true) {
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    if (!$("#cartDrawer")?.classList.contains("is-open"))
      body.classList.remove("no-scroll");
    if (restoreFocus && modalOpener?.isConnected) modalOpener.focus();
    modalOpener = null;
  }

  // Delegate at document level so Quick View also works for related products
  // on product_detail.html, where there is no #productGrid element.
  document.addEventListener("click", (event) => {
    const button =
      event.target instanceof Element
        ? event.target.closest("[data-quick-view]")
        : null;
    if (!button) return;
    const card = button.closest("[data-product-card]");
    if (!card) return;
    event.preventDefault();
    openModal(card, button);
  });
  $(".modal-close", modal || document)?.addEventListener("click", () =>
    closeModal(),
  );
  modal?.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });

  modalSizeOptions?.addEventListener("click", (event) => {
    const button =
      event.target instanceof Element
        ? event.target.closest("[data-size-option]")
        : null;
    if (!button) return;
    $$("[data-size-option]", modalSizeOptions).forEach((option) => {
      const active = option === button;
      option.classList.toggle("selected", active);
      option.setAttribute("aria-pressed", String(active));
    });
    selectedSize = button.dataset.sizeOption || "One size";
  });
  modalColourOptions?.addEventListener("click", (event) => {
    const button =
      event.target instanceof Element
        ? event.target.closest("[data-colour-option]")
        : null;
    if (!button) return;
    $$("[data-colour-option]", modalColourOptions).forEach((option) => {
      const active = option === button;
      option.classList.toggle("selected", active);
      option.setAttribute("aria-pressed", String(active));
    });
    selectedColour = button.dataset.colourOption || "Colour as pictured";
    if (modalColourLabel) modalColourLabel.textContent = selectedColour;
  });

  /* Cart: source of truth is the Django database/session */
  const cartCount = $("#cartCount");
  const cartHeaderCount = $("#cartHeaderCount");
  const cartItems = $("#cartItems");
  const cartSubtotal = $("#cartSubtotal");
  const cartDrawer = $("#cartDrawer");
  const drawerScrim = $("#drawerScrim");
  const cartClose = $(".cart-close");
  const cartUrls = {
    state: body.dataset.cartStateUrl || "/cart/state/",
    add: body.dataset.cartAddUrl || "/cart/add/",
    update: body.dataset.cartUpdateUrl || "/cart/update/",
    remove: body.dataset.cartRemoveUrl || "/cart/remove/",
  };
  let cart = [];
  let cartSubtotalValue = 0;
  let cartItemCountValue = 0;

  function getCookie(name) {
    const row = document.cookie
      .split("; ")
      .find((part) => part.startsWith(`${name}=`));
    return row ? decodeURIComponent(row.slice(name.length + 1)) : "";
  }

  function getCsrfToken() {
    // Django's masked form token is a safe fallback when the cookie is HttpOnly.
    return (
      getCookie("csrftoken") ||
      $('input[name="csrfmiddlewaretoken"]')?.value ||
      ""
    );
  }

  async function cartRequest(url, payload) {
    const headers = { Accept: "application/json" };
    const options = {
      method: payload === undefined ? "GET" : "POST",
      credentials: "same-origin",
      headers,
    };
    if (payload !== undefined) {
      headers["Content-Type"] = "application/json";
      headers["X-CSRFToken"] = getCsrfToken();
      options.body = JSON.stringify(payload);
    }
    let response;
    try {
      response = await fetch(url, options);
    } catch (networkError) {
      throw new Error(
        "Could not reach the cart service. Check that the Django server is running.",
      );
    }
    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json().catch(() => ({}))
      : {};
    if (!response.ok || data.ok === false) {
      if (response.status === 403)
        throw new Error(
          "Django rejected the request (403). Refresh the page to renew the security token.",
        );
      if (response.status === 404)
        throw new Error(
          "Cart endpoint not found. Check the four cart routes in store/urls.py.",
        );
      throw new Error(
        data.error || `Cart request failed (${response.status}).`,
      );
    }
    if (!contentType.includes("application/json")) {
      throw new Error(
        "The cart endpoint did not return JSON. Check store/urls.py and the Django cart view.",
      );
    }
    return data;
  }

  function applyCartState(data) {
    cart = Array.isArray(data.items) ? data.items : [];
    cartSubtotalValue = Number(data.subtotal) || 0;
    cartItemCountValue = Number(data.item_count) || 0;
    renderCart();
  }

  function renderCart() {
    if (cartCount) cartCount.textContent = String(cartItemCountValue);
    if (cartHeaderCount)
      cartHeaderCount.textContent = `(${cartItemCountValue})`;
    if (cartSubtotal) cartSubtotal.textContent = money(cartSubtotalValue);
    cartButton?.setAttribute(
      "aria-label",
      `Shopping cart, ${cartItemCountValue} ${cartItemCountValue === 1 ? "item" : "items"}`,
    );
    if (!cartItems) return;
    if (!cart.length) {
      cartItems.innerHTML =
        '<p class="cart-empty">Your bag is waiting for its first find.</p>';
      return;
    }
    cartItems.innerHTML = cart
      .map(
        (item) => `
      <article class="cart-item" data-cart-item-id="${Number(item.cart_item_id)}">
        <img src="${escapeHTML(item.image || "")}" alt="${escapeHTML(item.name)}" loading="lazy">
        <div class="cart-item-main">
          <h3>${escapeHTML(item.name)}</h3>
          <p class="cart-item-meta">${escapeHTML(item.size)} · ${escapeHTML(item.colour)}</p>
          <p class="cart-item-price">${money(item.price)} each</p>
          <div class="cart-item-actions">
            <button class="cart-qty-button" type="button" data-cart-action="decrease" aria-label="Decrease ${escapeHTML(item.name)} quantity">−</button>
            <span class="cart-quantity" aria-live="polite">${Number(item.quantity)}</span>
            <button class="cart-qty-button" type="button" data-cart-action="increase" aria-label="Increase ${escapeHTML(item.name)} quantity">+</button>
            <button class="cart-remove" type="button" data-cart-action="remove">Remove</button>
          </div>
        </div>
        <strong class="cart-line-total">${money(item.line_total)}</strong>
      </article>
    `,
      )
      .join("");
  }

  async function refreshCart() {
    try {
      const data = await cartRequest(cartUrls.state);
      applyCartState(data);
    } catch (error) {
      console.error("NEXSTEP could not load the cart:", error);
      showToast("Your bag could not be loaded. Refresh the page to try again.");
    }
  }

  async function addToCart(
    product,
    size = "One size",
    colour = "Colour as pictured",
  ) {
    if (!product?.id) {
      showToast("This product is missing its ID and could not be added.");
      return false;
    }
    try {
      const data = await cartRequest(cartUrls.add, {
        product_id: String(product.id),
        size: String(size || "One size"),
        colour: String(colour || "Colour as pictured"),
      });
      applyCartState(data);
      showToast(`${product.name || "Product"} added to your bag.`);
      return true;
    } catch (error) {
      showToast(error.message);
      return false;
    }
  }

  async function updateCartItem(itemId, quantity) {
    try {
      const data = await cartRequest(cartUrls.update, {
        item_id: Number(itemId),
        quantity: Number(quantity),
      });
      applyCartState(data);
    } catch (error) {
      showToast(error.message);
    }
  }

  async function removeCartItem(itemId) {
    try {
      const data = await cartRequest(cartUrls.remove, {
        item_id: Number(itemId),
      });
      applyCartState(data);
      showToast("Item removed from your bag.");
    } catch (error) {
      showToast(error.message);
    }
  }

  function openCart() {
    if (!cartDrawer) {
      showToast("The shopping bag is not available on this page.");
      return;
    }
    if (modal?.classList.contains("is-open")) closeModal(false);
    cartDrawer.classList.add("is-open");
    cartDrawer.setAttribute("aria-hidden", "false");
    cartDrawer.inert = false;
    drawerScrim?.classList.add("is-visible");
    cartButton?.setAttribute("aria-expanded", "true");
    body.classList.add("no-scroll");
    cartClose?.focus();
  }

  function closeCart(restoreFocus = true) {
    cartDrawer?.classList.remove("is-open");
    cartDrawer?.setAttribute("aria-hidden", "true");
    if (cartDrawer) cartDrawer.inert = true;
    drawerScrim?.classList.remove("is-visible");
    cartButton?.setAttribute("aria-expanded", "false");
    if (!modal?.classList.contains("is-open"))
      body.classList.remove("no-scroll");
    if (restoreFocus) cartButton?.focus();
  }

  modalAddButton?.addEventListener("click", async () => {
    if (!selectedProduct || modalAddButton.disabled) return;
    modalAddButton.disabled = true;
    const originalText = modalAddButton.textContent;
    modalAddButton.textContent = "Adding…";
    const added = await addToCart(
      selectedProduct,
      selectedSize,
      selectedColour,
    );
    modalAddButton.disabled = false;
    modalAddButton.textContent = originalText;
    if (added) {
      closeModal(false);
      openCart();
    }
  });
  cartButton?.addEventListener("click", openCart);
  cartClose?.addEventListener("click", () => closeCart());
  drawerScrim?.addEventListener("click", () => closeCart());
  cartItems?.addEventListener("click", async (event) => {
    const button =
      event.target instanceof Element
        ? event.target.closest("[data-cart-action]")
        : null;
    if (!button) return;
    const row = button.closest("[data-cart-item-id]");
    const itemId = Number(row?.dataset.cartItemId);
    const item = cart.find((entry) => Number(entry.cart_item_id) === itemId);
    if (!item || !Number.isInteger(itemId)) return;
    const action = button.dataset.cartAction;
    if (action === "increase") await updateCartItem(itemId, item.quantity + 1);
    if (action === "decrease")
      await updateCartItem(itemId, Math.max(0, item.quantity - 1));
    if (action === "remove") await removeCartItem(itemId);
  });
  $("#checkoutButton")?.addEventListener("click", () => {
    window.location.href = "/checkout/";
  });

  /* Product detail page options and Add to bag */
  const productDetail = $("[data-product-detail]");
  if (productDetail) {
    const sizes = normalizeProductSizes(
      parseArray(productDetail.dataset.sizes),
    );
    const colours = normalizeProductColours(
      parseArray(productDetail.dataset.colours),
    );
    let detailSize = sizes[0];
    let detailColour = colours[0].name;
    const sizeContainer = $("#detailSizeOptions");
    const colourContainer = $("#detailColourOptions");
    renderSizeButtons(sizeContainer, sizes, detailSize);
    renderColourButtons(colourContainer, colours, detailColour);
    const colourLabel = $("#detailColourLabel");
    if (colourLabel) colourLabel.textContent = detailColour;

    sizeContainer?.addEventListener("click", (event) => {
      const button =
        event.target instanceof Element
          ? event.target.closest("[data-size-option]")
          : null;
      if (!button) return;
      $$("[data-size-option]", sizeContainer).forEach((option) => {
        const active = option === button;
        option.classList.toggle("selected", active);
        option.setAttribute("aria-pressed", String(active));
      });
      detailSize = button.dataset.sizeOption || "One size";
    });
    colourContainer?.addEventListener("click", (event) => {
      const button =
        event.target instanceof Element
          ? event.target.closest("[data-colour-option]")
          : null;
      if (!button) return;
      $$("[data-colour-option]", colourContainer).forEach((option) => {
        const active = option === button;
        option.classList.toggle("selected", active);
        option.setAttribute("aria-pressed", String(active));
      });
      detailColour = button.dataset.colourOption || "Colour as pictured";
      if (colourLabel) colourLabel.textContent = detailColour;
    });

    const detailAddButton = $("#detailAddToCart");
    detailAddButton?.addEventListener("click", async () => {
      if (detailAddButton.disabled) return;
      const product = {
        id: productDetail.dataset.id,
        name: productDetail.dataset.name,
      };
      const originalText = detailAddButton.textContent;
      detailAddButton.disabled = true;
      detailAddButton.textContent = "Adding…";
      const added = await addToCart(product, detailSize, detailColour);
      detailAddButton.disabled = Number(productDetail.dataset.stock || 0) < 1;
      detailAddButton.textContent = originalText;
      if (added) openCart();
    });
  }

  /* Account placeholder */
  $(".account-button")?.addEventListener("click", () =>
    showToast("Account sign-in is not connected yet."),
  );

  /* Keyboard dismissal and focus handling */
  function trapTabKey(event, container) {
    const focusable = $$(
      'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])',
      container,
    ).filter(
      (element) =>
        element.getAttribute("aria-hidden") !== "true" &&
        element.offsetParent !== null,
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (modal?.classList.contains("is-open")) closeModal();
      if (cartDrawer?.classList.contains("is-open")) closeCart();
      searchForm?.classList.remove("is-open");
      closeMobileMenu();
      return;
    }
    if (event.key === "Tab" && modal?.classList.contains("is-open"))
      trapTabKey(event, modal);
    else if (event.key === "Tab" && cartDrawer?.classList.contains("is-open"))
      trapTabKey(event, cartDrawer);
  });

  /* Mark broken remote product/editorial images for graceful styling. */
  $$("img").forEach((image) => {
    image.addEventListener(
      "error",
      () => image.classList.add("is-image-unavailable"),
      { once: true },
    );
    if (image.complete && image.naturalWidth === 0 && image.currentSrc)
      image.classList.add("is-image-unavailable");
  });

  refreshCart();
})();
