(function(){
  'use strict';
  var AR = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  function ar(n){ return String(n).split('').map(function(c){ return /\d/.test(c) ? AR[+c] : c; }).join(''); }
  function fmt(s){
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s/60), sec = Math.floor(s%60);
    return ar(m) + ':' + ar(sec < 10 ? '0'+sec : sec);
  }

  var players = [].slice.call(document.querySelectorAll('.player'));
  var chapters = players.map(function(p){
    return { el: p, src: p.getAttribute('data-src'), title: p.getAttribute('data-title') || '',
             name: p.querySelector('.name'), play: p.querySelector('.play'), track: p.querySelector('.track'),
             fill: p.querySelector('.fill'), cur: p.querySelector('.cur'), dur: p.querySelector('.dur'),
             rate: p.querySelector('.rate') };
  });
  var audio = new Audio();
  audio.preload = 'none';
  var current = -1;
  var rates = [1, 1.25, 1.5];
  var rateIdx = 0;

  var mini = document.getElementById('mini');
  var miniTitle = mini.querySelector('.t');
  var miniBar = mini.querySelector('.bar span');
  var miniPlay = mini.querySelector('.play');
  var miniTrack = mini.querySelector('.bar');

  function icon(el, playing){
    el.innerHTML = playing
      ? '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.53.85l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 8 5.5Z"/></svg>';
  }
  players.forEach(function(p){ icon(p.querySelector('.play'), false); });
  icon(miniPlay, false);

  function setPending(i, on){
    var c = chapters[i];
    if (!c) return;
    c.el.classList.toggle('pending', !!on);
    c.name.textContent = on ? 'الصوت بيتجهّز — النص كامل تحت' : (c.title || 'استمع للمحور');
  }

  function updateUI(){
    chapters.forEach(function(c, i){
      var active = (i === current);
      icon(c.play, active && !audio.paused);
      c.fill.style.width = active ? (audio.duration ? (audio.currentTime/audio.duration*100) + '%' : '0%') : '0%';
      c.cur.textContent = active ? fmt(audio.currentTime) : '٠:٠٠';
      c.dur.textContent = active && audio.duration ? fmt(audio.duration) : (c.dur.getAttribute('data-d') || '—');
    });
    var playing = current > -1 && !audio.paused;
    icon(miniPlay, playing);
    if (current > -1){
      miniTitle.textContent = chapters[current].title || '';
      miniBar.style.width = audio.duration ? (audio.currentTime/audio.duration*100) + '%' : '0%';
    }
  }

  function play(i){
    if (i < 0 || i >= chapters.length) return;
    var c = chapters[i];
    if (c.el.classList.contains('pending')) return;
    if (i !== current){
      current = i;
      audio.src = c.src;
      audio.playbackRate = rates[rateIdx];
      mini.classList.add('on');
    }
    var p = audio.play();
    if (p && p.catch) p.catch(function(){ /* autoplay blocked or missing file */ });
    updateUI();
  }

  function toggle(i){
    if (i === current && !audio.paused){ audio.pause(); updateUI(); return; }
    play(i);
  }

  chapters.forEach(function(c, i){
    c.play.addEventListener('click', function(){ toggle(i); });
    c.track.addEventListener('click', function(e){
      if (i !== current || !audio.duration) return;
      var r = c.track.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width;
      audio.currentTime = Math.max(0, Math.min(1, x)) * audio.duration;
      updateUI();
    });
    c.rate.addEventListener('click', function(){
      rateIdx = (rateIdx + 1) % rates.length;
      audio.playbackRate = rates[rateIdx];
      c.rate.textContent = ar(rates[rateIdx]) + '×';
      updateUI();
    });
    audio.addEventListener('error', function(){
      if (current === i) setPending(i, true);
    });
  });

  audio.addEventListener('timeupdate', updateUI);
  audio.addEventListener('play', updateUI);
  audio.addEventListener('pause', updateUI);
  audio.addEventListener('loadedmetadata', updateUI);
  audio.addEventListener('ended', function(){
    var next = current + 1;
    if (next < chapters.length && !chapters[next].el.classList.contains('pending')) play(next);
    else updateUI();
  });

  miniPlay.addEventListener('click', function(){
    if (current < 0) play(0);
    else if (audio.paused) play(current);
    else { audio.pause(); updateUI(); }
  });
  miniTrack.addEventListener('click', function(e){
    if (!audio.duration) return;
    var r = miniTrack.getBoundingClientRect();
    audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left)/r.width)) * audio.duration;
    updateUI();
  });
  mini.querySelector('.close').addEventListener('click', function(){
    audio.pause(); mini.classList.remove('on'); updateUI();
  });

  // hero button
  var playAll = document.getElementById('playAll');
  if (playAll) playAll.addEventListener('click', function(){
    var first = chapters.findIndex(function(c){ return !c.el.classList.contains('pending'); });
    play(first < 0 ? 0 : first);
    var target = chapters[first < 0 ? 0 : first];
    if (target) target.el.scrollIntoView({behavior:'smooth', block:'center'});
  });

  // probe each audio file; mark missing ones as pending
  chapters.forEach(function(c, i){
    fetch(c.src, {method:'HEAD'}).then(function(r){
      if (!r.ok) setPending(i, true);
    }).catch(function(){ setPending(i, true); });
  });

  // chips + reading progress
  var chips = [].slice.call(document.querySelectorAll('.chip'));
  var sections = chips.map(function(ch){
    var id = ch.getAttribute('href');
    return id && id.charAt(0) === '#' ? document.querySelector(id) : null;
  });
  var ticking = false;
  function onScroll(){
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    var pct = max > 0 ? (h.scrollTop / max) * 100 : 0;
    document.querySelector('.progress span').style.width = pct + '%';
    var best = -1, bestTop = -1e9;
    sections.forEach(function(s, i){
      if (!s) return;
      var top = s.getBoundingClientRect().top - 120;
      if (top <= 0 && top > bestTop){ bestTop = top; best = i; }
    });
    chips.forEach(function(c, i){ c.classList.toggle('on', i === best); });
    ticking = false;
  }
  window.addEventListener('scroll', function(){
    if (!ticking){ ticking = true; requestAnimationFrame(onScroll); }
  }, {passive:true});
  onScroll();
})();

/* follow playback: when the next segment starts on its own, bring its section into view */
(function () {
  var lastSrc = null, userAt = 0;
  function markUser() { userAt = Date.now(); }
  ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown'].forEach(function (t) {
    document.addEventListener(t, markUser, { passive: true, capture: true });
  });
  function goTo(target) {
    var sc = null, p = target.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      var cs = window.getComputedStyle(p);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && p.scrollHeight > p.clientHeight + 4) { sc = p; break; }
      p = p.parentElement;
    }
    if (sc) {
      var top = target.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
      try { sc.scrollTo({ top: top, behavior: 'smooth' }); } catch (e) { sc.scrollTop = top; }
      setTimeout(function () { if (Math.abs(sc.scrollTop - top) > 6) sc.scrollTop = top; }, 500);
    } else {
      var y = target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0);
      try { window.scrollTo({ top: y, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, y); }
      setTimeout(function () {
        if (Math.abs((window.pageYOffset || document.documentElement.scrollTop || 0) - y) > 6) window.scrollTo(0, y);
      }, 500);
    }
  }
  function hook(a) {
    if (!a || a.__follow) return;
    a.__follow = true;
    a.addEventListener('play', function () {
      var src = a.src || a.currentSrc || '';
      if (!src || src === lastSrc) return;
      lastSrc = src;
      var f;
      try { f = decodeURIComponent(src.split('/').pop()); } catch (err) { f = src.split('/').pop(); }
      var el = null;
      var all = document.querySelectorAll('[data-src],[data-file]');
      for (var i = 0; i < all.length; i++) {
        var v = all[i].getAttribute('data-src') || all[i].getAttribute('data-file') || '';
        if (v === f || v.slice(-(f.length + 1)) === '/' + f) { el = all[i]; break; }
      }
      if (!el) return;
      if (Date.now() - userAt < 8000) return;
      var target = el.closest('article, section') || el;
      setTimeout(function () { goTo(target); }, 120);
    });
  }
  var op = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { try { hook(this); } catch (e) {} return op.apply(this, arguments); };
  Array.prototype.forEach.call(document.querySelectorAll('audio,video'), hook);
})();
