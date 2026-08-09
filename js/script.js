(() => {
  'use strict';

  const grid = document.getElementById('grid');
  const overlay = document.getElementById('overlay');
  const closeBtn = document.getElementById('closeBtn');
  const focusedImg = document.getElementById('focusedImg');
  const likeBtn = document.getElementById('likeBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const flipClone = document.getElementById('flipClone');

  const LIKES_KEY = 'doodleCats.likes';
  const FLIP_MS = 550;

  let cats = [];
  let tiles = [];
  let openIndex = -1;
  let scrollY = 0;

  const getLikes = () => {
    try { return JSON.parse(localStorage.getItem(LIKES_KEY)) || {}; }
    catch { return {}; }
  };
  const saveLikes = (likes) => {
    try { localStorage.setItem(LIKES_KEY, JSON.stringify(likes)); } catch {}
  };

  function buildGrid(items) {
    const frag = document.createDocumentFragment();
    items.forEach((cat, i) => {
      const tile = document.createElement('button');
      tile.className = 'tile';
      tile.type = 'button';
      tile.setAttribute('aria-label', 'Open doodle cat');

      const img = document.createElement('img');
      img.src = cat.src;
      img.alt = cat.alt;
      img.loading = i < 8 ? 'eager' : 'lazy';
      img.decoding = 'async';

      tile.appendChild(img);
      tile.addEventListener('click', () => openCat(i));
      frag.appendChild(tile);
      tiles.push(tile);
    });
    grid.appendChild(frag);
  }

  function lockScroll() {
    scrollY = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
  }

  function unlockScroll() {
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    window.scrollTo(0, scrollY);
  }

  function setDimmed(exceptTile) {
    tiles.forEach((t) => {
      if (t === exceptTile) {
        t.classList.add('is-source');
      } else {
        t.classList.add('is-dimmed');
      }
    });
  }

  function clearDimmed() {
    tiles.forEach((t) => {
      t.classList.remove('is-dimmed');
      t.classList.remove('is-source');
    });
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = src;
      if (img.complete) resolve();
    });
  }

  async function openCat(index) {
    if (openIndex !== -1) return;
    openIndex = index;
    const cat = cats[index];
    const tile = tiles[index];
    const sourceImg = tile.querySelector('img');

    const startRect = sourceImg.getBoundingClientRect();
    const tileRadius = parseFloat(getComputedStyle(tile).borderRadius) || 14;

    lockScroll();

    // Position + show the flying clone at the start rect
    flipClone.src = cat.src;
    flipClone.hidden = false;
    flipClone.style.transition = 'none';
    flipClone.style.width = `${startRect.width}px`;
    flipClone.style.height = `${startRect.height}px`;
    flipClone.style.transform = `translate(${startRect.left}px, ${startRect.top}px)`;
    flipClone.style.borderRadius = `${tileRadius}px`;
    // force reflow so the "none" transition actually applies before we animate
    // eslint-disable-next-line no-unused-expressions
    flipClone.offsetHeight;

    setDimmed(tile);

    // Prep focused view (invisible) so we can measure its natural target rect
    focusedImg.src = cat.src;
    focusedImg.alt = cat.alt;
    overlay.hidden = false;
    overlay.classList.add('is-open');

    updateLikeUI(cat);
    downloadBtn.href = cat.src;
    downloadBtn.setAttribute('download', cat.src.split('/').pop());

    await loadImage(cat.src);
    // let layout settle one frame so focusedImg has its final box
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const targetRect = focusedImg.getBoundingClientRect();
    const dx = targetRect.left - startRect.left;
    const dy = targetRect.top - startRect.top;
    const sx = targetRect.width / startRect.width;
    const sy = targetRect.height / startRect.height;
    const targetRadius = 18;

    requestAnimationFrame(() => {
      flipClone.style.transition = `transform ${FLIP_MS}ms var(--ease), border-radius ${FLIP_MS}ms var(--ease)`;
      flipClone.style.transform = `translate(${startRect.left + dx}px, ${startRect.top + dy}px) scale(${sx}, ${sy})`;
      flipClone.style.borderRadius = `${targetRadius / Math.max(sx, 0.001)}px`;
    });

    window.setTimeout(() => {
      flipClone.hidden = true;
      overlay.classList.add('is-settled');
    }, FLIP_MS);
  }

  function closeCat() {
    if (openIndex === -1) return;
    const index = openIndex;
    const cat = cats[index];
    const tile = tiles[index];
    const sourceImg = tile.querySelector('img');

    const startRect = focusedImg.getBoundingClientRect();
    const targetRect = sourceImg.getBoundingClientRect();
    const tileRadius = parseFloat(getComputedStyle(tile).borderRadius) || 14;

    overlay.classList.remove('is-settled');

    flipClone.src = cat.src;
    flipClone.hidden = false;
    flipClone.style.transition = 'none';
    flipClone.style.width = `${startRect.width}px`;
    flipClone.style.height = `${startRect.height}px`;
    flipClone.style.transform = `translate(${startRect.left}px, ${startRect.top}px)`;
    flipClone.style.borderRadius = '18px';
    // eslint-disable-next-line no-unused-expressions
    flipClone.offsetHeight;

    const sx = targetRect.width / startRect.width;
    const sy = targetRect.height / startRect.height;

    requestAnimationFrame(() => {
      flipClone.style.transition = `transform ${FLIP_MS}ms var(--ease), border-radius ${FLIP_MS}ms var(--ease)`;
      flipClone.style.transform = `translate(${targetRect.left}px, ${targetRect.top}px) scale(${sx}, ${sy})`;
      flipClone.style.borderRadius = `${tileRadius / Math.max(sx, 0.001)}px`;
    });

    window.setTimeout(() => {
      overlay.classList.remove('is-open');
      overlay.hidden = true;
      flipClone.hidden = true;
      clearDimmed();
      unlockScroll();
      openIndex = -1;
    }, FLIP_MS);
  }

  function updateLikeUI(cat) {
    const likes = getLikes();
    const liked = !!likes[cat.src];
    likeBtn.classList.toggle('is-liked', liked);
    likeBtn.setAttribute('aria-pressed', String(liked));
  }

  function toggleLike() {
    if (openIndex === -1) return;
    const cat = cats[openIndex];
    const likes = getLikes();
    likes[cat.src] = !likes[cat.src];
    if (!likes[cat.src]) delete likes[cat.src];
    saveLikes(likes);
    updateLikeUI(cat);
    likeBtn.classList.remove('bump');
    // eslint-disable-next-line no-unused-expressions
    likeBtn.offsetWidth;
    likeBtn.classList.add('bump');
  }

  closeBtn.addEventListener('click', closeCat);
  overlay.querySelector('.backdrop').addEventListener('click', closeCat);
  likeBtn.addEventListener('click', toggleLike);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCat();
  });

  fetch('manifest.json')
    .then((r) => r.json())
    .then((data) => {
      cats = data;
      buildGrid(cats);
    })
    .catch(() => {
      grid.innerHTML = '<p style="text-align:center;color:#8A8478;padding:40px;">Could not load the doodles.</p>';
    });
})();
