const videoStates = new Map();
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function syncVideo(video) {
  const { active, visible } = videoStates.get(video);
  if (!active || !visible || document.hidden) video.pause();
}

const videoObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const state = videoStates.get(entry.target);
    if (!state) continue;
    state.visible = entry.intersectionRatio >= .5;
    syncVideo(entry.target);
  }
}, { threshold: .5 });

for (const project of document.querySelectorAll("[data-project]")) {
  const config = window.PORTFOLIO?.projects[project.dataset.project];
  if (!config) continue;

  const repo = project.querySelector(".repo");
  if (config.repo) {
    const title = project.querySelector("h3").textContent;
    repo.href = config.repo;
    repo.setAttribute("aria-label", "View " + title + " on GitHub");
    repo.querySelector("span").textContent = "View on GitHub";
  }

  const bazaar = project.querySelector(".bazaar-link");
  if (bazaar && config.bazaar && window.PORTFOLIO.bazaarBadge) {
    bazaar.href = config.bazaar;
    bazaar.querySelector("img").src = window.PORTFOLIO.bazaarBadge;
    bazaar.hidden = false;
  }

  if (config.video) {
    const placeholder = project.querySelector(".video-placeholder");
    const media = placeholder.parentElement;
    const video = document.createElement("video");
    const screen = document.createElement("div");
    screen.className = "video-screen";
    const title = project.querySelector(".project-copy :is(h2, h3)").textContent;

    video.playsInline = true;
    video.defaultMuted = true;
    video.muted = true;
    video.preload = "none";
    video.setAttribute("aria-label", title + " demo");
    if (config.poster) video.poster = config.poster;
    if (config.width && config.height) {
      media.style.setProperty("--video-ratio", config.width + " / " + config.height);
    }
    video.addEventListener("loadedmetadata", () => {
      if (video.videoWidth && video.videoHeight) {
        media.style.setProperty("--video-ratio", video.videoWidth + " / " + video.videoHeight);
      }
    });

    media.classList.add("video-media");
    screen.append(video);
    if (config.poster) {
      const poster = document.createElement("img");
      poster.className = "video-poster";
      poster.alt = "";
      poster.src = config.poster;
      screen.append(poster);

      video.addEventListener("playing", () => {
        if (typeof video.requestVideoFrameCallback === "function") {
          video.requestVideoFrameCallback(() => { poster.hidden = true; });
        } else {
          poster.hidden = true;
        }
      }, { once: true });
    }

    const state = { active: !project.closest("[data-carousel]"), visible: false };
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "video-toggle";

    const timeline = document.createElement("div");
    timeline.className = "video-timeline";
    const seek = document.createElement("input");
    seek.type = "range";
    seek.min = "0";
    seek.max = "0";
    seek.step = "any";
    seek.setAttribute("aria-label", title + " video position");
    const timing = document.createElement("span");
    timing.className = "video-timing";
    const track = document.createElement("div");
    track.className = "video-seek";
    track.append(seek);
    timeline.append(track, toggle, timing);

    function formatTime(seconds) {
      const whole = Math.max(0, Math.ceil(seconds));
      return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
    }

    function updateTimeline() {
      const knownDuration = Number.isFinite(video.duration) && video.duration > 0;
      seek.disabled = !knownDuration;
      seek.max = knownDuration ? video.duration : 0;
      seek.value = video.currentTime;
      const progress = knownDuration ? Math.min(100, 100 * video.currentTime / video.duration) : 0;
      seek.style.setProperty("--played", progress + "%");
      timing.textContent = knownDuration
        ? formatTime(video.currentTime) + " / " + formatTime(video.duration)
        : (video.hasAttribute("src") ? "Loading…" : "0:00 / –:––");
      if (knownDuration) seek.setAttribute("aria-valuetext", formatTime(video.currentTime) + " of " + formatTime(video.duration));
    }

    function updateToggle() {
      const paused = video.paused || video.ended;
      toggle.dataset.state = paused ? "play" : "pause";
      toggle.setAttribute("aria-label", (paused ? "Play " : "Pause ") + title + " demo");
    }
    for (const event of ["play", "pause", "ended"]) {
      video.addEventListener(event, updateToggle);
    }
    for (const event of ["loadedmetadata", "durationchange", "timeupdate", "ended"]) {
      video.addEventListener(event, updateTimeline);
    }
    seek.addEventListener("input", () => { video.currentTime = Number(seek.value); });
    toggle.addEventListener("click", () => {
      if (video.paused || video.ended) {
        if (!video.hasAttribute("src")) video.src = config.video;
        if (video.ended) video.currentTime = 0;
        updateTimeline();
        video.play().catch(updateToggle);
      } else {
        video.pause();
      }
    });
    updateToggle();
    updateTimeline();
    media.replaceChildren(screen, timeline);

    video.addEventListener("error", () => {
      placeholder.lastElementChild.textContent = "Demo video unavailable";
      media.classList.remove("video-media");
      media.replaceChildren(placeholder);
      videoObserver.unobserve(video);
      videoStates.delete(video);
    }, { once: true });

    videoStates.set(video, state);
    videoObserver.observe(video);
  }
}

for (const carousel of document.querySelectorAll("[data-carousel]")) {
  const track = carousel.querySelector(".project-list");
  const slides = [...track.children];
  const controls = carousel.querySelector(".carousel-controls");
  const dots = carousel.querySelector(".carousel-dots");
  const links = [...carousel.querySelectorAll(".project-index a")];
  let activeIndex = -1;

  const indicators = slides.map((slide, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Show " + slide.querySelector("h3").textContent);
    button.setAttribute("aria-controls", track.id);
    button.addEventListener("click", () => selectSlide(index));
    dots.append(button);
    return button;
  });

  function slideOffset(slide) {
    return slide.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft;
  }

  function showSlide(index, instant = false) {
    if (!slides[index]) return;
    track.scrollTo({
      left: slideOffset(slides[index]),
      behavior: instant || reducedMotion.matches ? "instant" : "smooth"
    });
  }

  function selectSlide(index) {
    if (!slides[index]) return;
    history.replaceState(null, "", "#" + slides[index].id);
    showSlide(index);
  }

  links.forEach((link, index) => link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectSlide(index);
  }));

  function showLinkedSlide() {
    const index = slides.findIndex(slide => "#" + slide.id === location.hash);
    if (index >= 0) {
      showSlide(index, true);
      syncSlides();
    }
  }

  function syncSlides() {
    const index = slides.reduce((nearest, slide, candidate) =>
      Math.abs(slideOffset(slide) - track.scrollLeft) <
        Math.abs(slideOffset(slides[nearest]) - track.scrollLeft) ? candidate : nearest, 0);
    if (index === activeIndex) return;
    activeIndex = index;
    for (const choices of [indicators, links]) {
      choices.forEach((choice, position) => {
        if (position === index) choice.setAttribute("aria-current", "true");
        else choice.removeAttribute("aria-current");
      });
    }
    for (const [slideIndex, slide] of slides.entries()) {
      const isActive = slideIndex === index;
      if (!isActive && slide.contains(document.activeElement)) track.focus({ preventScroll: true });
      slide.inert = !isActive;
      const video = slide.querySelector("video");
      const state = videoStates.get(video);
      if (!state) continue;
      const wasActive = state.active;
      state.active = isActive;
      syncVideo(video);
      if (wasActive && !state.active && video.readyState > 0) video.currentTime = 0;
    }
  }

  track.addEventListener("scroll", syncSlides, { passive: true });
  track.addEventListener("keydown", event => {
    if (event.target !== track) return;
    const target = { ArrowLeft: activeIndex - 1, ArrowRight: activeIndex + 1, Home: 0, End: slides.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectSlide(target);
  });
  window.addEventListener("hashchange", showLinkedSlide);
  controls.hidden = slides.length < 2;
  showLinkedSlide();
  syncSlides();
}

window.addEventListener("pagehide", () => {
  for (const video of document.querySelectorAll("video")) video.pause();
});

for (const event of ["visibilitychange", "pageshow"]) {
  window.addEventListener(event, () => {
    for (const video of videoStates.keys()) syncVideo(video);
  });
}
