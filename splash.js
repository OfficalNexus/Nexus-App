(() => {
  'use strict';

  const layer = document.querySelector('.interaction-layer');
  const splash = document.querySelector('.splash');
  const particles = [...document.querySelectorAll('.stars i')];
  if (!layer || !splash) return;

  let audioContext = null;
  let masterGain = null;
  let pointerFrame = 0;
  let pointer = { x: 230, y: 150 };
  let lastClickAt = 0;

  function getAudio() {
    if (audioContext) return audioContext;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    try {
      audioContext = new AudioContext();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 0.055;
      masterGain.connect(audioContext.destination);
      return audioContext;
    } catch (_) {
      return null;
    }
  }

  function playTone(frequency, duration, type = 'sine', volume = 0.45, offset = 0) {
    const context = getAudio();
    if (!context || !masterGain) return;
    try {
      if (context.state === 'suspended') context.resume().catch(() => {});
      const start = context.currentTime + offset;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * 1.18), start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + Math.min(0.018, duration * .22));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(masterGain);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.025);
    } catch (_) { /* Audio is decorative and must never interrupt startup. */ }
  }

  function playMilestone(index) {
    const notes = [392, 494, 587, 659, 784];
    const frequency = notes[index] || 784;
    playTone(frequency, index === 4 ? .18 : .11, index === 4 ? 'triangle' : 'sine', index === 4 ? .62 : .36);
    if (index === 4) playTone(1047, .16, 'sine', .28, .06);
  }

  function scheduleProgressCues() {
    const milestones = [650, 2150, 3850, 4970, 5550];
    milestones.forEach((delay, index) => setTimeout(() => playMilestone(index), delay));
  }

  function updatePointer() {
    pointerFrame = 0;
    const rect = layer.getBoundingClientRect();
    const x = pointer.x - rect.left;
    const y = pointer.y - rect.top;
    const px = Math.max(0, Math.min(100, x / rect.width * 100));
    const py = Math.max(0, Math.min(100, y / rect.height * 100));
    splash.style.setProperty('--pointer-x', `${px}%`);
    splash.style.setProperty('--pointer-y', `${py}%`);

    particles.forEach((particle) => {
      const particleX = particle.offsetLeft + particle.offsetWidth / 2;
      const particleY = particle.offsetTop + particle.offsetHeight / 2;
      const dx = particleX - x;
      const dy = particleY - y;
      const distance = Math.hypot(dx, dy);
      if (distance > 105) {
        particle.style.setProperty('--particle-x', '0px');
        particle.style.setProperty('--particle-y', '0px');
        particle.style.scale = '1';
        return;
      }
      const force = (1 - distance / 105) * 18;
      const length = Math.max(1, distance);
      particle.style.setProperty('--particle-x', `${dx / length * force}px`);
      particle.style.setProperty('--particle-y', `${dy / length * force}px`);
      particle.style.scale = `${1 + (1 - distance / 105) * .8}`;
    });
  }

  function onPointerMove(event) {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (!pointerFrame) pointerFrame = requestAnimationFrame(updatePointer);
  }

  function createBurst(event) {
    const rect = layer.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const now = performance.now();
    if (now - lastClickAt < 85) return;
    lastClickAt = now;

    const ring = document.createElement('span');
    ring.className = 'click-burst';
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 700);

    for (let index = 0; index < 10; index += 1) {
      const particle = document.createElement('span');
      const angle = index / 10 * Math.PI * 2;
      const distance = 26 + Math.random() * 28;
      particle.className = 'click-particle';
      particle.style.left = `${x}px`;
      particle.style.top = `${y}px`;
      particle.style.setProperty('--burst-x', `${Math.cos(angle) * distance}px`);
      particle.style.setProperty('--burst-y', `${Math.sin(angle) * distance}px`);
      particle.style.setProperty('--particle-color', index % 3 === 0 ? 'var(--lime)' : index % 2 ? 'var(--violet)' : 'var(--cyan)');
      layer.appendChild(particle);
      setTimeout(() => particle.remove(), 680);
    }

    playTone(240 + Math.random() * 80, .075, 'triangle', .5);
    playTone(620 + Math.random() * 100, .09, 'sine', .28, .035);
  }

  layer.addEventListener('pointermove', onPointerMove, { passive: true });
  layer.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    getAudio();
    createBurst(event);
  });
  layer.addEventListener('pointerleave', () => {
    particles.forEach(particle => {
      particle.style.setProperty('--particle-x', '0px');
      particle.style.setProperty('--particle-y', '0px');
      particle.style.scale = '1';
    });
  });

  scheduleProgressCues();
})();
