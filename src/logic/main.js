const slides = [
  {
    title: "About",
    bg: "#F0F4F7",
    template: "template-about",
    type: "standard"
  },
  {
    title: "Welcome",
    bg: "#fefefe",
    template: "template-welcome",
    type: "standard"
  },
  {
    title: "Media Dashboard",
    template: "template-project-1",
    type: "scrolly",
    bg: "#fefefe"
  },
  {
    title: "Profile Uploads",
    bg: "#fefefe",
    template: "template-project-2",
    type: "scrolly"
  },
  {
    title: "Gallery",
    bg: "#dcdcdc",
    template: "template-gallery",
    type: "scrolly"
  }
];

const track = document.getElementById("track");
const navItems = document.querySelectorAll(".nav-item");
const animationDuration = 800;

let currentSlide = 1;
let targetSlide = 1;
let animationTimeout = null;
let isAnimating = false;
let restoreSlideOrder = null;
let aixaActiveCleanup = null;
let aixaInitId = 0;
let pointerInsideCanvas = false;

const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

// Store all slide elements permanently.
const slideElements = [];

/* ==========================================
   SLIDE-BASED IMAGE LOADING
========================================== */

function loadSlideImages(slide) {
  // Load responsive picture sources.
  slide.querySelectorAll("source[data-srcset]").forEach(source => {
    source.srcset = source.dataset.srcset;
    source.removeAttribute("data-srcset");
  });

  // Load ordinary images.
  slide.querySelectorAll("img[data-src], img[data-srcset]").forEach(img => {
    img.loading = "lazy";

    if (img.dataset.srcset) {
      img.srcset = img.dataset.srcset;
      img.removeAttribute("data-srcset");
    }

    if (img.dataset.src) {
      img.src = img.dataset.src;
      img.removeAttribute("data-src");
    }
  });

  // Load external SVG objects.
  slide.querySelectorAll("object[data-src]").forEach(object => {
    object.data = object.dataset.src;
    object.removeAttribute("data-src");
  });
}

function createSlides() {
  track.replaceChildren();
  track.style.setProperty("--slide-count", slides.length);

  slides.forEach((slide, index) => {
    const template = document.getElementById(
      slide.template
    );

    if (!template) {
      throw new Error(
        `Missing slide template: ${slide.template}`
      );
    }

    const element = document.createElement("section");

    element.className = "slide";
    element.dataset.index = index;
    element.style.background = slide.bg || "";

    if (slide.type === "scrolly") {
      element.classList.add("scrolly-slide");
    }

    element.appendChild(
      template.content.cloneNode(true)
    );
    track.appendChild(element);
    slideElements.push(element);
  });
}

function initializeAllSlides() {
  slideElements.forEach((element, index) => {
    if (slides[index].title === "Welcome") {
      initializeAixaBackground();
    }
  });
}

function getSlideTransform(index) {
  return `translateX(-${index * (100 / slides.length)}%)`;
}

function updateActiveSlide() {
  slideElements.forEach((element, index) => {
    const active = index === currentSlide;

    element.inert = !active;

    element.setAttribute(
      "aria-hidden",
      String(!active)
    );

    // Load images only when their slide becomes active.
    if (active) {
      loadSlideImages(element);

      // Initialize scrolly sections only once.
      if (
        slides[index].type === "scrolly" &&
        !element.dataset.scrollyInitialized
      ) {
        element.dataset.scrollyInitialized = "true";
        initializeScrolly(element);
      }
    }
  });

  navItems.forEach(item => {
    const index = Number(item.dataset.index);

    item.classList.toggle(
      "active",
      index === currentSlide
    );
  });
}

function resetSlideScroll() {
  slideElements.forEach(element => {
    element.scrollTop = 0;
    element.scrollLeft = 0;
  });
}

function initializeCarousel() {
  createSlides();
  track.style.transition = "none";
  track.style.transform = getSlideTransform(currentSlide);
  updateActiveSlide();
  initializeAllSlides();
}

function cancelAnimation() {
  if (!isAnimating) return;
  clearTimeout(animationTimeout);

  // Restore the original DOM order if this was a wrap transition.
  restoreSlideOrder?.();
  restoreSlideOrder = null;

  currentSlide = targetSlide;

  track.style.transition = "none";
  track.style.transform = getSlideTransform(currentSlide);

  isAnimating = false;
  animationTimeout = null;

  updateActiveSlide();
}

function navigateTo(index) {
  if (isAnimating) {
    cancelAnimation();
  }

  if (index === currentSlide) return;

  targetSlide = index;
  isAnimating = true;
  navItems.forEach((item, i) => {
    item.classList.toggle(
      "active",
      i === targetSlide
    );
  });

  // ensure current position before transitioning to target
  track.style.transition = "none";
  track.style.transform = getSlideTransform(currentSlide);
  track.offsetHeight;
  track.style.transition = reducedMotion
    ? "none"
    : `transform ${animationDuration}ms cubic-bezier(.77, 0, .18, 1)`;

  track.style.transform = getSlideTransform(targetSlide);

  const finishAnimation = () => {
    currentSlide = targetSlide;
    track.style.transition = "none";
    track.style.transform = getSlideTransform(currentSlide);

    resetSlideScroll();
    updateActiveSlide();
    isAnimating = false;
    animationTimeout = null;
  };

  if (reducedMotion) {
    finishAnimation();
  } else {
    animationTimeout = setTimeout(
      finishAnimation,
      animationDuration
    );
  }
}

function goToSlide(direction) {
  const nav = document.querySelector('#navigation');
  nav.classList.remove('nav-hidden');

  if (isAnimating) cancelAnimation();

  const lastIndex = slides.length - 1;
  const nextIndex =
    (currentSlide + direction + slides.length) % slides.length;

  const wrapLeft = currentSlide === 0 && direction === -1;
  const wrapRight = currentSlide === lastIndex && direction === 1;

  // Normal navigation.
  if (!wrapLeft && !wrapRight) {
    navigateTo(nextIndex);
    return;
  }

  // Temporarily reposition the DOM to create an adjacent slide.
  let startIndex;
  let endIndex;

  if (wrapLeft) {
    const lastSlide = slideElements[lastIndex];
    track.prepend(lastSlide);
    restoreSlideOrder = () => {
      track.append(lastSlide);
    };
    startIndex = 1;
    endIndex = 0;
  } else {

    const firstSlide = slideElements[0];
    track.append(firstSlide);
    restoreSlideOrder = () => {
      track.prepend(firstSlide);
    };

    startIndex = lastIndex - 1;
    endIndex = lastIndex;
  }

  targetSlide = nextIndex;
  isAnimating = true;

  navItems.forEach((item, i) => {
    item.classList.toggle("active", i === targetSlide);
  });

  track.style.transition = "none";
  track.style.transform = getSlideTransform(startIndex);
  track.offsetHeight;
  track.style.transition = reducedMotion
    ? "none"
    : `transform ${animationDuration}ms cubic-bezier(.77, 0, .18, 1)`;

  track.style.transform = getSlideTransform(endIndex);

  const finishAnimation = () => {

    // Restore original DOM order.
    restoreSlideOrder?.();
    restoreSlideOrder = null;

    currentSlide = targetSlide;

    track.style.transition = "none";
    track.style.transform = getSlideTransform(currentSlide);

    resetSlideScroll();
    updateActiveSlide();

    isAnimating = false;
    animationTimeout = null;

  };

  if (reducedMotion) {
    finishAnimation();
  } else {
    animationTimeout = setTimeout(
      finishAnimation,
      animationDuration
    );
  }
}

/* ==========================================
   BUTTONS
========================================== */

document.getElementById("next").addEventListener(
  "click",
  () => goToSlide(1)
);

document.getElementById("prev").addEventListener(
  "click",
  () => goToSlide(-1)
);

/* ==========================================
   NAVIGATION DOTS
========================================== */

navItems.forEach(item => {
  item.addEventListener("click", () => {
    const index = Number(item.dataset.index);
    navigateTo(index);
  });
});

/* ==========================================
   KEYBOARD NAVIGATION
========================================== */

document.addEventListener("keydown", event => {

  if (event.key === "ArrowRight") {
    goToSlide(1);
  }

  if (event.key === "ArrowLeft") {
    goToSlide(-1);
  }

});

/* ==========================================
   SVG IMPROVEMENTS
========================================== */

function disableSvgFilters(object) {
  const doc = object.contentDocument;

  if (!doc) return;

  doc.querySelectorAll("filter").forEach(filter => {
    filter.style.display = "none";
  });
}

/* ==========================================
   SCROLLYTELLING
========================================== */

async function initializeScrolly(slideElement) {
  slideElement._scrollyCleanup?.();
  // ==========================================
  // DEVICE-SPECIFIC SVG SEQUENCES
  // ==========================================

  const isMobile = window.matchMedia("(max-width: 600px)").matches;

  slideElement.querySelectorAll("object[data-mobile], object[data-desktop]")
    .forEach(object => {
      const mobileOnly = object.hasAttribute("data-mobile");
      const desktopOnly = object.hasAttribute("data-desktop");

      if (
        (mobileOnly && !isMobile) ||
        (desktopOnly && isMobile)
      ) {
        object.remove();
      }
    });

  const story = slideElement.querySelector(".scrolly-story");
  const projectFooter = slideElement.querySelector(".project-footer");

  if (projectFooter) {
    const backToTop = projectFooter.querySelector(".back-to-top");

    backToTop?.addEventListener("click", () => {
      slideElement.scrollTo({
        top: 0,
        behavior: reducedMotion ? "auto" : "smooth"
      });
    });

    // Observe the footer relative to its own scrolling slide.
    // This is independent of the SVG animation timeline.
    const footerObserver = new IntersectionObserver(
      ([entry]) => {
        projectFooter.classList.toggle(
          "visible",
          entry.isIntersecting
        );
      },
      {
        root: slideElement,
        threshold: 0.01
      }
    );

    footerObserver.observe(projectFooter);

    slideElement._footerObserver?.disconnect();
    slideElement._footerObserver = footerObserver;
  }
  const visual = slideElement.querySelector(".scrolly-visual");
  const loader = slideElement.querySelector(".scrolly-loader");
  const steps = [...slideElement.querySelectorAll(".scrolly-step")];
  const traditionalElements = [
    ...slideElement.querySelectorAll('[data-scrolly-type="trad"]')
  ].filter(element =>
    !element.parentElement.closest('[data-scrolly-type="trad"]')
  );

  const sequences = [
    ...slideElement.querySelectorAll(".scrolly-sequence")
  ].filter(sequence =>
    sequence.dataset.scrollyType !== "trad"
  );

  // Each SVG gets its own clipping and visibility layer.
  const sequenceLayers = sequences.map(sequence =>
    sequence.closest(".scrolly-layer") || sequence
  );

  if (!story || !visual || !sequences.length) {
    loader?.classList.add("hidden");
    slideElement.classList.remove("is-loading");
    return;
  }

  const clamp = (v, min = 0, max = 1) =>
    Math.max(min, Math.min(max, v));

  let destroyed = false;
  let ticking = false;

  slideElement.scrollTop = 0;
  slideElement.classList.add("is-loading");
  loader?.classList.remove("hidden");

  // ==========================================
  // TRADITIONAL DOCUMENT FLOW
  // ==========================================

  let traditionalWrapper = null;

  if (traditionalElements.length) {
    traditionalWrapper = document.createElement("div");
    traditionalWrapper.className = "scrolly-traditional";

    traditionalElements.forEach(element => {
      traditionalWrapper.appendChild(element);

      Object.assign(element.style, {
        position: "relative",
        inset: "auto",
        width: "100%",
        display: "block",
        clipPath: "none",
        visibility: "visible",
        zIndex: "auto"
      });

      // Traditional SVG objects occupy one viewport.
      // Ordinary HTML elements retain their natural height.
      if (element.tagName.toLowerCase() === "object") {
        element.style.height = "100vh";
      } else {
        element.style.height = "auto";
      }
    });

    Object.assign(traditionalWrapper.style, {
      position: "relative",
      width: "100%",
      display: "block"
    });

    story.insertBefore(traditionalWrapper, visual);
  }

  let scrollyStart = null;

  // ==========================================
  // SVG LOADING
  // ==========================================

  function loadSVG(object, index) {
    return new Promise((resolve, reject) => {
      const timeout = 60000;
      const started = Date.now();
      let finished = false;
      let poll;

      const expectedURL = new URL(
        object.getAttribute("data"),
        document.baseURI
      ).href;

      function cleanup() {
        object.removeEventListener("load", check);
        object.removeEventListener("error", onError);
        clearInterval(poll);
      }

      function succeed(doc) {
        if (finished) return;
        finished = true;
        cleanup();
        resolve(doc);
      }

      function fail(error) {
        if (finished) return;
        finished = true;
        cleanup();
        reject(error);
      }

      function check() {
        if (finished) return;

        let doc;

        try {
          doc = object.contentDocument;
        } catch {
          return;
        }

        if (!doc?.documentElement || doc.URL === "about:blank") {
          return;
        }

        const root = doc.documentElement;

        if (
          root.localName !== "svg" ||
          root.namespaceURI !== "http://www.w3.org/2000/svg"
        ) return;

        succeed(doc);
      }

      function onError() {
        fail(new Error(
          `Failed to load SVG ${index + 1}: ${expectedURL}`
        ));
      }

      object.addEventListener("load", check);
      object.addEventListener("error", onError);

      check();

      poll = setInterval(() => {
        if (finished) return;

        check();

        if (!finished && Date.now() - started > timeout) {
          fail(new Error(
            `Timed out waiting for SVG ${index + 1}: ${expectedURL}`
          ));
        }
      }, 100);
    });
  }

  function nextFrame() {
    return new Promise(resolve => requestAnimationFrame(resolve));
  }

  function collectAnimations(doc) {
    const found = new Set();

    doc.getAnimations({ subtree: true }).forEach(animation => {
      found.add(animation);
    });

    doc.querySelectorAll("*").forEach(element => {
      if (typeof element.getAnimations !== "function") return;

      element.getAnimations().forEach(animation => {
        found.add(animation);
      });
    });

    return [...found].filter(animation => animation.effect);
  }

  async function prepareSVG(doc, index) {
    if (
      doc.URL === "about:blank" ||
      doc.documentElement?.localName !== "svg"
    ) {
      throw new Error(`SVG ${index + 1} is not ready`);
    }

    if (doc.fonts?.ready) {
      await doc.fonts.ready;
    }

    await nextFrame();
    await nextFrame();

    const elements = [...doc.querySelectorAll("*")];

    const getAnimatedElements = () =>
      elements.filter(element =>
        window.getComputedStyle(element).animationName !== "none"
      );

    let animatedElements = getAnimatedElements();
    let attempts = 0;

    while (animatedElements.length > 0 && attempts < 20) {
      if (collectAnimations(doc).length > 0) break;

      await new Promise(resolve => setTimeout(resolve, 50));

      animatedElements = getAnimatedElements();
      attempts++;
    }

    const animations = collectAnimations(doc);

    animations.forEach(animation => {
      animation.effect.updateTiming({ fill: "both" });
      animation.pause();
      animation.currentTime = 0;
    });

    const root = doc.documentElement;

    const smilAnimations = [
      ...doc.querySelectorAll(
        "animate, animateTransform, animateMotion, set"
      )
    ];

    const smilDuration = Math.max(
      0,
      ...smilAnimations.map(element => {
        const match = (element.getAttribute("dur") || "")
          .match(/^([\d.]+)\s*(ms|s|min)?$/);

        if (!match) return 0;

        const value = Number(match[1]);

        return match[2] === "ms" ? value / 1000
          : match[2] === "min" ? value * 60
            : value;
      })
    );

    root.pauseAnimations();
    root.setCurrentTime(0);

    return {
      doc,
      animations,
      smilAnimations,
      smilDuration
    };
  }

  let animationGroups;

  try {
    const documents = await Promise.all(
      sequences.map((sequence, index) => loadSVG(sequence, index))
    );

    if (destroyed || !slideElement.isConnected) return;
    animationGroups = await Promise.all(
      documents.map((doc, index) => prepareSVG(doc, index))
    );

    animationGroups.forEach((object) => { disableSvgFilters(object)});
    
    if (destroyed || !slideElement.isConnected) return;

  } catch (error) {
    console.error("Scrolly initialization failed:", error);

    if (loader) {
      loader.innerHTML = "<p>Unable to load visual sequence.</p>";
    }

    slideElement.classList.remove("is-loading");
    return;
  }

  // ==========================================
  // TIMELINE
  // ==========================================

  const timingGroups = animationGroups.map(group =>
    group.animations.map(animation => {
      const timing = animation.effect.getTiming();
      const computed = animation.effect.getComputedTiming();

      const duration = Number.isFinite(computed.duration)
        ? computed.duration : 0;

      const iterations = Number.isFinite(timing.iterations)
        ? timing.iterations : 1;

      const delay = Number.isFinite(timing.delay)
        ? timing.delay : 0;

      return {
        duration,
        iterations,
        delay,
        endTime: Math.max(0, delay + duration * iterations)
      };
    })
  );

  let timelineStart = 0;

  const intervals = sequences.map((sequence, index) => {
    const type = sequence.dataset.scrollyType || "scroll";

    const duration = type === "motion" ? 1
      : Math.max(
        0.001,
        ...timingGroups[index].map(timing => timing.endTime),
        animationGroups[index].smilDuration * 1000
      ) / 1000;

    const transition =
      sequence.dataset.transitionAfter === "split" &&
        index < sequences.length - 1 ? 1 : 0;

    const interval = {
      start: timelineStart,
      duration,
      transition,
      type
    };

    timelineStart += duration + transition;

    return interval;
  });

  const totalScrollUnits = timelineStart;

  // ==========================================
  // NARRATIVE
  // ==========================================

  
  // ==========================================
  // NARRATIVE TIMING
  // ==========================================

  const stepPositions = steps.map(step => {
    const [sequenceValue, progressValue] =
      (step.dataset.at || "").split(":");

    const sequenceIndex = Number(sequenceValue);
    const sequenceProgress = Number(progressValue);

    if (
      !Number.isInteger(sequenceIndex) ||
      !Number.isFinite(sequenceProgress) ||
      sequenceProgress < 0 ||
      !intervals[sequenceIndex]
    ) {
      throw new Error(
        `Invalid data-at value: ${step.dataset.at}`
      );
    }

    const interval = intervals[sequenceIndex];
    return interval.start +
      sequenceProgress * interval.duration;
  });

  if (stepPositions.some((position, index) =>
    !Number.isFinite(position) ||
    (index > 0 && position <= stepPositions[index - 1])
  )) {
    throw new Error(
      "Narrative data-at values must increase."
    );
  }

  // ==========================================
  // STORY HEIGHT
  // ==========================================

  function setStoryHeight() {
    const vh = slideElement.clientHeight;

    const traditionalHeight =
      traditionalWrapper?.offsetHeight || 0;

    const footerBuffer = 1.5; // Additional scroll space in viewport units

    story.style.height =
      `${traditionalHeight + (totalScrollUnits + footerBuffer) * vh}px`;
  }

  setStoryHeight();
  
  // ==========================================
  // RENDER STATE CACHE
  // ==========================================

  // Remember the last rendered progress of each SVG.
  // Inactive sequences will not be updated unnecessarily.
  const lastSequenceProgress = new Array(sequences.length).fill(null);

  // Cache visibility and clipping to avoid redundant style writes.
  const lastVisibility = new Array(sequences.length).fill(null);
  const lastClipPath = new Array(sequences.length).fill(null);

  // Cache narrative positioning.
  const lastStepTransform = new Array(steps.length).fill(null);
  const lastStepVisibility = new Array(steps.length).fill(null);

  // Z-index is static: assign it once, not on every frame.
  sequenceLayers.forEach((layer, index) => {
    layer.style.zIndex = index + 1;
  });


  // ==========================================
  // SCROLL UPDATE
  // ==========================================

  function updateScrolly() {
    ticking = false;
    if (destroyed) return;

    const vh = slideElement.clientHeight;
    if (!vh) return;

    const progress = getScrollyProgress();

    // Calculate desired visual states without writing to the DOM yet.
    const visibleSequences = new Array(sequences.length).fill(false);
    const clipPaths = new Array(sequences.length).fill("inset(0)");

    // ==========================================
    // SVG ANIMATIONS
    // ==========================================

    
    intervals.forEach((interval, index) => {
      const group = animationGroups[index];
      const sequence = sequences[index];

      const end = interval.start + interval.duration;

      const localProgress = clamp(
        (progress - interval.start) / interval.duration
      );

      const isLast = index === intervals.length - 1;

      const active =
        progress >= interval.start &&
        (progress < end || isLast);

      const transitioning =
        interval.transition > 0 &&
        progress >= end &&
        progress < end + interval.transition;

      const hideAfter = sequence.dataset.hideAfter === "true";

      if (active || (transitioning && !hideAfter)) {
        visibleSequences[index] = true;
      }

      // Only update an SVG when its timeline position changes.
      const progressChanged =
        lastSequenceProgress[index] !== localProgress;

      if (!progressChanged) return;

      lastSequenceProgress[index] = localProgress;

      // --------------------------------------
      // NORMAL SCROLL
      // --------------------------------------

      if (interval.type === "scroll") {
        group.animations.forEach((animation, i) => {
          const timing = timingGroups[index][i];

          animation.currentTime =
            timing.delay +
            localProgress * timing.duration * timing.iterations;
        });

        if (group.smilAnimations.length) {
          group.doc.documentElement.setCurrentTime(
            localProgress * interval.duration
          );
        }
      }
    });

    // ==========================================
    // SPLIT TRANSITIONS
    // ==========================================

    intervals.forEach((interval, index) => {
      if (!interval.transition) return;

      const transitionStart =
        interval.start + interval.duration;

      const transitionProgress = clamp(
        (progress - transitionStart) / interval.transition
      );

      if (
        progress < transitionStart ||
        progress >= transitionStart + interval.transition
      ) return;

      // Keep the outgoing SVG visible.
      visibleSequences[index] = true;

      // Reveal the incoming SVG.
      visibleSequences[index + 1] = true;

      clipPaths[index + 1] =
        `inset(${(1 - transitionProgress) * 100}% 0 0 0)`;
    });
    
    // ==========================================
    // APPLY SVG LAYER STYLES
    // ==========================================

    sequenceLayers.forEach((layer, index) => {
      const visibility = visibleSequences[index]
        ? "visible"
        : "hidden";

      if (lastVisibility[index] !== visibility) {
        layer.style.visibility = visibility;
        lastVisibility[index] = visibility;
      }

      if (lastClipPath[index] !== clipPaths[index]) {
        layer.style.clipPath = clipPaths[index];
        lastClipPath[index] = clipPaths[index];
      }
    });

    // ==========================================
    // NARRATIVE POSITIONING
    // ==========================================

    
    steps.forEach((step, index) => {
      const start = stepPositions[index];
      const nextStart = stepPositions[index + 1];

      const distanceFromCenter = (start - progress) * vh;

      const transform =
        `translateY(${distanceFromCenter}px)`;

      if (lastStepTransform[index] !== transform) {
        step.style.transform = transform;
        lastStepTransform[index] = transform;
      }

      const content = step.querySelector(".step-content");

      if (content) {
        const visibility =
          nextStart === undefined || progress < nextStart
            ? "visible"
            : "hidden";

        if (lastStepVisibility[index] !== visibility) {
          content.style.visibility = visibility;
          lastStepVisibility[index] = visibility;
        }
      }
    });

  }

  
  function getScrollyProgress() {
    const scrollTop = slideElement.scrollTop;
    const vh = slideElement.clientHeight;

    if (!vh) return 0;

    // The timeline has not started yet.
    if (scrollyStart === null) {
      const firstSequence = sequences[0];

      const sequenceRect =
        firstSequence.getBoundingClientRect();

      const viewportRect =
        slideElement.getBoundingClientRect();

      // Require the ENTIRE first SVG object to be visible.
      const tolerance = 1;

      const fullyVisible =
        sequenceRect.width > 0 &&
        sequenceRect.height > 0 &&
        sequenceRect.top >= viewportRect.top - tolerance &&
        sequenceRect.bottom <= viewportRect.bottom + tolerance &&
        sequenceRect.left >= viewportRect.left - tolerance &&
        sequenceRect.right <= viewportRect.right + tolerance;

      if (!fullyVisible) {
        return 0;
      }

      // Lock the exact scroll position where visibility
      // was first achieved. This becomes timeline time zero.
      scrollyStart = scrollTop;

      return 0;
    }

    // Normal bidirectional scroll-linked animation.
    return Math.max(
      0,
      (scrollTop - scrollyStart) / vh
    );
  }


  // ==========================================
  // SCROLL SCHEDULING
  // ==========================================

  function requestUpdate() {
    if (ticking || destroyed) return;

    ticking = true;
    requestAnimationFrame(updateScrolly);
  }

  // ==========================================
  // EVENTS
  // ==========================================

  slideElement.addEventListener("scroll", requestUpdate, {
    passive: true
  });

  const resizeObserver = new ResizeObserver(() => {
    setStoryHeight();
    requestUpdate();
  });

  resizeObserver.observe(slideElement);

  // ==========================================
  // CLEANUP
  // ==========================================

  slideElement._scrollyCleanup = () => {
    destroyed = true;

    slideElement.removeEventListener("scroll", requestUpdate);
    resizeObserver.disconnect();

    animationGroups.forEach(group => {
      group.animations.forEach(animation => animation.pause());
      group.doc.documentElement.pauseAnimations();
    });
  };

  loader?.classList.add("hidden");
  slideElement.classList.remove("is-loading");

  updateScrolly();

  slideElement._footerObserver?.disconnect();
  slideElement._footerObserver = null;
}

async function initializeAixaBackground() {

  // -----------------------------------------
  // TOOL TOGGLES
  // -----------------------------------------

  document.querySelectorAll(
    '.aixa-slide .aixa-tool-name'
  ).forEach(name => {
    name.addEventListener('click', () => {
      name.closest('.aixa-tool').classList.toggle('closed');
    });
  });

  // -----------------------------------------
  // CLEAN UP PREVIOUS INSTANCE
  // -----------------------------------------

  if (aixaActiveCleanup) {
    aixaActiveCleanup();
    aixaActiveCleanup = null;
  }

  const initId = ++aixaInitId;

  const slide = document.querySelector('.aixa-slide');
  const portrait = slide?.querySelector('.aixa-portrait');

  if (!slide || !portrait) return;

  const THREE = await import(
    'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js'
  );

  if (initId !== aixaInitId || !portrait.isConnected) return;

  // -----------------------------------------
  // CANVAS: FULL SLIDE, CLIPPED BY PORTRAIT
  // -----------------------------------------

  const canvas = document.createElement('canvas');

  portrait.prepend(canvas);

  Object.assign(canvas.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: '100%',
    height: '100%',
    zIndex: '0',
    pointerEvents: 'none'
  });

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'low-power'
  });

  renderer.setPixelRatio(1);

  const camera = new THREE.OrthographicCamera(
    -1, 1, 1, -1, 0, 1
  );

  const geometry = new THREE.PlaneGeometry(2, 2);

  // -----------------------------------------
  // FULL-SLIDE DIMENSIONS
  // -----------------------------------------

  let screenWidth = 1;
  let screenHeight = 1;

  let scissorX = 0;
  let scissorY = 0;
  let scissorWidth = 1;
  let scissorHeight = 1;

  function resize() {
    const slideRect = slide.getBoundingClientRect();
    const portraitRect = portrait.getBoundingClientRect();

    screenWidth = Math.max(1, Math.round(slideRect.width));
    screenHeight = Math.max(1, Math.round(slideRect.height));

    // Canvas fills the entire slide, but remains
    // physically inside the circular portrait wrapper.

    canvas.style.left =
      `${slideRect.left - portraitRect.left}px`;

    canvas.style.top =
      `${slideRect.top - portraitRect.top}px`;

    canvas.style.width = `${screenWidth}px`;
    canvas.style.height = `${screenHeight}px`;

    renderer.setSize(screenWidth, screenHeight, false);

    // Correct fluid distances for screen aspect ratio.
    simUniforms.uResolution.value.set(
      screenWidth,
      screenHeight
    );

    // WebGL scissor rectangle: only draw the
    // visible portrait region during the display pass.

    const x = portraitRect.left - slideRect.left;
    const y = portraitRect.top - slideRect.top;

    const left = Math.max(0, x);
    const top = Math.max(0, y);

    const right = Math.min(
      screenWidth,
      x + portraitRect.width
    );

    const bottom = Math.min(
      screenHeight,
      y + portraitRect.height
    );

    scissorX = left;
    scissorY = screenHeight - bottom;
    scissorWidth = Math.max(0, right - left);
    scissorHeight = Math.max(0, bottom - top);
  }

  // -----------------------------------------
  // VELOCITY SIMULATION
  // -----------------------------------------

  const simSize = 256;

  const targetOptions = {
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false
  };

  let read = new THREE.WebGLRenderTarget(
    simSize,
    simSize,
    targetOptions
  );

  let write = new THREE.WebGLRenderTarget(
    simSize,
    simSize,
    targetOptions
  );

  renderer.setRenderTarget(read);
  renderer.clear();

  renderer.setRenderTarget(write);
  renderer.clear();

  renderer.setRenderTarget(null);

  const simUniforms = {
    uVelocity: { value: read.texture },
    uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    uForce: { value: new THREE.Vector2(0, 0) },
    uResolution: {
      value: new THREE.Vector2(screenWidth, screenHeight)
    },
    uDelta: { value: 0.016 }
  };

  const simMaterial = new THREE.ShaderMaterial({
    uniforms: simUniforms,

    vertexShader: `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `,

    fragmentShader: `
      uniform sampler2D uVelocity;
      uniform vec2 uMouse;
      uniform vec2 uForce;
      uniform vec2 uResolution;
      uniform float uDelta;

      varying vec2 vUv;

      void main() {

        vec2 uv = vUv;

        vec2 oldVelocity = texture2D(
          uVelocity, uv
        ).xy;

        vec2 backtrace =
          uv - oldVelocity * uDelta * 0.8;

        vec2 velocity = texture2D(
          uVelocity,
          clamp(backtrace, vec2(0.001), vec2(0.999))
        ).xy;

        // Dissipation
        velocity *= 0.992;

        // Correct distances for the full-screen aspect ratio.
        vec2 aspect = vec2(
          uResolution.x / uResolution.y,
          1.0
        );

        vec2 pos = uv * aspect;
        vec2 mouse = uMouse * aspect;

        vec2 relative = pos - mouse;
        float dist = length(relative);

        float influence = exp(
          -dist * dist * 180.0
        );

        velocity += uForce * influence * 0.08;

        vec2 tangent = vec2(
          -relative.y,
          relative.x
        );

        velocity += tangent *
          influence *
          length(uForce) *
          0.018;

        gl_FragColor = vec4(velocity, 0.0, 1.0);
      }
    `
  });

  const simScene = new THREE.Scene();

  simScene.add(
    new THREE.Mesh(geometry, simMaterial)
  );

  // -----------------------------------------
  // COLOR DISPLAY
  // -----------------------------------------

  const displayUniforms = {
    uVelocity: { value: read.texture },
    uTime: { value: 0 }
  };

  const displayMaterial = new THREE.ShaderMaterial({
    uniforms: displayUniforms,

    vertexShader: `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `,

    fragmentShader: `
      uniform sampler2D uVelocity;
      uniform float uTime;

      varying vec2 vUv;

      void main() {

        vec2 velocity = texture2D(
          uVelocity, vUv
        ).xy;

        vec2 uv = vUv - velocity * 1.5;

        float t = uTime * 0.22;

        uv += vec2(t * 0.12, t * 0.12);

        float scale = 7.0;

        vec2 grid = uv * scale;
        vec2 cell = fract(grid);
        vec2 id = floor(grid);

        float triangle = step(cell.y, cell.x);

        float wave = sin(
          id.x * 1.7 +
          id.y * 2.3 +
          t
        );

        float wave2 = cos(
          id.x * 1.3 -
          id.y * 1.8 -
          t
        );

        vec3 lavender = vec3(0.72, 0.59, 0.87);
        vec3 blue = vec3(0.57, 0.77, 0.88);
        vec3 pink = vec3(0.94, 0.65, 0.76);
        vec3 purple = vec3(0.55, 0.43, 0.72);

        vec3 color = mix(
          lavender,
          blue,
          smoothstep(-0.4, 0.5, wave)
        );

        color = mix(
          color,
          pink,
          smoothstep(-0.2, 0.7, wave2) * 0.7
        );

        color = mix(
          color,
          purple,
          triangle * 0.25
        );

        gl_FragColor = vec4(color, 1.0);
      }
    `
  });

  const displayScene = new THREE.Scene();

  displayScene.add(
    new THREE.Mesh(geometry, displayMaterial)
  );

  // -----------------------------------------
  // POINTER: ENTIRE SLIDE
  // -----------------------------------------

  const currentMouse = new THREE.Vector2(0.5, 0.5);
  const targetMouse = new THREE.Vector2(0.5, 0.5);
  const previousMouse = new THREE.Vector2(0.5, 0.5);

  let pointerInside = false;

  function onPointerMove(event) {

    if (currentSlide !== 1) {
      pointerInside = false;
      pointerInsideCanvas = false;
      return;
    }

    const slideRect = slide.getBoundingClientRect();

    const x = event.clientX - slideRect.left;
    const y = event.clientY - slideRect.top;

    pointerInside =
      x >= 0 &&
      x <= slideRect.width &&
      y >= 0 &&
      y <= slideRect.height;

    if (!pointerInside) {
      pointerInsideCanvas = false;
      return;
    }

    // Coordinates across the entire Welcome slide.
    targetMouse.set(
      x / slideRect.width,
      1 - y / slideRect.height
    );

    // Preserve the existing touch-swipe protection:
    // only suppress navigation gestures originating
    // inside the portrait.
    const portraitRect = portrait.getBoundingClientRect();

    pointerInsideCanvas =
      event.clientX >= portraitRect.left &&
      event.clientX <= portraitRect.right &&
      event.clientY >= portraitRect.top &&
      event.clientY <= portraitRect.bottom;
  }

  function onPointerLeave() {
    pointerInside = false;
    pointerInsideCanvas = false;
  }

  window.addEventListener(
    'pointermove',
    onPointerMove,
    { passive: true }
  );

  window.addEventListener(
    'pointerleave',
    onPointerLeave
  );

  window.addEventListener(
    'blur',
    onPointerLeave
  );

  // -----------------------------------------
  // RESIZE AND POSITION
  // -----------------------------------------

  const resizeObserver = new ResizeObserver(resize);

  resizeObserver.observe(slide);
  resizeObserver.observe(portrait);

  slide.addEventListener('scroll', resize, {
    passive: true
  });

  window.addEventListener('resize', resize);

  resize();

  // -----------------------------------------
  // ANIMATION
  // -----------------------------------------

  let animationFrame;
  let lastTime = 0;
  let running = true;

  function animate(time) {

    if (!running) return;

    animationFrame = requestAnimationFrame(animate);

    const dt = lastTime
      ? Math.min((time - lastTime) / 1000, 0.033)
      : 0.016;

    lastTime = time;

    currentMouse.lerp(targetMouse, 0.25);

    const movement = new THREE.Vector2()
      .subVectors(currentMouse, previousMouse);

    previousMouse.copy(currentMouse);

    simUniforms.uMouse.value.copy(currentMouse);

    simUniforms.uForce.value.set(
      pointerInside && currentSlide === 1
        ? movement.x * 35 : 0,

      pointerInside && currentSlide === 1
        ? movement.y * 35 : 0
    );

    simUniforms.uDelta.value = dt;

    // ---------------------------------------
    // PASS 1: FULL-SCREEN FLUID SIMULATION
    // ---------------------------------------

    renderer.setScissorTest(false);

    simUniforms.uVelocity.value = read.texture;

    renderer.setRenderTarget(write);
    renderer.render(simScene, camera);

    const temp = read;
    read = write;
    write = temp;

    // ---------------------------------------
    // PASS 2: DISPLAY ONLY INSIDE PORTRAIT
    // ---------------------------------------

    displayUniforms.uVelocity.value = read.texture;
    displayUniforms.uTime.value = time * 0.001;

    renderer.setRenderTarget(null);

    renderer.setScissorTest(true);

    renderer.setScissor(
      scissorX,
      scissorY,
      scissorWidth,
      scissorHeight
    );

    renderer.render(displayScene, camera);

    renderer.setScissorTest(false);
  }

  animate(0);

  // -----------------------------------------
  // CLEANUP
  // -----------------------------------------

  aixaActiveCleanup = () => {

    running = false;

    cancelAnimationFrame(animationFrame);

    window.removeEventListener(
      'pointermove',
      onPointerMove
    );

    window.removeEventListener(
      'pointerleave',
      onPointerLeave
    );

    window.removeEventListener(
      'blur',
      onPointerLeave
    );

    window.removeEventListener('resize', resize);

    slide.removeEventListener('scroll', resize);

    resizeObserver.disconnect();

    pointerInside = false;
    pointerInsideCanvas = false;

    read.dispose();
    write.dispose();

    geometry.dispose();
    simMaterial.dispose();
    displayMaterial.dispose();

    renderer.dispose();

    canvas.remove();
  };
}

/* ==========================================
   GLOBAL IMAGE MAGNIFIER
========================================== */

function initializeImageMagnifier() {
  let activeElement = null;

  function isMagnifiable(element) {
    if (element.matches("object")) {
      return (
        element.contentDocument
          ?.documentElement?.localName === "svg"
      );
    }

    if (element.matches("svg")) {
      return !element.parentElement?.closest("svg");
    }

    return true;
  }
  
  function findElement(x, y) {
    // First handle the external SVG objects used by scrollytelling.
    const sequences = [
      ...document.querySelectorAll(".scrolly-sequence")
    ];

    const candidates = [];

    sequences.forEach((object, index) => {
      if (!isMagnifiable(object)) return;

      const layer =
        object.closest(".scrolly-layer") || object;

      // Ignore hidden sequences and hidden ancestors.
      let ancestor = layer;

      while (ancestor && ancestor !== document.documentElement) {
        const style = getComputedStyle(ancestor);

        if (
          style.visibility === "hidden" ||
          style.display === "none"
        ) {
          return;
        }

        ancestor = ancestor.parentElement;
      }

      const rect = layer.getBoundingClientRect();

      if (!rect.width || !rect.height) return;

      // Respect the clipping applied by the scrollytelling.
      const clipPath = getComputedStyle(layer).clipPath;

      let clipTop = rect.top;
      let clipRight = rect.right;
      let clipBottom = rect.bottom;
      let clipLeft = rect.left;

      if (clipPath && clipPath.startsWith("inset(")) {
        const values = clipPath
          .slice(6, -1)
          .split(/\s+/);

        const resolve = (value, dimension) => {
          if (!value) return 0;

          return value.endsWith("%")
            ? parseFloat(value) / 100 * dimension
            : parseFloat(value);
        };

        const top = resolve(values[0], rect.height);
        const right = resolve(
          values[1] || values[0],
          rect.width
        );
        const bottom = resolve(
          values[2] || values[0],
          rect.height
        );
        const left = resolve(
          values[3] || values[1] || values[0],
          rect.width
        );

        clipTop += top;
        clipRight -= right;
        clipBottom -= bottom;
        clipLeft += left;
      }

      if (
        x < clipLeft ||
        x > clipRight ||
        y < clipTop ||
        y > clipBottom
      ) {
        return;
      }

      const style = getComputedStyle(layer);

      candidates.push({
        element: object,
        zIndex: Number.parseInt(style.zIndex, 10) || 0,
        index
      });
    });

    // The highest visible sequence layer wins.
    if (candidates.length) {
      candidates.sort((a, b) =>
        a.zIndex - b.zIndex || a.index - b.index
      );

      return candidates[candidates.length - 1].element;
    }

    // Preserve magnification for ordinary images and SVGs.
    return [...document.querySelectorAll("img, svg")]
      .find(element => {
        if (!isMagnifiable(element)) return false;

        // Don't accidentally select SVGs inside an object.
        if (element.ownerDocument !== document) return false;

        const rect = element.getBoundingClientRect();

        return (
          rect.width > 0 &&
          rect.height > 0 &&
          x >= rect.left &&
          x <= rect.right &&
          y >= rect.top &&
          y <= rect.bottom
        );
      }) || null;
  }

  function reset() {
    if (!activeElement) return;

    activeElement.style.transform = "";
    activeElement.style.transformOrigin = "";
    activeElement.style.zIndex = "";

    activeElement = null;
  }

  function update(event) {
    if (!event.ctrlKey && !event.metaKey) {
      reset();
      return;
    }

    // Select a target only once, when magnification starts.
    // Keep that target locked until the modifier key is released.
    if (!activeElement) {
      activeElement = findElement(
        event.clientX,
        event.clientY
      );
    }

    // Do not deactivate when the pointer leaves the source.
    if (!activeElement) return;

    const rect = activeElement.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    // Clamp the pointer to the source boundaries.
    const x = Math.max(
      0,
      Math.min(
        100,
        ((event.clientX - rect.left) / rect.width) * 100
      )
    );

    const y = Math.max(
      0,
      Math.min(
        100,
        ((event.clientY - rect.top) / rect.height) * 100
      )
    );

    activeElement.style.transformOrigin = `${x}% ${y}%`;
    activeElement.style.transform = "scale(2)";
    activeElement.style.zIndex = "9999";
  }

  function onKeyUp(event) {
    if (!event.ctrlKey && !event.metaKey) {
      reset();
    }
  }

  document.addEventListener("pointermove", update);
  document.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", reset);

  return () => {
    reset();

    document.removeEventListener("pointermove", update);
    document.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", reset);
  };
}

function checkScrollForNav() {
  const nav = document.querySelector('#navigation');

  if (!nav) return;
  nav.classList.toggle('nav-hidden', false);

  function handleScroll(event) {
    const target = event.target;

    const scrollTop = target === document
      ? (document.scrollingElement?.scrollTop || window.scrollY)
      : (target?.scrollTop || 0);

    nav.classList.toggle('nav-hidden', scrollTop > 3);
  }

  // ==========================================
  // SCROLLY END ACTIONS
  // ==========================================
  const story = document.querySelector(".scrolly-story");
  const endActions = document.getElementById("scrolly-end-actions");

  function updateEndActions() {
    if (!story || !endActions) return;
    const storyBottom = story.getBoundingClientRect().bottom;
    const finished = storyBottom <= window.innerHeight + 2;
    endActions.classList.toggle("visible", finished);
  }

  // Back to top — scroll the individual project slide.
  document.querySelectorAll(
    ".project-footer button.back-to-top"
  ).forEach(button => {
    button.addEventListener("click", () => {
      const slide = button.closest(".slide");

      slide?.scrollTo({
        top: 0,
        behavior: reducedMotion ? "auto" : "smooth"
      });
    });
  });

  // Capture scroll events from nested slide containers as well.
  document.addEventListener('scroll', (e) => {
    handleScroll(e);
    updateEndActions();
  }, true);

  // Initial state.
  nav.classList.toggle(
    'nav-hidden',
    (document.scrollingElement?.scrollTop || window.scrollY) > 3
  );
}

async function loadProjectTemplate(name) {
  const response = await fetch(`./templates/${name}.html`);

  if (!response.ok) {
    throw new Error(`Failed to load ${name}`);
  }

  const html = await response.text();

  const container = document.createElement("div");
  container.innerHTML = html;

  const template = container.querySelector("template");

  if (!template) {
    throw new Error(`No template found in ${name}`);
  }

  document.querySelector("#slide-templates").appendChild(template);

  return template;
}

/* ==========================================
   INITIALIZE
========================================== */

await Promise.all([
  loadProjectTemplate("welcome"),
  loadProjectTemplate("about"),
  loadProjectTemplate("p1"),
  loadProjectTemplate("p2"),
  loadProjectTemplate("gallery")
]);

initializeCarousel();
checkScrollForNav();
const cleanupMagnifier = initializeImageMagnifier();
targetSlide = currentSlide;

document.querySelectorAll(
  '.testimonial, .about-strength'
).forEach(card => {

  /* TOGGLES IN ABOUT */
  card.addEventListener('click', () => {
    const expanded = card.classList.toggle('is-expanded');

    if (card.matches('.about-strength')) {
      card.setAttribute('aria-expanded', expanded);
    }

    const toggle = card.querySelector('.testimonial-toggle');

    if (toggle) {
      toggle.setAttribute('aria-expanded', expanded);
      toggle.textContent = expanded
        ? 'Show summary ↑'
        : 'Read full testimonial ↓';
    }
  });
});
