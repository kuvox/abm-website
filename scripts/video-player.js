// Shared video player. Any element with [data-video-player] that wraps a
// <video data-src="..."> gets the same controls everywhere: silent autoplay
// while on screen, a play/pause button, and a "Watch with sound" button.
// Button clicks are pushed to the dataLayer for GTM / GA4:
//   video_play, video_pause, video_sound_on, video_sound_off
(function () {
  var wraps = document.querySelectorAll('[data-video-player]');
  if (!wraps.length) return;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SOUND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path class="lp-sound-off" d="m16 9 5 6m0-6-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="lp-sound-on" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span class="lp-sound-label">Watch with sound</span>';
  var TOGGLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="lp-ic-play" d="M8 5v14l11-7z" fill="currentColor"/><path class="lp-ic-pause" d="M7 5h4v14H7zm6 0h4v14h-4z" fill="currentColor"/></svg>';
  var players = [];

  function track(name, v) {
    var d = v.duration, ok = isFinite(d) && d > 0;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: name,
      video_title: v.getAttribute('aria-label') || '',
      video_url: (v.dataset.src || v.currentSrc || '').split('/').pop(),
      video_provider: 'self-hosted',
      video_current_time: Math.round(v.currentTime || 0),
      video_duration: ok ? Math.round(d) : 0,
      video_percent: ok ? Math.round((v.currentTime / d) * 100) : 0
    });
  }

  function button(wrap, cls, html) {
    var el = wrap.querySelector('.' + cls);
    if (el) return el;
    el = document.createElement('button');
    el.type = 'button';
    el.className = cls;
    el.innerHTML = html;
    wrap.appendChild(el);
    return el;
  }

  Array.prototype.forEach.call(wraps, function (wrap) {
    var v = wrap.querySelector('video');
    if (!v) return;
    v.removeAttribute('controls');
    v.muted = true;
    var b = button(wrap, 'lp-sound', SOUND), t = button(wrap, 'lp-toggle', TOGGLE);
    var userPaused = false, visible = false;

    function load() { if (!v.src && v.dataset.src) v.src = v.dataset.src; }
    function play() { load(); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    function syncToggle() {
      var on = !v.paused && !v.ended;
      t.classList.toggle('is-playing', on);
      t.setAttribute('aria-label', on ? 'Pause video' : 'Play video');
    }
    function syncSound() {
      var on = !v.muted;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.querySelector('.lp-sound-label').textContent = on ? 'Mute' : 'Watch with sound';
    }
    ['play', 'playing', 'pause', 'ended'].forEach(function (e) { v.addEventListener(e, syncToggle); });
    v.addEventListener('volumechange', syncSound);
    syncToggle(); syncSound();

    t.addEventListener('click', function () {
      if (v.paused || v.ended) { userPaused = false; play(); track('video_play', v); }
      else { userPaused = true; v.pause(); track('video_pause', v); }
    });
    b.addEventListener('click', function () {
      var on = v.muted;
      if (on) {
        // Only one video talks at a time
        players.forEach(function (o) { if (o !== v) o.muted = true; });
        v.muted = false; v.currentTime = 0; userPaused = false; play();
      } else { v.muted = true; }
      syncSound();
      track(on ? 'video_sound_on' : 'video_sound_off', v);
    });

    // Silent autoplay while on screen; pause when scrolled away
    function watch() {
      if (!('IntersectionObserver' in window)) { if (!calm) play(); return; }
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          visible = e.isIntersecting;
          if (visible) {
            if (!calm && !userPaused && !v.ended && v.paused) play();
          } else if (!v.paused) { v.pause(); }
        });
      }, { threshold: 0.25 }).observe(wrap);
    }
    if (document.readyState === 'complete') watch(); else window.addEventListener('load', watch);
    players.push(v);
  });
})();
