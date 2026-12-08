/* =========================================================
   MAIN.JS — ZERO-RELOAD TAB SWAP (CLEAN URLS VERCEL & LOKAL),
   ANIMASI MUNCUL SATU PER SATU, KILAS SENTUH HP, & TOMBOL ↑
========================================================= */

document.addEventListener('DOMContentLoaded', () => {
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

  // Normalisasi nama halaman dari path ("/", "/index.html", "/coffee", "/coffee.html" -> "index" / "coffee")
  function normalizePage(pathStr) {
    const clean = (pathStr || '').split('?')[0].split('#')[0].replace(/\/+$/, '');
    const seg = clean.split('/').pop() || '';
    if (!seg || seg === '.' || seg === 'index' || seg === 'index.html') return 'index';
    return seg.replace(/\.html$/i, '');
  }

  // Bangun URL tujuan bersih (/coffee di Vercel, coffee.html di Live Server lokal)
  function pageToUrl(pageKey) {
    if (pageKey === 'index') return useCleanUrls ? '/' : './';
    return useCleanUrls ? `/${pageKey}` : `${pageKey}.html`;
  }

  let currentPage = normalizePage(window.location.pathname);
  let isSwapping = false;

  // ====== HELPER 1: ANIMASI MUNCUL SATU PER SATU (SEMUA ITEM, HALUS 60FPS) ======
  function runStaggerReveal(dir) {
    if (!menuBody) return;
    const revealNodes = menuBody.querySelectorAll('.barista-card, .playbox-hero, .rate-card, .sec-head, .menu-row');
    const totalCount = Math.max(revealNodes.length, 1);
    const stepMs = Math.round(Math.min(46, Math.max(20, 520 / totalCount)));

    revealNodes.forEach((node, idx) => {
      node.classList.remove('reveal-item', 'from-right', 'from-left');
      node.style.setProperty('--stagger-delay', `${idx * stepMs}ms`);
      void node.offsetWidth;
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

  // ====== HELPER 3: PRE-FETCH & PARSE HALAMAN MENU KE RAM (BEBAS LOADING) ======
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

  // Simpan halaman aktif saat ini ke cache + preload 3 tab menu lain di latar belakang
  if (canInstantSwap && MENU_PAGES.includes(currentPage)) {
    pageCache.set(currentPage, {
      title: document.title,
      bodyHTML: menuBody.innerHTML,
    });
    if (history.replaceState) {
      history.replaceState({ page: currentPage }, '', pageToUrl(currentPage));
    }
    setTimeout(() => {
      MENU_PAGES.forEach((p) => {
        if (p !== currentPage) {
          loadPageData(p).catch(() => {});
        }
      });
    }, 150);
  }

  // ====== 1. JALANKAN ANIMASI AWAL SAAT HALAMAN PERTAMA DIBUKA ======
  const initialDir = sessionStorage.getItem('kelana_nav_dir');
  if (initialDir) sessionStorage.removeItem('kelana_nav_dir');
  if (menuBody) {
    runStaggerReveal(initialDir || 'bottom');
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

  // ====== 3. SWAP TAB INSTAN TANPA RELOAD (HEADER & FOOTER DIAM TENANG) ======
  async function swapMenuTab(targetPage, pushHistory = true) {
    if (!canInstantSwap || isSwapping) return false;
    if (targetPage === currentPage) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    }

    isSwapping = true;
    const prevIdx = PAGE_ORDER.indexOf(currentPage);
    const nextIdx = PAGE_ORDER.indexOf(targetPage);
    const dir = nextIdx > prevIdx ? 'right' : 'left';

    updateActiveTab(targetPage);
    menuBody.classList.add(dir === 'right' ? 'leave-to-left' : 'leave-to-right');

    try {
      const [data] = await Promise.all([
        loadPageData(targetPage),
        new Promise((resolve) => setTimeout(resolve, 140)),
      ]);

      menuBody.innerHTML = data.bodyHTML;
      document.title = data.title;
      currentPage = targetPage;

      if (pushHistory && history.pushState) {
        history.pushState({ page: targetPage }, '', pageToUrl(targetPage));
      }

      window.scrollTo({ top: 0, behavior: 'instant' });
      menuBody.classList.remove('leave-to-left', 'leave-to-right');
      runStaggerReveal(dir);
      bindTouchGlow();
      isSwapping = false;
      return true;
    } catch {
      isSwapping = false;
      window.location.href = pageToUrl(targetPage);
      return false;
    }
  }

  // Dukung tombol Back / Forward browser tanpa reload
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

      // Pindah antar 4 tab menu: pakai swap instan TANPA memuat ulang halaman!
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
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scroll-top-btn';
    btn.setAttribute('aria-label', 'Kembali ke atas');
    btn.textContent = '↑';
    document.body.appendChild(btn);

    const toggleBtn = () => {
      btn.classList.toggle('is-visible', window.scrollY > 260);
    };
    window.addEventListener('scroll', toggleBtn, { passive: true });
    toggleBtn();

    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
});
