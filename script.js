const media = window.matchMedia("(max-width: 900px)");
const reducedMotionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");

document.documentElement.classList.add("js");

initTicker();
initRevealOnScroll();
setupStageSlider();
setupParticipantsCarousel();

function initTicker() {
  document.querySelectorAll(".ticker__track").forEach((track) => {
    const [sourceGroup, cloneGroup] = track.querySelectorAll(".ticker__group");

    if (sourceGroup && cloneGroup) {
      cloneGroup.innerHTML = sourceGroup.innerHTML;
    }
  });
}

function setupStageSlider() {
  const track = document.getElementById("stages-track");
  const prevButton = document.getElementById("stages-prev");
  const nextButton = document.getElementById("stages-next");
  const dotsRoot = document.getElementById("stages-dots");
  const controls = document.querySelector(".stages-slider__controls");
  const originalCards = Array.from(track.querySelectorAll(".stage-card"));
  const mobileSlides = groupCardsByMobileSlide(originalCards);
  let totalSlides = mobileSlides.length;
  let activeIndex = 0;
  let dots = [];

  function groupCardsByMobileSlide(cards) {
    const groups = new Map();

    cards.forEach((card) => {
      const slideKey = card.dataset.mobileSlide;

      if (!slideKey) {
        return;
      }

      if (!groups.has(slideKey)) {
        groups.set(slideKey, []);
      }

      groups.get(slideKey).push(card);
    });

    return [...groups.values()];
  }

  function createMobileStageSlide(group) {
    const slide = document.createElement("div");
    slide.className = "stages-slide";

    const mobileCard = document.createElement("article");
    mobileCard.className = "stage-card";

    const entries = document.createElement("div");
    entries.className = "stage-card__entries";

    group.forEach((card) => {
      const sourceEntry = card.querySelector(".stage-card__inner");

      if (!sourceEntry) {
        return;
      }

      const entry = sourceEntry.cloneNode(true);
      entry.classList.add("stage-card__entry");
      entries.append(entry);
    });

    mobileCard.append(entries);
    slide.append(mobileCard);

    return slide;
  }

  function buildMobileStageTrack() {
    const fragment = document.createDocumentFragment();

    mobileSlides.forEach((group) => {
      fragment.append(createMobileStageSlide(group));
    });

    track.replaceChildren(fragment);
  }

  function buildDesktopStageTrack() {
    track.replaceChildren(...originalCards.map((card) => card.cloneNode(true)));
  }

  function renderDots() {
    dotsRoot.innerHTML = Array.from({ length: totalSlides })
      .map(
        (_, index) => `
          <button
            class="slider-dots__dot ${index === activeIndex ? "slider-dots__dot--active" : ""}"
            type="button"
            aria-label="Перейти к слайду ${index + 1}"
            data-slide-index="${index}"
          ></button>
        `,
      )
      .join("");

    dots = [...dotsRoot.querySelectorAll("[data-slide-index]")];

    dots.forEach((dot) => {
      dot.addEventListener("click", () => {
        if (!media.matches) {
          return;
        }

        activeIndex = Number(dot.dataset.slideIndex);
        updateStageSlider();
      });
    });
  }

  function buildStageTrack() {
    if (media.matches) {
      buildMobileStageTrack();
      totalSlides = mobileSlides.length;
    } else {
      buildDesktopStageTrack();
      totalSlides = originalCards.length;
      activeIndex = 0;
    }

    renderDots();
  }

  function updateStageSlider() {
    if (!media.matches) {
      controls.hidden = true;
      track.style.transform = "";
      prevButton.disabled = false;
      nextButton.disabled = false;
      return;
    }

    controls.hidden = false;
    track.style.transform = `translateX(-${activeIndex * 100}%)`;
    prevButton.disabled = activeIndex === 0;
    nextButton.disabled = activeIndex === totalSlides - 1;

    dots.forEach((dot, index) => {
      dot.classList.toggle("slider-dots__dot--active", index === activeIndex);
    });
  }

  prevButton.addEventListener("click", () => {
    if (activeIndex > 0) {
      activeIndex -= 1;
      updateStageSlider();
    }
  });

  nextButton.addEventListener("click", () => {
    if (activeIndex < totalSlides - 1) {
      activeIndex += 1;
      updateStageSlider();
    }
  });

  media.addEventListener("change", () => {
    activeIndex = 0;
    buildStageTrack();
    updateStageSlider();
  });

  buildStageTrack();
  updateStageSlider();
}

function setupParticipantsCarousel() {
  const track = document.getElementById("participants-track");
  const prevButton = document.getElementById("participants-prev");
  const nextButton = document.getElementById("participants-next");
  const currentCounter = document.getElementById("participants-current");
  const totalCounter = document.getElementById("participants-total");
  const originalCards = Array.from(track.querySelectorAll(".participant-card"));

  const state = {
    currentIndex: 0,
    visibleCount: getParticipantsVisibleCount(),
    slideWidth: 0,
    gap: 20,
    isAnimating: false,
    autoplayId: null,
    animationTimeoutId: null,
    queuedDirection: 0,
  };

  const totalParticipants = originalCards.length;

  totalCounter.textContent = String(totalParticipants);

  function getParticipantsVisibleCount() {
    if (window.innerWidth <= 900) {
      return 1;
    }

    if (window.innerWidth <= 1100) {
      return 2;
    }

    return 3;
  }

  function buildTrack() {
    state.visibleCount = getParticipantsVisibleCount();
    const clonesBefore = originalCards
      .slice(-state.visibleCount)
      .map((card) => createParticipantCard(card, true));
    const baseCards = originalCards.map((card) => createParticipantCard(card, false));
    const clonesAfter = originalCards
      .slice(0, state.visibleCount)
      .map((card) => createParticipantCard(card, true));

    track.replaceChildren(...clonesBefore, ...baseCards, ...clonesAfter);

    requestAnimationFrame(() => {
      const firstCard = track.querySelector(".participant-card");
      if (!firstCard) {
        return;
      }

      const trackStyles = getComputedStyle(track);
      state.gap = parseFloat(trackStyles.columnGap || trackStyles.gap || 20);
      state.slideWidth = firstCard.getBoundingClientRect().width + state.gap;
      state.currentIndex = state.visibleCount;
      jumpToIndex(state.currentIndex);
      updateCounter();
    });
  }

  function moveToIndex(index) {
    track.style.transform = `translateX(-${index * state.slideWidth}px)`;
  }

  function createParticipantCard(card, isClone) {
    const nextCard = card.cloneNode(true);

    if (isClone) {
      nextCard.setAttribute("aria-hidden", "true");
      nextCard.inert = true;
      nextCard.querySelectorAll("a, button, input, select, textarea, [tabindex]").forEach((element) => {
        element.setAttribute("tabindex", "-1");
      });
    } else {
      nextCard.removeAttribute("aria-hidden");
      nextCard.inert = false;
      nextCard.querySelectorAll("[tabindex='-1']").forEach((element) => {
        element.removeAttribute("tabindex");
      });
    }

    return nextCard;
  }

  function clearAnimationTimeout() {
    if (state.animationTimeoutId) {
      window.clearTimeout(state.animationTimeoutId);
      state.animationTimeoutId = null;
    }
  }

  function finishTransition() {
    if (state.currentIndex >= getMaxIndex()) {
      state.currentIndex = state.visibleCount;
      jumpToIndex(state.currentIndex);
      updateCounter();
    } else if (state.currentIndex < state.visibleCount) {
      state.currentIndex = totalParticipants;
      jumpToIndex(state.currentIndex);
      updateCounter();
    }

    state.isAnimating = false;
    clearAnimationTimeout();

    if (state.queuedDirection) {
      const queuedDirection = state.queuedDirection;
      state.queuedDirection = 0;
      goTo(queuedDirection);
    }
  }

  function jumpToIndex(index) {
    track.style.transition = "none";
    moveToIndex(index);
    track.getBoundingClientRect();
    track.style.transition = "";
  }

  function updateCounter() {
    const logicalIndex =
      ((state.currentIndex - state.visibleCount) % totalParticipants + totalParticipants) %
      totalParticipants;

    if (state.visibleCount === 3) {
      currentCounter.textContent = String(
        Math.min(logicalIndex + state.visibleCount, totalParticipants),
      );
      return;
    }

    if (state.visibleCount === 2) {
      currentCounter.textContent = String(
        Math.min(logicalIndex + state.visibleCount, totalParticipants),
      );
      return;
    }

    currentCounter.textContent = String(logicalIndex + 1);
  }

  function getStep() {
    if (state.visibleCount === 3) {
      return 3;
    }

    if (state.visibleCount === 2) {
      return 2;
    }

    return 1;
  }

  function getMaxIndex() {
    return totalParticipants + state.visibleCount;
  }

  function goTo(direction) {
    if (!state.slideWidth) {
      return;
    }

    if (state.isAnimating) {
      state.queuedDirection = direction;
      return;
    }

    state.isAnimating = true;
    state.queuedDirection = 0;
    state.currentIndex += direction * getStep();
    moveToIndex(state.currentIndex);
    updateCounter();
    clearAnimationTimeout();
    state.animationTimeoutId = window.setTimeout(finishTransition, 520);
  }

  function stopAutoplay() {
    if (state.autoplayId) {
      window.clearInterval(state.autoplayId);
      state.autoplayId = null;
    }
  }

  function tickAutoplay() {
    if (state.isAnimating) {
      return;
    }

    goTo(1);
  }

  function startAutoplay() {
    stopAutoplay();
    if (reducedMotionMedia.matches) {
      return;
    }

    state.autoplayId = window.setInterval(tickAutoplay, 4000);
  }

  function resetAutoplay() {
    startAutoplay();
  }

  prevButton.addEventListener("click", () => {
    goTo(-1);
    resetAutoplay();
  });

  nextButton.addEventListener("click", () => {
    goTo(1);
    resetAutoplay();
  });

  track.addEventListener("transitionend", (event) => {
    if (event.target !== track || event.propertyName !== "transform" || !state.isAnimating) {
      return;
    }

    finishTransition();
  });

  media.addEventListener("change", () => {
    buildTrack();
    startAutoplay();
  });

  reducedMotionMedia.addEventListener("change", () => {
    if (reducedMotionMedia.matches) {
      stopAutoplay();
      return;
    }

    startAutoplay();
  });

  window.addEventListener("resize", debounce(buildTrack, 120));

  buildTrack();
  startAutoplay();
}

function initRevealOnScroll() {
  const revealElements = document.querySelectorAll(".reveal");

  if (!revealElements.length) {
    return;
  }

  if (reducedMotionMedia.matches || !("IntersectionObserver" in window)) {
    revealElements.forEach((element) => {
      element.classList.add("is-visible");
    });
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    {
      threshold: 0.2,
      rootMargin: "0px 0px -40px 0px",
    },
  );

  revealElements.forEach((element) => {
    observer.observe(element);
  });
}

function debounce(callback, delay) {
  let timeoutId = 0;

  return () => {
    window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => {
      callback();
    }, delay);
  };
}
