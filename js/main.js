/* =========================================================
   MAIN.JS — ZERO-RELOAD TAB SWAP (BEBAS GLITCH/KEDIP),
   ANIMASI MUNCUL SATU PER SATU, KILAS SENTUH HP, & TOMBOL ↑
========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  const PAGE_ORDER = ['index.html', 'coffee.html', 'non-coffee.html', 'food.html', 'playbox.html'];
  const MENU_PAGES = ['coffee.html', 'non-coffee.html', 'food.html', 'playbox.html'];
  const shell = document.querySelector('.mobile-shell');
  const menuBody = document.querySelector('.menu-body');
  const tabLinks = Array.from(document.querySelectorAll('.tabs .tab-link'));
  const canInstantSwap = Boolean(menuBody) && window.location.protocol !== 'file:';
  const pageCache = new Map();

  let currentFile = window.location.pathname.split('/').pop() || 'index.html';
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
      // Paksa reflow tipis hanya jika perlu saat swap instan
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
  async function loadPageData(file) {
    if (pageCache.has(file)) return pageCache.get(file);
    const res = await fetch(file, { credentials: 'same-origin' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const main = doc.querySelector('.menu-body');
    if (!main) throw new Error('Menu body not found');
    const data = {
      title: doc.title || document.title,
      bodyHTML: main.innerHTML,
    };
    pageCache.set(file, data);
    return data;
  }

  function updateActiveTab(targetFile) {
    tabLinks.forEach((a) => {
      const hrefFile = (a.getAttribute('href') || '').split('/').pop();
      a.classList.toggle('active', hrefFile === targetFile);
    });
  }

  // Simpan halaman aktif saat ini ke cache + preload 3 tab menu lain di latar belakang
  if (canInstantSwap) {
    pageCache.set(currentFile, {
      title: document.title,
      bodyHTML: menuBody.innerHTML,
    });
    if (history.replaceState) {
      history.replaceState({ file: currentFile }, '', currentFile);
    }
    // Diam-diam muat 3 halaman menu lainnya ke memori agar pindah tab 0ms tanpa kedip!
    setTimeout(() => {
      MENU_PAGES.forEach((f) => {
        if (f !== currentFile) {
          loadPageData(f).catch(() => {});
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
  async function swapMenuTab(targetFile, pushHistory = true) {
    if (!canInstantSwap || isSwapping) return false;
    if (targetFile === currentFile) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    }

    isSwapping = true;
    const prevIdx = PAGE_ORDER.indexOf(currentFile);
    const nextIdx = PAGE_ORDER.indexOf(targetFile);
    const dir = nextIdx > prevIdx ? 'right' : 'left';

    updateActiveTab(targetFile);
    menuBody.classList.add(dir === 'right' ? 'leave-to-left' : 'leave-to-right');

    try {
      const [data] = await Promise.all([
        loadPageData(targetFile),
        new Promise((resolve) => setTimeout(resolve, 140)),
      ]);

      menuBody.innerHTML = data.bodyHTML;
      document.title = data.title;
      currentFile = targetFile;

      if (pushHistory && history.pushState) {
        history.pushState({ file: targetFile }, '', targetFile);
      }

      window.scrollTo({ top: 0, behavior: 'instant' });
      menuBody.classList.remove('leave-to-left', 'leave-to-right');
      runStaggerReveal(dir);
      bindTouchGlow();
      isSwapping = false;
      return true;
    } catch {
      isSwapping = false;
      window.location.href = targetFile;
      return false;
    }
  }

  // Dukung tombol Back / Forward browser tanpa reload
  if (canInstantSwap) {
    window.addEventListener('popstate', (event) => {
      const targetFile = (event.state && event.state.file) || window.location.pathname.split('/').pop() || 'coffee.html';
      if (MENU_PAGES.includes(targetFile) && targetFile !== currentFile) {
        swapMenuTab(targetFile, false);
      }
    });
  }

  // ====== 4. HANDLER KLIK TAB & TOMBOL MENU ======
  document.querySelectorAll('a[data-transition], .tabs .tab-link').forEach((link) => {
    link.addEventListener('click', (event) => {
      const targetUrl = link.getAttribute('href');
      if (!targetUrl || targetUrl.startsWith('http') || targetUrl.startsWith('#')) return;

      const targetFile = targetUrl.split('/').pop();
      event.preventDefault();

      // Pindah antar 4 tab menu: pakai swap instan TANPA memuat ulang halaman!
      if (canInstantSwap && MENU_PAGES.includes(currentFile) && MENU_PAGES.includes(targetFile)) {
        swapMenuTab(targetFile, true);
        return;
      }

      const currentIdx = PAGE_ORDER.indexOf(currentFile);
      const targetIdx = PAGE_ORDER.indexOf(targetFile);

      if (currentFile === 'index.html') {
        sessionStorage.setItem('kelana_nav_dir', 'bottom');
        // Tampilkan warna emas pekat dulu dengan jelas (320ms) baru masuk halus ke menu
        if (link.classList.contains('cta-btn')) {
          link.classList.add('is-tapped');
          setTimeout(() => {
            if (shell) shell.classList.add('page-leaving');
          }, 320);
          setTimeout(() => {
            window.location.href = targetUrl;
          }, 490);
          return;
        }
        if (shell) shell.classList.add('page-leaving');
      } else if (targetFile === 'index.html') {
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
        window.location.href = targetUrl;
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
