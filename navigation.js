/* ==========================================================================
   GYARA GYARA — Shared Mobile Navigation Drawer
   Upgrades inner-page back-arrow buttons into the consistent 3-line hamburger
   menu and mounts the shared cream slide-out drawer on every page.
   ========================================================================== */

(function () {
  if (window.__gyaraNavInit) return;
  window.__gyaraNavInit = true;

  const HAMBURGER_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round">' +
    '<line x1="3" y1="7" x2="21" y2="7" />' +
    '<line x1="3" y1="12" x2="21" y2="12" />' +
    '<line x1="3" y1="17" x2="21" y2="17" />' +
    '</svg>';

  function initSharedMobileNav() {
    const header = document.querySelector('.site-header');
    if (!header) return;

    // Skip if homepage already owns #menuToggle and #mobileNav
    let toggleBtn = header.querySelector('#menuToggle');
    let drawer = document.getElementById('mobileNav');
    if (toggleBtn && drawer) return;

    // Replace inner-page back-arrow <a> with the 3-line hamburger <button>
    const existingBtn = header.querySelector('.hamburger-btn');
    if (existingBtn) {
      if (existingBtn.tagName === 'A') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hamburger-btn';
        btn.id = 'menuToggle';
        btn.setAttribute('aria-label', 'Open menu');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-controls', 'mobileNav');
        btn.innerHTML = HAMBURGER_SVG;
        existingBtn.replaceWith(btn);
        toggleBtn = btn;
      } else {
        existingBtn.innerHTML = HAMBURGER_SVG;
        existingBtn.setAttribute('aria-label', 'Open menu');
        toggleBtn = existingBtn;
      }
    }

    if (!drawer) {
      drawer = document.createElement('div');
      drawer.className = 'mobile-nav';
      drawer.id = 'mobileNav';
      drawer.setAttribute('aria-hidden', 'true');
      drawer.innerHTML =
        '<div class="mobile-nav__header">' +
        '  <img src="assets/icons/logo-dark.svg" alt="GYARA GYARA" class="mobile-nav__logo" />' +
        '  <button type="button" class="drawer-close" id="menuClose" aria-label="Close menu">&times;</button>' +
        '</div>' +
        '<nav class="mobile-nav__links" aria-label="Mobile navigation">' +
        '  <a href="index.html">Home</a>' +
        '  <a href="shop.html">Shop Now</a>' +
        '  <a href="index.html#categories">Browse by Category</a>' +
        '  <a href="about.html">About Us</a>' +
        '  <a href="contact.html">Contact</a>' +
        '</nav>';
      document.body.appendChild(drawer);
    }

    drawer.style.zIndex = '2000';

    let overlay = document.querySelector('.nav-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'nav-overlay';
      overlay.hidden = true;
      overlay.style.cssText =
        'position:fixed;inset:0;background:rgba(17,16,13,0.45);z-index:1990;';
      document.body.appendChild(overlay);
    }

    const closeBtn = drawer.querySelector('#menuClose');

    function openMenu() {
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      overlay.hidden = false;
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus();
    }

    function closeMenu() {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      overlay.hidden = true;
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.focus();
      }
      document.body.style.overflow = '';
    }

    if (toggleBtn) toggleBtn.addEventListener('click', openMenu);
    if (closeBtn) closeBtn.addEventListener('click', closeMenu);
    overlay.addEventListener('click', closeMenu);
    drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('open')) closeMenu();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSharedMobileNav);
  } else {
    initSharedMobileNav();
  }
})();
