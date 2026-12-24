/* ==========================================================================
   GYARA GYARA — Homepage Interactive Storefront Logic
   Uses centralized GyaraCatalog (products.js) & GyaraStore (store.js).
   ========================================================================== */

(function () {
  const catalogAPI = window.GyaraCatalog;
  const store = window.GyaraStore;
  if (!catalogAPI || !store) return;

  let products = [];

  const instaPhotos = [
    catalogAPI.IMG_A, catalogAPI.IMG_B, catalogAPI.IMG_A,
    catalogAPI.IMG_B, catalogAPI.IMG_A, catalogAPI.IMG_B,
    catalogAPI.IMG_A, catalogAPI.IMG_B, catalogAPI.IMG_A,
  ];

  const instaStats = [
    { likes: 48, comments: 3 },
    { likes: 30, comments: 0 },
    { likes: 62, comments: 5 },
    { likes: 91, comments: 8 },
    { likes: 54, comments: 2 },
    { likes: 73, comments: 6 },
    { likes: 41, comments: 1 },
    { likes: 85, comments: 7 },
    { likes: 39, comments: 4 },
  ];

  const CATEGORY_MAP = {
    'Japandi': 'Japandi',
    'Elementary': 'Elementary',
    'Our Sets': 'Sets',
    'Sets': 'Sets',
    'Art Prints': 'Canvas',
    'Canvas': 'Canvas',
  };

  /* ---------- Header scroll transition ---------- */
  const siteHeader = document.getElementById('siteHeader');
  if (siteHeader) {
    window.addEventListener('scroll', () => {
      siteHeader.classList.toggle('scrolled', window.scrollY > 40);
    }, { passive: true });
  }

  /* ---------- Render Featured Products ---------- */
  const productTrack = document.getElementById('productTrack');
  function renderProducts() {
    if (!productTrack) return;
    const wishlist = store.getWishlist();
    productTrack.innerHTML = products.map((p) => {
      const wished = wishlist.includes(p.id);
      return `
        <article class="product-card" data-id="${p.id}">
          <div class="product-card__img-wrap" data-open-product="${p.id}">
            <img src="${p.image}" alt="${p.name}" loading="lazy" class="product-card__img" />
          </div>
          <div class="product-card__top">
            <span class="product-card__price">${store.formatINR(p.price)}</span>
            <button class="wish-btn ${wished ? 'active' : ''}" data-wish="${p.id}" aria-label="Toggle wishlist">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
            </button>
          </div>
          <h3 class="product-card__title" data-open-product="${p.id}">${p.name}</h3>
          <div class="product-card__actions">
            <button class="btn-outline" data-add="${p.id}">Add to Cart</button>
            <button class="btn-outline" data-buy="${p.id}">Buy Now</button>
          </div>
        </article>
      `;
    }).join('');
  }

  /* ---------- Render Instagram 3x3 Gallery ---------- */
  const instaGrid = document.getElementById('instaGrid');
  if (instaGrid) {
    instaGrid.innerHTML = instaPhotos.map((src, i) => `
      <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" class="insta-tile" aria-label="Instagram post ${i + 1}">
        <img src="${src}" alt="Gyara Gyara handcrafted pottery ${i + 1}" loading="lazy" />
        <div class="insta-overlay" aria-hidden="true">
          <span class="insta-stat">
            <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
            ${instaStats[i].likes}
          </span>
          <span class="insta-stat">
            <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
            ${instaStats[i].comments}
          </span>
        </div>
      </a>
    `).join('');
  }

  /* ---------- Drawers & Modals ---------- */
  const backdrop = document.getElementById('backdrop');
  const loginModal = document.getElementById('loginModal');
  const consultModal = document.getElementById('consultModal');
  const mobileNav = document.getElementById('mobileNav');
  const menuToggle = document.getElementById('menuToggle');

  function lockScroll(locked) {
    document.body.style.overflow = locked ? 'hidden' : '';
  }

  function closeAllLayers() {
    if (document.getElementById('cartDrawer')) document.getElementById('cartDrawer').classList.remove('open');
    if (document.getElementById('wishlistDrawer')) document.getElementById('wishlistDrawer').classList.remove('open');
    if (mobileNav) mobileNav.classList.remove('open');
    if (document.getElementById('productModal')) document.getElementById('productModal').hidden = true;
    if (consultModal) consultModal.hidden = true;
    if (loginModal) loginModal.hidden = true;
    if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
    if (backdrop) backdrop.hidden = true;
    lockScroll(false);
  }

  function openLayer(id) {
    closeAllLayers();
    const el = document.getElementById(id);
    if (!el) return;
    if (el.classList.contains('side-drawer') || el.classList.contains('mobile-nav')) {
      el.classList.add('open');
    } else {
      el.hidden = false;
    }
    if (backdrop) backdrop.hidden = false;
    lockScroll(true);
  }

  // Expose manual login opener only when explicitly invoked
  window.openLoginModal = function () {
    openLayer('loginModal');
  };

  /* ---------- Product Track Event Delegation ---------- */
  if (productTrack) {
    productTrack.addEventListener('click', (e) => {
      const wish = e.target.closest('[data-wish]');
      const add = e.target.closest('[data-add]');
      const buy = e.target.closest('[data-buy]');
      const open = e.target.closest('[data-open-product]');

      if (wish) {
        const result = store.toggleWishlist(wish.dataset.wish);
        wish.classList.toggle('active', result.added);
        store.showToast(result.added ? 'Saved to wishlist' : 'Removed from wishlist');
      } else if (add) {
        const product = catalogAPI.getProductById(add.dataset.add);
        if (product) {
          store.addToCart(product.id, 1);
          store.showToast(`${product.name} added to cart`);
        }
      } else if (buy) {
        const product = catalogAPI.getProductById(buy.dataset.buy);
        if (product) {
          store.addToCart(product.id, 1);
          window.location.href = 'cart.html';
        }
      } else if (open) {
        window.location.href = `product.html?id=${encodeURIComponent(open.dataset.openProduct)}`;
      }
    });
  }

  /* ---------- Carousel Arrows ---------- */
  const carouselPrev = document.getElementById('carouselPrev');
  const carouselNext = document.getElementById('carouselNext');

  function updateCarouselArrows() {
    if (carouselPrev && productTrack) {
      carouselPrev.hidden = productTrack.scrollLeft <= 5;
    }
  }

  if (carouselPrev && productTrack) {
    carouselPrev.addEventListener('click', () => {
      productTrack.scrollBy({ left: -320, behavior: 'smooth' });
    });
  }
  if (carouselNext && productTrack) {
    carouselNext.addEventListener('click', () => {
      productTrack.scrollBy({ left: 320, behavior: 'smooth' });
    });
  }
  if (productTrack) {
    productTrack.addEventListener('scroll', updateCarouselArrows, { passive: true });
    updateCarouselArrows();
  }

  /* ---------- Header Icon Navigation ---------- */
  const cartOpenBtn = document.getElementById('cartOpenBtn');
  if (cartOpenBtn) cartOpenBtn.addEventListener('click', () => { window.location.href = 'cart.html'; });

  const wishlistOpenBtn = document.getElementById('wishlistOpenBtn');
  if (wishlistOpenBtn) wishlistOpenBtn.addEventListener('click', () => { window.location.href = 'wishlist.html'; });

  const accountBtn = document.getElementById('accountBtn');

  const consultOpenBtn = document.getElementById('consultOpenBtn');
  if (consultOpenBtn) consultOpenBtn.addEventListener('click', () => openLayer('consultModal'));

  /* ---------- Mobile Nav ---------- */
  if (menuToggle) {
    menuToggle.addEventListener('click', () => {
      openLayer('mobileNav');
      menuToggle.setAttribute('aria-expanded', 'true');
    });
  }
  const menuClose = document.getElementById('menuClose');
  if (menuClose) menuClose.addEventListener('click', closeAllLayers);
  if (backdrop) backdrop.addEventListener('click', closeAllLayers);

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', closeAllLayers);
  });
  document.querySelectorAll('.mobile-nav__links a').forEach((link) => {
    link.addEventListener('click', closeAllLayers);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllLayers();
  });

  /* ---------- Category Buttons -> shop.html?category=... ---------- */
  document.querySelectorAll('.bar-link').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mapped = CATEGORY_MAP[btn.dataset.category] || 'All';
      if (mapped === 'All') {
        window.location.href = 'shop.html';
      } else {
        window.location.href = `shop.html?category=${encodeURIComponent(mapped)}`;
      }
    });
  });

  /* ---------- Consultation Form ---------- */
  const consultForm = document.getElementById('consultForm');
  if (consultForm) {
    consultForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const note = document.getElementById('consultNote');
      if (note) {
        note.textContent = 'Enquiry validated locally. Connect Supabase or an email API to submit live.';
      }
      store.showToast('Enquiry details validated (demo mode)');
    });
  }

  /* ---------- Supabase Auth Modal (Sign In / Sign Up / Reset / Recovery) ---------- */
  if (loginModal && window.GyaraAuth) {
    const auth = window.GyaraAuth;
    const loginClose = document.getElementById('loginClose');
    const loginGuest = document.getElementById('loginGuest');
    const loginForm = document.getElementById('loginForm');
    const loginTitle = document.getElementById('loginTitle');
    const loginSubtitle = document.getElementById('loginSubtitle');
    const loginName = document.getElementById('loginName');
    const loginEmail = document.getElementById('loginEmail');
    const loginPass = document.getElementById('loginPass');
    const loginConfirmPass = document.getElementById('loginConfirmPass');
    const loginSubmitBtn = document.getElementById('loginSubmitBtn');
    const toggleAuthMode = document.getElementById('toggleAuthMode');
    const forgotPassBtn = document.getElementById('forgotPassBtn');
    const authFeedback = document.getElementById('authFeedback');

    const passWrap = document.getElementById('passWrap');
    const passToggle = document.getElementById('passToggle');
    const resendVerifyBtn = document.getElementById('resendVerifyBtn');
    const googleLoginBtn = document.getElementById('googleLoginBtn');
    const googleBtnText = document.getElementById('googleBtnText');
    const authOrDivider = document.getElementById('authOrDivider');

    if (passToggle && loginPass) {
      passToggle.addEventListener('click', () => {
        const show = loginPass.type === 'password';
        loginPass.type = show ? 'text' : 'password';
        passToggle.textContent = show ? 'Hide' : 'Show';
      });
    }

    if (resendVerifyBtn) {
      resendVerifyBtn.addEventListener('click', async () => {
        const email = loginEmail ? loginEmail.value.trim() : '';
        if (!email) {
          setFeedback('Enter your email address first.', true);
          return;
        }
        resendVerifyBtn.disabled = true;
        try {
          await auth.resendVerification(email);
          setFeedback('Verification email resent! Please check your inbox.', false);
        } catch (err) {
          setFeedback(err.message || 'Unable to resend verification email.', true);
        } finally {
          resendVerifyBtn.disabled = false;
        }
      });
    }

    if (googleLoginBtn) {
      googleLoginBtn.addEventListener('click', async () => {
        if (googleLoginBtn.disabled) return;
        googleLoginBtn.disabled = true;
        if (googleBtnText) googleBtnText.textContent = 'Redirecting to Google…';
        setFeedback('');
        try {
          await auth.signInWithGoogle();
        } catch (err) {
          setFeedback(err.message || 'Google login is not yet configured in Supabase.', true);
          googleLoginBtn.disabled = false;
          if (googleBtnText) googleBtnText.textContent = 'Continue with Google';
        }
      });
    }

    let authMode = 'signin'; // 'signin' | 'signup' | 'forgot' | 'recovery'
    let isSubmitting = false;

    function setFeedback(msg, isError = false) {
      if (!authFeedback) return;
      if (!msg) { authFeedback.hidden = true; return; }
      authFeedback.textContent = msg;
      authFeedback.style.color = isError ? '#9B2C2C' : '#1E6045';
      authFeedback.hidden = false;
    }

    function setAuthMode(mode) {
      authMode = mode;
      setFeedback('');
      if (mode === 'signin') {
        loginTitle.textContent = 'Sign In';
        loginSubtitle.textContent = 'Sign in to access your account, wishlist, and cart.';
        loginName.hidden = true; loginName.required = false;
        loginEmail.hidden = false; loginEmail.required = true;
        if (passWrap) passWrap.hidden = false;
        loginPass.hidden = false; loginPass.required = true; loginPass.placeholder = 'Password';
        loginConfirmPass.hidden = true; loginConfirmPass.required = false;
        if (resendVerifyBtn) resendVerifyBtn.hidden = true;
        if (googleLoginBtn) googleLoginBtn.hidden = false;
        if (authOrDivider) authOrDivider.hidden = false;
        loginSubmitBtn.textContent = 'Sign In';
        toggleAuthMode.textContent = 'Create Account';
        forgotPassBtn.hidden = false;
      } else if (mode === 'signup') {
        loginTitle.textContent = 'Create Account';
        loginSubtitle.textContent = 'Register to save your wishlist and profile.';
        loginName.hidden = false; loginName.required = true;
        loginEmail.hidden = false; loginEmail.required = true;
        if (passWrap) passWrap.hidden = false;
        loginPass.hidden = false; loginPass.required = true; loginPass.placeholder = 'Password (min 6 chars)';
        loginConfirmPass.hidden = false; loginConfirmPass.required = true;
        if (resendVerifyBtn) resendVerifyBtn.hidden = true;
        if (googleLoginBtn) googleLoginBtn.hidden = false;
        if (authOrDivider) authOrDivider.hidden = false;
        loginSubmitBtn.textContent = 'Sign Up';
        toggleAuthMode.textContent = 'Back to Sign In';
        forgotPassBtn.hidden = true;
      } else if (mode === 'forgot') {
        loginTitle.textContent = 'Reset Password';
        loginSubtitle.textContent = 'Enter your email to receive a password recovery link.';
        loginName.hidden = true; loginName.required = false;
        loginEmail.hidden = false; loginEmail.required = true;
        if (passWrap) passWrap.hidden = true;
        loginPass.hidden = true; loginPass.required = false;
        loginConfirmPass.hidden = true; loginConfirmPass.required = false;
        if (resendVerifyBtn) resendVerifyBtn.hidden = true;
        if (googleLoginBtn) googleLoginBtn.hidden = true;
        if (authOrDivider) authOrDivider.hidden = true;
        loginSubmitBtn.textContent = 'Send Reset Link';
        toggleAuthMode.textContent = 'Back to Sign In';
        forgotPassBtn.hidden = true;
      } else if (mode === 'recovery') {
        loginTitle.textContent = 'Set New Password';
        loginSubtitle.textContent = 'Enter and confirm your new password.';
        loginName.hidden = true; loginName.required = false;
        loginEmail.hidden = true; loginEmail.required = false;
        if (passWrap) passWrap.hidden = false;
        loginPass.hidden = false; loginPass.required = true; loginPass.placeholder = 'New Password';
        loginConfirmPass.hidden = false; loginConfirmPass.required = true;
        if (resendVerifyBtn) resendVerifyBtn.hidden = true;
        if (googleLoginBtn) googleLoginBtn.hidden = true;
        if (authOrDivider) authOrDivider.hidden = true;
        loginSubmitBtn.textContent = 'Update Password';
        toggleAuthMode.textContent = 'Back to Sign In';
        forgotPassBtn.hidden = true;
      }
    }

    setAuthMode('signin');

    if (loginClose) loginClose.addEventListener('click', closeAllLayers);
    if (loginGuest) loginGuest.addEventListener('click', closeAllLayers);
    if (toggleAuthMode) {
      toggleAuthMode.addEventListener('click', () => {
        setAuthMode(authMode === 'signin' ? 'signup' : 'signin');
      });
    }
    if (forgotPassBtn) {
      forgotPassBtn.addEventListener('click', () => setAuthMode('forgot'));
    }

    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        setFeedback('');

        const fullName = loginName ? loginName.value.trim() : '';
        const email = loginEmail ? loginEmail.value.trim() : '';
        const password = loginPass ? loginPass.value : '';
        const confirmPass = loginConfirmPass ? loginConfirmPass.value : '';

        if ((authMode === 'signup' || authMode === 'recovery') && password !== confirmPass) {
          setFeedback('Passwords do not match.', true);
          return;
        }
        if ((authMode === 'signup' || authMode === 'recovery') && password.length < 6) {
          setFeedback('Password must be at least 6 characters.', true);
          return;
        }

        isSubmitting = true;
        loginSubmitBtn.disabled = true;
        const prevText = loginSubmitBtn.textContent;
        loginSubmitBtn.textContent = 'Please wait…';

        try {
          if (authMode === 'signin') {
            await auth.signIn({ email, password });
            loginPass.value = '';
            closeAllLayers();
            store.showToast('Signed in successfully!');
            setTimeout(() => { window.location.href = 'profile.html'; }, 350);
          } else if (authMode === 'signup') {
            await auth.signUp({ fullName, email, password });
            loginPass.value = '';
            loginConfirmPass.value = '';
            if (resendVerifyBtn) resendVerifyBtn.hidden = false;
            setFeedback('Account created! Please check your email to verify your account before signing in.', false);
          } else if (authMode === 'forgot') {
            await auth.resetPassword(email);
            setFeedback('Password reset link sent. Please check your inbox.', false);
          } else if (authMode === 'recovery') {
            await auth.updatePassword(password);
            loginPass.value = '';
            loginConfirmPass.value = '';
            setFeedback('Password updated! You can now sign in.', false);
            setTimeout(() => setAuthMode('signin'), 1200);
          }
        } catch (err) {
          const msg = err && err.message ? err.message : 'Authentication failed. Please try again.';
          setFeedback(msg, true);
          if (resendVerifyBtn && /confirm|verify/i.test(msg)) {
            resendVerifyBtn.hidden = false;
          }
        } finally {
          isSubmitting = false;
          loginSubmitBtn.disabled = false;
          loginSubmitBtn.textContent = prevText;
        }
      });
    }

    // Listen for real-time auth state, profile auto-init & password recovery links
    auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('recovery');
        openLayer('loginModal');
      }
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') && session && session.user) {
        if (accountBtn) {
          accountBtn.title = `Signed in as ${auth.getDisplayName(session.user)}`;
        }
        // Non-blocking profile auto-initialization
        setTimeout(() => { auth.ensureProfile(session.user); }, 0);
      } else if (event === 'SIGNED_OUT') {
        if (accountBtn) accountBtn.title = 'Sign In / Account';
      }
    });

    // Single clean account button handler
    if (accountBtn) {
      accountBtn.addEventListener('click', async () => {
        try {
          const session = await auth.getSession();
          if (session && session.user) {
            window.location.href = 'profile.html';
          } else {
            setAuthMode('signin');
            openLayer('loginModal');
          }
        } catch {
          setAuthMode('signin');
          openLayer('loginModal');
        }
      });
    }
  }

  const termsLink = document.getElementById('termsLink');
  if (termsLink) {
    termsLink.addEventListener('click', (e) => {
      e.preventDefault();
      store.showToast('Terms and Conditions page placeholder');
    });
  }

  /* ---------- Scroll Reveal ---------- */
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('visible'));
  }

  /* ---------- Init (Async Supabase Fetch) ---------- */
  async function loadFeatured() {
    if (productTrack) {
      productTrack.innerHTML = '<p style="padding:36px 24px;color:#625D54;">Loading handcrafted collection…</p>';
    }
    try {
      if (window.GyaraDB) {
        await window.GyaraDB.fetchActiveProducts();
      }
      products = catalogAPI.getFeaturedProducts();
      renderProducts();
    } catch (err) {
      if (productTrack) {
        productTrack.innerHTML = `
          <div style="padding:36px 24px;color:#625D54;">
            <p style="margin-bottom:12px;">Unable to load products from database.</p>
            <button type="button" class="btn-outline" id="retryFeaturedBtn">Retry</button>
          </div>
        `;
        const retryBtn = document.getElementById('retryFeaturedBtn');
        if (retryBtn) retryBtn.addEventListener('click', loadFeatured);
      }
    }
    store.updateHeaderBadges();
  }

  loadFeatured();

  // Open login modal automatically when redirected with ?login=1 (e.g. from Checkout)
  if (new URLSearchParams(window.location.search).get('login') === '1' && typeof openLayer === 'function') {
    setTimeout(() => openLayer('loginModal'), 120);
  }
})();
