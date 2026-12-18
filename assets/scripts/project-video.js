async function enableVideoSeeking(video) {
  const source = video.currentSrc || video.src || video.querySelector('source[src]')?.src;
  if (!source || !/^https?:/.test(source)) return;
  if (video.seekable.length && video.seekable.end(0) >= video.duration) return;

  try {
    const response = await fetch(source, { headers: { Range: 'bytes=0-0' } });
    if (response.status !== 200) {
      // A 206 response means the native player can already request individual ranges.
      await response.body?.cancel();
      return;
    }

    // Some static preview servers return the entire MP4 even for a one-byte request.
    // A local copy gives the native timeline random access on those servers.
    const file = await response.blob();
    const time = video.currentTime;
    const rate = video.playbackRate;
    const playing = !video.paused && !video.ended;
    video.src = URL.createObjectURL(file);
    video.load();
    if (time > 0) video.currentTime = time;
    video.playbackRate = rate;
    if (playing) await video.play();
  } catch {
    // A failed fetch leaves the original source in place. Playback can also be paused by the user.
  }
}

const projectVideo = document.querySelector('video[controls]');
if (projectVideo) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect();
      enableVideoSeeking(projectVideo);
    }
  }, { rootMargin: '300px' });
  observer.observe(projectVideo);
}
