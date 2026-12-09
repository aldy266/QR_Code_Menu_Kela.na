/* =========================================================
   MAIN.JS — SWAP TAB INSTAN 0ms (TANPA LAYAR KOSONG / GLITCH),
   ANIMASI MUNCUL SATU PER SATU, KILAS SENTUH HP, & TOMBOL ↑
========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  // ====== SAKLAR MODE DEMO ======
  // Ubah ke false saat pihak Kela.na sudah sepakat pakai resmi -> seluruh label & watermark DEMO hilang otomatis!
  const IS_DEMO_MODE = true;

  if (IS_DEMO_MODE) {
    document.body.classList.add('is-demo');
    if (document.querySelector('.welcome-screen')) {
      document.body.classList.add('is-demo-dark');
    }

    const ribbon = document.createElement('div');
    ribbon.className = 'demo-ribbon';
    ribbon.textContent = 'MODE DEMO  •  PRATINJAU MENU (BELUM UNTUK CETAK QR)';
    document.body.prepend(ribbon);

    const wm = document.createElement('div');
    wm.className = 'demo-watermark';
    wm.setAttribute('aria-hidden', 'true');
    wm.innerHTML = '<span>DEMO PREVIEW</span><span>DEMO PREVIEW</span><span>DEMO PREVIEW</span>';
    document.body.appendChild(wm);
  }

  const PAGE_ORDER = ['index', 'coffee', 'non-coffee', 'food', 'playbox'];
  const MENU_PAGES = ['coffee', 'non-coffee', 'food', 'playbox'];
  const shell = document.querySelector('.mobile-shell');
  const menuBody = document.querySelector('.menu-body');
  const tabLinks = Array.from(document.querySelectorAll('.tabs .tab-link'));
  const isLocalFile = window.location.protocol === 'file:';
  const isLocalHost = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
  const useCleanUrls = !isLocalFile && !isLocalHost;
  const canInstantSwap = Boolean(menuBody) && !isLocalFile;
  const pageCache = new Map();

  function normalizePage(pathStr) {
    const clean = (pathStr || '').split('?')[0].split('#')[0].replace(/\/+$/, '');
    const seg = clean.split('/').pop() || '';
    if (!seg || seg === '.' || seg === 'index' || seg === 'index.html') return 'index';
    return seg.replace(/\.html$/i, '');
  }

  function pageToUrl(pageKey) {
    if (pageKey === 'index') return useCleanUrls ? '/' : './';
    return useCleanUrls ? `/${pageKey}` : `${pageKey}.html`;
  }

  let currentPage = normalizePage(window.location.pathname);
  let swapToken = 0;
  let scrollTopBtn = null;

  // ====== HELPER 1: ANIMASI MUNCUL SATU PER SATU LANGSUNG DARI 0ms ======
  function prepareStaggerReveal(dir) {
    if (!menuBody) return;
    const revealNodes = menuBody.querySelectorAll('.barista-card, .playbox-hero, .rate-card, .sec-head, .menu-row');
    const totalCount = Math.max(revealNodes.length, 1);
    const stepMs = Math.round(Math.min(36, Math.max(16, 420 / totalCount)));

    revealNodes.forEach((node, idx) => {
      node.style.setProperty('--stagger-delay', `${idx * stepMs}ms`);
      node.classList.add('reveal-item');
      if (dir === 'right') node.classList.add('from-right');
      else if (dir === 'left') node.classList.add('from-left');
    });
  }

  // ====== HELPER 2: KILAS SENTUH LEMBUT DI HP (OPSI 2 — BEBAS NYANGKUT) ======
  function bindTouchGlow() {
    if (!menuBody) return;
    menuBody.querySelectorAll('.menu-row').forEach((row) => {
      let startY = 0;
      let moved = false;
      let clearTimer = null;

      row.addEventListener('touchstart', (e) => {
        if (!e.touches || !e.touches.length) return;
        startY = e.touches[0].clientY;
        moved = false;
      }, { passive: true });

      row.addEventListener('touchmove', (e) => {
        if (!e.touches || !e.touches.length) return;
        if (Math.abs(e.touches[0].clientY - startY) > 8) {
          moved = true;
          row.classList.remove('is-touched');
        }
      }, { passive: true });

      row.addEventListener('touchend', () => {
        if (moved) return;
        if (clearTimer) clearTimeout(clearTimer);
        row.classList.add('is-touched');
        clearTimer = setTimeout(() => {
          row.classList.remove('is-touched');
        }, 260);
      }, { passive: true });

      row.addEventListener('touchcancel', () => {
        row.classList.remove('is-touched');
      }, { passive: true });
    });
  }

  // ====== HELPER 3: PRE-FETCH & CACHE 4 HALAMAN MENU DI RAM SEGERA ======
  async function loadPageData(pageKey) {
    if (pageCache.has(pageKey)) return pageCache.get(pageKey);
    const fetchUrl = pageToUrl(pageKey);
    const res = await fetch(fetchUrl, { credentials: 'same-origin' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const main = doc.querySelector('.menu-body');
    if (!main) throw new Error('Menu body not found');
    const data = {
      title: doc.title || document.title,
      bodyHTML: main.innerHTML,
    };
    pageCache.set(pageKey, data);
    return data;
  }

  function updateActiveTab(targetPage) {
    tabLinks.forEach((a) => {
      const hrefPage = normalizePage(a.getAttribute('href') || '');
      a.classList.toggle('active', hrefPage === targetPage);
    });
  }

  function applySwappedPage(targetPage, data, dir, pushHistory) {
    if (scrollTopBtn) scrollTopBtn.classList.remove('is-visible');
    updateActiveTab(targetPage);

    // 1. Reset posisi scroll ke atas SEBELUM ubah tinggi DOM (anti loncat & anti kedip!)
    if (window.scrollY > 0) {
      window.scrollTo(0, 0);
    }

    // 2. Langsung tukar isi menu secara sinkron (0ms layar kosong!) + mulai cascade dari 0ms
    menuBody.innerHTML = data.bodyHTML;
    prepareStaggerReveal(dir);
    bindTouchGlow();

    document.title = data.title;
    currentPage = targetPage;

    if (pushHistory && history.pushState) {
      history.pushState({ page: targetPage }, '', pageToUrl(targetPage));
    }
  }

  if (canInstantSwap && MENU_PAGES.includes(currentPage)) {
    pageCache.set(currentPage, {
      title: document.title,
      bodyHTML: menuBody.innerHTML,
    });
    if (history.replaceState) {
      history.replaceState({ page: currentPage }, '', pageToUrl(currentPage));
    }
    MENU_PAGES.forEach((p) => {
      if (p !== currentPage) {
        loadPageData(p).catch(() => {});
      }
    });
  }

  // ====== 1. ANIMASI AWAL SAAT HALAMAN PERTAMA DIBUKA ======
  const initialDir = sessionStorage.getItem('kelana_nav_dir');
  if (initialDir) sessionStorage.removeItem('kelana_nav_dir');
  if (menuBody) {
    prepareStaggerReveal(initialDir || 'bottom');
    bindTouchGlow();
  }

  // ====== 2. PERBAIKAN BUG TOMBOL BACK DI IPHONE / SAFARI (bfcache) ======
  window.addEventListener('pageshow', () => {
    if (shell) shell.classList.remove('page-leaving');
    document.querySelectorAll('.cta-btn.is-tapped').forEach((el) => el.classList.remove('is-tapped'));
    if (menuBody) {
      menuBody.classList.remove('leave-to-left', 'leave-to-right', 'leave-to-down');
    }
  });

  // ====== 3. SWAP TAB INSTAN 0ms (SINKRON DARI CACHE, 0 LAYAR KOSONG!) ======
  async function swapMenuTab(targetPage, pushHistory = true) {
    if (!canInstantSwap) return false;
    if (targetPage === currentPage) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    }

    const myToken = ++swapToken;
    const prevIdx = PAGE_ORDER.indexOf(currentPage);
    const nextIdx = PAGE_ORDER.indexOf(targetPage);
    const dir = nextIdx > prevIdx ? 'right' : 'left';

    // Jalur super cepat: jika sudah ada di RAM (99% kasus), langsung tukar SINKRON 0ms!
    if (pageCache.has(targetPage)) {
      applySwappedPage(targetPage, pageCache.get(targetPage), dir, pushHistory);
      return true;
    }

    // Jalur cadangan jika pengguna klik sebelum pre-fetch selesai
    updateActiveTab(targetPage);
    try {
      const data = await loadPageData(targetPage);
      if (myToken !== swapToken) return false;
      applySwappedPage(targetPage, data, dir, pushHistory);
      return true;
    } catch {
      window.location.href = pageToUrl(targetPage);
      return false;
    }
  }

  if (canInstantSwap) {
    window.addEventListener('popstate', (event) => {
      const targetPage = (event.state && event.state.page) || normalizePage(window.location.pathname);
      if (MENU_PAGES.includes(targetPage) && targetPage !== currentPage) {
        swapMenuTab(targetPage, false);
      }
    });
  }

  // ====== 4. HANDLER KLIK TAB & TOMBOL MENU ======
  document.querySelectorAll('a[data-transition], .tabs .tab-link').forEach((link) => {
    link.addEventListener('click', (event) => {
      const targetHref = link.getAttribute('href');
      if (!targetHref || targetHref.startsWith('http') || targetHref.startsWith('#')) return;

      const targetPage = normalizePage(targetHref);
      if (!PAGE_ORDER.includes(targetPage)) return;

      event.preventDefault();
      const destUrl = pageToUrl(targetPage);

      if (canInstantSwap && MENU_PAGES.includes(currentPage) && MENU_PAGES.includes(targetPage)) {
        swapMenuTab(targetPage, true);
        return;
      }

      const currentIdx = PAGE_ORDER.indexOf(currentPage);
      const targetIdx = PAGE_ORDER.indexOf(targetPage);

      if (currentPage === 'index') {
        sessionStorage.setItem('kelana_nav_dir', 'bottom');
        if (link.classList.contains('cta-btn')) {
          link.classList.add('is-tapped');
          setTimeout(() => {
            if (shell) shell.classList.add('page-leaving');
          }, 320);
          setTimeout(() => {
            window.location.href = destUrl;
          }, 490);
          return;
        }
        if (shell) shell.classList.add('page-leaving');
      } else if (targetPage === 'index') {
        sessionStorage.removeItem('kelana_nav_dir');
        if (menuBody) menuBody.classList.add('leave-to-down');
        if (shell) shell.classList.add('page-leaving');
      } else if (targetIdx > currentIdx) {
        sessionStorage.setItem('kelana_nav_dir', 'right');
        if (menuBody) menuBody.classList.add('leave-to-left');
      } else {
        sessionStorage.setItem('kelana_nav_dir', 'left');
        if (menuBody) menuBody.classList.add('leave-to-right');
      }

      setTimeout(() => {
        window.location.href = destUrl;
      }, 170);
    });
  });

  // ====== 5. TOMBOL PANAH HALUS "KE ATAS" DI HALAMAN MENU ======
  if (menuBody) {
    scrollTopBtn = document.createElement('button');
    scrollTopBtn.type = 'button';
    scrollTopBtn.className = 'scroll-top-btn';
    scrollTopBtn.setAttribute('aria-label', 'Kembali ke atas');
    scrollTopBtn.textContent = '↑';
    document.body.appendChild(scrollTopBtn);

    const toggleBtn = () => {
      scrollTopBtn.classList.toggle('is-visible', window.scrollY > 260);
    };
    window.addEventListener('scroll', toggleBtn, { passive: true });
    toggleBtn();

    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
});
