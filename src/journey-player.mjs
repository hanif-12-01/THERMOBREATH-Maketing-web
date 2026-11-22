export function activateJourney(section) {
  const video = section.querySelector('[data-journey-video]');
  const play = section.querySelector('[data-journey-play]');
  if (!(video instanceof HTMLVideoElement) || !play) return;

  const cover = section.querySelector('[data-journey-cover]');
  const status = section.querySelector('[data-journey-status]');
  const error = section.querySelector('[data-journey-error]');
  const chapterHeading = section.querySelector('[data-journey-chapter-heading]');
  const chapters = [...section.querySelectorAll('[data-journey-seek]')];
  let pendingTime;
  let failed = false;

  const selectCurrentChapter = () => {
    const current = chapters.findLast((chapter) => Number(chapter.dataset.journeySeek) <= video.currentTime);
    for (const chapter of chapters) {
      chapter.toggleAttribute('data-current-chapter', chapter === current);
      if (chapter === current) chapter.setAttribute('aria-current', 'step');
      else chapter.removeAttribute('aria-current');
    }
  };

  const fail = () => {
    if (failed) return;
    failed = true;
    const restoreFocus = [video, play, ...chapters].includes(document.activeElement);
    video.hidden = true;
    cover.hidden = false;
    play.hidden = true;
    chapters.forEach((chapter) => { chapter.hidden = true; });
    chapterHeading.textContent = 'Enam adegan';
    status.textContent = '';
    error.hidden = false;
    if (restoreFocus) error.focus();
  };

  const start = (time, fromCover = false) => {
    if (failed) return;
    pendingTime = time;
    if (!video.hasAttribute('src')) {
      status.textContent = 'Memuat animatic…';
      video.poster = cover.querySelector('img').src;
      const captions = document.createElement('track');
      captions.kind = 'captions';
      captions.label = 'Bahasa Indonesia';
      captions.srclang = 'id';
      captions.src = video.dataset.captions;
      captions.default = true;
      video.append(captions);
      video.src = video.dataset.src;
    }

    cover.hidden = true;
    video.hidden = false;
    if (fromCover) video.focus({ preventScroll: true });
    else video.scrollIntoView({ block: 'nearest' });
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      video.currentTime = Math.min(time, video.duration);
      pendingTime = undefined;
      selectCurrentChapter();
    }

    video.play().catch((reason) => {
      if (reason.name === 'AbortError' || failed) return;
      if (reason.name === 'NotAllowedError') {
        status.textContent = 'Gunakan kontrol video untuk mulai memutar.';
      } else {
        fail();
      }
    });
  };

  video.addEventListener('loadedmetadata', () => {
    if (pendingTime !== undefined) {
      video.currentTime = Math.min(pendingTime, video.duration);
      pendingTime = undefined;
    }
    selectCurrentChapter();
  });
  video.addEventListener('playing', () => { status.textContent = ''; });
  video.addEventListener('pause', () => { status.textContent = ''; });
  video.addEventListener('waiting', () => { status.textContent = 'Memuat animatic…'; });
  video.addEventListener('timeupdate', selectCurrentChapter);
  video.addEventListener('error', fail);
  play.addEventListener('click', () => start(0, true));
  play.hidden = false;
  chapterHeading.textContent = 'Pilih adegan';
  for (const chapter of chapters) {
    chapter.addEventListener('click', () => start(Number(chapter.dataset.journeySeek)));
    chapter.hidden = false;
  }
}
