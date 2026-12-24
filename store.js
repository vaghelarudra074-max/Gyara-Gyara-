/* ==========================================================================
   GYARA GYARA — Centralized Cart, Wishlist & Storage Utility
   - Guests: uses localStorage (gyara_cart_v1, gyara_wishlist_v1)
   - Authenticated users: synced with Supabase cart_items & wishlist_items
   - Safely merges guest cart & wishlist into the user's account on login
   ========================================================================== */

(function (global) {
  const MAX_PRODUCT_QUANTITY = 10;

  const KEYS = {
    cart: 'gyara_cart_v1',
    wishlist: 'gyara_wishlist_v1',
    profile: 'gyara_profile_v1',
  };

  function getProductQtyInCart(productId, cartItems) {
    const list = Array.isArray(cartItems) ? cartItems : getCart();
    return list
      .filter((i) => String(i.id) === String(productId))
      .reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
  }

  function getEffectiveLimit(availableStock) {
    const stock = Number.isFinite(Number(availableStock)) ? Math.max(0, Math.floor(Number(availableStock))) : MAX_PRODUCT_QUANTITY;
    return Math.min(stock, MAX_PRODUCT_QUANTITY);
  }

  function showStockWarningPopup(title, message) {
    const existing = document.getElementById('gyaraStockPopup');
    if (existing) existing.remove();

    const popup = document.createElement('div');
    popup.id = 'gyaraStockPopup';
    popup.setAttribute('role', 'alertdialog');
    popup.setAttribute('aria-live', 'assertive');
    popup.style.cssText = [
      'position:fixed', 'top:20px', 'right:20px', 'z-index:9999',
      'max-width:360px', 'width:calc(100vw - 32px)',
      'background:#FCF6E8', 'color:#16273B',
      'border:1.5px solid #B7791F', 'border-radius:10px',
      'box-shadow:0 12px 28px rgba(22,39,59,0.18)',
      'padding:14px 16px', 'font-family:Poppins,sans-serif',
      'display:flex', 'gap:12px', 'align-items:flex-start',
    ].join(';');

    const icon = document.createElement('div');
    icon.textContent = '!';
    icon.style.cssText = 'width:26px;height:26px;border-radius:50%;background:#FFF3CD;border:1px solid #B7791F;color:#744210;display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;';

    const body = document.createElement('div');
    body.style.cssText = 'flex:1;min-width:0;';
    const h = document.createElement('div');
    h.textContent = title;
    h.style.cssText = 'font-size:13.5px;font-weight:600;margin-bottom:2px;color:#16273B;';
    const p = document.createElement('div');
    p.textContent = message;
    p.style.cssText = 'font-size:12.5px;line-height:1.45;color:#4A443B;';
    body.appendChild(h);
    body.appendChild(p);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.innerHTML = '&times;';
    closeBtn.setAttribute('aria-label', 'Close warning');
    closeBtn.style.cssText = 'background:none;border:none;font-size:20px;line-height:1;color:#625D54;cursor:pointer;padding:0 2px;';
    closeBtn.addEventListener('click', () => popup.remove());

    popup.appendChild(icon);
    popup.appendChild(body);
    popup.appendChild(closeBtn);
    document.body.appendChild(popup);
    setTimeout(() => { if (popup.parentNode) popup.remove(); }, 4500);
  }

  let cloudCart = null;      // null when guest, array when authenticated
  let cloudWishlist = null;  // null when guest, array when authenticated
  let activeUserId = null;
  let merging = false;

  function getSB() {
    if (!global.GyaraDB || typeof global.GyaraDB.getClient !== 'function') return null;
    try { return global.GyaraDB.getClient(); } catch { return null; }
  }

  function safeReadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function formatINR(num) {
    const val = Number.isFinite(Number(num)) ? Number(num) : 0;
    return `₹${val.toLocaleString('en-IN')}`;
  }

  function normalizeCustomization(c) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
    const hasCanvasField = Boolean(
      c.material || c.frame || c.size || c.canvasType || c.height || c.width
    );
    if (!hasCanvasField) return null;
    return {
      material: String(c.material || 'Cotton Canvas').trim(),
      frame: String(c.frame || 'Natural Oak').trim(),
      size: String(c.size || '22').trim(),
      canvasType: String(c.canvasType || 'Stretched canvas').trim(),
      height: String(c.height || `${c.size || '22'} Inches`).trim(),
      width: String(c.width || `${c.size || '22'} Inches`).trim(),
    };
  }

  function buildCartKey(productId, customization) {
    if (!customization) return String(productId);
    const c = normalizeCustomization(customization);
    return [
      productId,
      c.material,
      c.frame,
      c.size,
      c.canvasType,
      c.height,
      c.width,
    ].map((part) => encodeURIComponent(String(part).trim())).join('|');
  }

  function migrateCartEntry(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const productId = entry.product_id || entry.id;
    if (!productId) return null;

    const product = global.GyaraCatalog ? global.GyaraCatalog.getProductById(productId) : null;
    const qty = Math.max(1, parseInt(entry.quantity !== undefined ? entry.quantity : entry.qty, 10) || 1);
    const customization = normalizeCustomization(entry.customization);
    const basePrice = Number.isFinite(Number(entry.basePrice))
      ? Number(entry.basePrice)
      : (product ? product.price : 0);

    let extraCharge = 0;
    let unitPrice = basePrice;

    if (customization && global.GyaraCatalog && global.GyaraCatalog.isCanvasProduct(product)) {
      const calc = global.GyaraCatalog.calculateCustomizationPrice(
        basePrice,
        customization.size,
        customization.frame
      );
      extraCharge = calc.extraCharge;
      unitPrice = calc.unitPrice;
    } else if (Number.isFinite(Number(entry.unitPrice)) && Number(entry.unitPrice) > 0) {
      unitPrice = Number(entry.unitPrice);
      extraCharge = unitPrice - basePrice;
    }

    const cartKey = entry.cartKey || buildCartKey(productId, customization);

    return {
      dbId: entry.dbId || (entry.product_id ? entry.id : null),
      cartKey,
      id: String(productId),
      name: entry.name || (product ? product.name : 'Unknown Product'),
      image: entry.image || (product ? product.image : ''),
      basePrice,
      extraCharge,
      unitPrice,
      qty,
      totalPrice: unitPrice * qty,
      customization,
    };
  }

  function getGuestCart() {
    const raw = safeReadJSON(KEYS.cart, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(migrateCartEntry).filter(Boolean);
  }

  function getGuestWishlist() {
    const raw = safeReadJSON(KEYS.wishlist, []);
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.filter((id) => typeof id === 'string' && id.trim().length > 0))];
  }

  function getCart() {
    if (cloudCart !== null) return cloudCart;
    return getGuestCart();
  }

  function saveCart(items) {
    if (cloudCart !== null) {
      cloudCart = items;
    } else {
      safeWriteJSON(KEYS.cart, items);
    }
  }

  function getWishlist() {
    if (cloudWishlist !== null) return cloudWishlist;
    return getGuestWishlist();
  }

  function saveWishlist(list) {
    if (cloudWishlist !== null) {
      cloudWishlist = list;
    } else {
      safeWriteJSON(KEYS.wishlist, list);
    }
  }

  function getCartTotals(cartItems) {
    const items = Array.isArray(cartItems) ? cartItems : getCart();
    const totalQty = items.reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
    const subtotal = items.reduce((sum, i) => sum + (Number(i.unitPrice) || 0) * (Number(i.qty) || 0), 0);
    const shipping = subtotal === 0 || subtotal >= 2500 ? 0 : 150;
    const total = subtotal + shipping;
    return { totalQty, subtotal, shipping, total };
  }

  /* ---------- Supabase Sync ---------- */
  async function syncFromCloud(userId) {
    const sb = getSB();
    const uid = userId || activeUserId;
    if (!sb || !uid) return;

    const [cartRes, wishRes] = await Promise.all([
      sb.from('cart_items')
        .select('id, user_id, product_id, quantity, customization, created_at')
        .eq('user_id', uid)
        .order('created_at', { ascending: true }),
      sb.from('wishlist_items')
        .select('id, user_id, product_id, created_at')
        .eq('user_id', uid)
        .order('created_at', { ascending: true }),
    ]);

    if (!cartRes.error && Array.isArray(cartRes.data)) {
      cloudCart = cartRes.data.map(migrateCartEntry).filter(Boolean);
    }
    if (!wishRes.error && Array.isArray(wishRes.data)) {
      cloudWishlist = [...new Set(wishRes.data.map((r) => String(r.product_id)).filter(Boolean))];
    }
    activeUserId = uid;
    updateHeaderBadges();
    global.dispatchEvent(new CustomEvent('gyara:store-updated'));
  }

  async function mergeGuestToCloud(user) {
    if (!user || !user.id || merging) return;
    const sb = getSB();
    if (!sb) return;
    merging = true;
    activeUserId = user.id;

    try {
      await syncFromCloud(user.id);

      const guestCart = getGuestCart();
      const guestWish = getGuestWishlist();
      const failedCart = [];
      const failedWish = [];

      // Merge guest cart items without duplicates — keep any failed item for retry
      for (const item of guestCart) {
        const existing = (cloudCart || []).find((c) => c.cartKey === item.cartKey);
        if (existing && existing.dbId) {
          const nextQty = Math.min(99, Math.max(1, existing.qty + item.qty));
          const { error } = await sb
            .from('cart_items')
            .update({ quantity: nextQty })
            .eq('id', existing.dbId)
            .eq('user_id', user.id);
          if (error) {
            console.error('Guest cart merge update error:', error);
            failedCart.push(item);
          } else {
            existing.qty = nextQty;
          }
        } else {
          const { error } = await sb.from('cart_items').insert({
            user_id: user.id,
            product_id: item.id,
            quantity: Math.min(99, Math.max(1, item.qty)),
            customization: item.customization || {},
          });
          if (error) {
            console.error('Guest cart merge insert error:', error);
            failedCart.push(item);
          }
        }
      }

      // Merge guest wishlist without duplicates — keep any failed item for retry
      for (const pid of guestWish) {
        if (!(cloudWishlist || []).includes(pid)) {
          const { error } = await sb.from('wishlist_items').insert({
            user_id: user.id,
            product_id: pid,
          });
          if (error) {
            console.error('Guest wishlist merge error:', error);
            failedWish.push(pid);
          }
        }
      }

      // Only remove successfully migrated items from localStorage
      if (guestCart.length > 0) safeWriteJSON(KEYS.cart, failedCart);
      if (guestWish.length > 0) safeWriteJSON(KEYS.wishlist, failedWish);

      await syncFromCloud(user.id);
    } catch {
      // Keep guest storage intact if network fails
    } finally {
      merging = false;
    }
  }

  /* ---------- Cart Operations (Guest + Supabase) ---------- */
  function addToCart(productId, qty = 1, customization = null) {
    const product = global.GyaraCatalog ? global.GyaraCatalog.getProductById(productId) : null;
    if (!product) return null;

    const cleanQty = Math.max(1, parseInt(qty, 10) || 1);
    const availableStock = Number.isFinite(Number(product.stock)) ? Math.max(0, Math.floor(Number(product.stock))) : MAX_PRODUCT_QUANTITY;
    if (availableStock <= 0) {
      showStockWarningPopup('Out of Stock', 'Unfortunately, this product is currently out of stock.');
      return null;
    }

    const effectiveLimit = getEffectiveLimit(availableStock);
    const currentCart = [...getCart()];
    const alreadyInCart = getProductQtyInCart(product.id, currentCart);

    if (alreadyInCart + cleanQty > effectiveLimit) {
      const remaining = Math.max(0, effectiveLimit - alreadyInCart);
      if (effectiveLimit < MAX_PRODUCT_QUANTITY && alreadyInCart + cleanQty > availableStock) {
        showStockWarningPopup(
          'Limited Stock',
          remaining > 0
            ? `Only ${availableStock} units of this product are available. You already have ${alreadyInCart} in your cart and can add ${remaining} more.`
            : `Only ${availableStock} units of this product are currently available.`
        );
      } else {
        showStockWarningPopup(
          'Purchase Limit Reached',
          remaining > 0
            ? `You already have ${alreadyInCart} units in your cart. You can add only ${remaining} more (max ${MAX_PRODUCT_QUANTITY} per product).`
            : `You can purchase a maximum of ${MAX_PRODUCT_QUANTITY} units of this product.`
        );
      }
      return null;
    }

    const cleanCustom = global.GyaraCatalog.isCanvasProduct(product)
      ? normalizeCustomization(customization)
      : null;

    const pricing = cleanCustom
      ? global.GyaraCatalog.calculateCustomizationPrice(product.price, cleanCustom.size, cleanCustom.frame)
      : { basePrice: product.price, extraCharge: 0, unitPrice: product.price };

    const cartKey = buildCartKey(product.id, cleanCustom);
    const cart = currentCart;
    const existing = cart.find((item) => item.cartKey === cartKey);

    if (existing) {
      existing.qty += cleanQty;
      existing.totalPrice = existing.unitPrice * existing.qty;
    } else {
      cart.push({
        dbId: null,
        cartKey,
        id: product.id,
        name: product.name,
        image: product.image,
        basePrice: pricing.basePrice,
        extraCharge: pricing.extraCharge,
        unitPrice: pricing.unitPrice,
        qty: cleanQty,
        totalPrice: pricing.unitPrice * cleanQty,
        customization: cleanCustom,
      });
    }

    saveCart(cart);
    updateHeaderBadges();

    // Sync asynchronously to Supabase when signed in
    const sb = getSB();
    if (sb) {
      (async () => {
        try {
          let uid = activeUserId;
          if (!uid && sb.auth) {
            const { data: sessData } = await sb.auth.getSession();
            uid = sessData && sessData.session && sessData.session.user ? sessData.session.user.id : null;
            if (uid) activeUserId = uid;
          }
          if (!uid) return; // truly a guest — localStorage already saved

          if (existing && existing.dbId) {
            const { error } = await sb.from('cart_items')
              .update({ quantity: existing.qty })
              .eq('id', existing.dbId)
              .eq('user_id', uid);
            if (error) {
              console.error('Supabase cart update error:', error);
              showToast(`Cart sync failed: ${error.message}`);
            }
          } else {
            const { data, error } = await sb.from('cart_items')
              .insert({
                user_id: uid,
                product_id: product.id,
                quantity: Math.min(99, Math.max(1, cleanQty)),
                customization: cleanCustom || {},
              })
              .select('id')
              .maybeSingle();
            if (error) {
              console.error('Supabase cart insert error:', error);
              showToast(`Cart sync failed: ${error.message}`);
            } else if (data && data.id) {
              const target = (cloudCart || []).find((c) => c.cartKey === cartKey);
              if (target) target.dbId = data.id;
            }
          }
        } catch (err) {
          console.error('Cart sync exception:', err);
          showToast('Unable to sync cart item to cloud.');
        }
      })();
    }

    return cart;
  }

  function updateCartQty(cartKey, delta) {
    const cart = [...getCart()];
    const target = cart.find((item) => item.cartKey === cartKey);
    if (!target) return cart;

    const nextQty = target.qty + Number(delta || 0);
    const sb = getSB();

    if (nextQty <= 0) {
      const filtered = cart.filter((item) => item.cartKey !== cartKey);
      saveCart(filtered);
      updateHeaderBadges();
      if (sb && activeUserId && target.dbId) {
        sb.from('cart_items').delete().eq('id', target.dbId).eq('user_id', activeUserId).then(() => {});
      }
      return filtered;
    }

    if (Number(delta) > 0) {
      const product = global.GyaraCatalog ? global.GyaraCatalog.getProductById(target.id) : null;
      const availableStock = product && Number.isFinite(Number(product.stock))
        ? Math.max(0, Math.floor(Number(product.stock)))
        : MAX_PRODUCT_QUANTITY;
      const effectiveLimit = getEffectiveLimit(availableStock);
      const otherQty = getProductQtyInCart(target.id, cart) - target.qty;

      if (otherQty + nextQty > effectiveLimit) {
        if (effectiveLimit < MAX_PRODUCT_QUANTITY) {
          showStockWarningPopup('Limited Stock', `Only ${availableStock} units of this product are currently available.`);
        } else {
          showStockWarningPopup('Purchase Limit Reached', `You can purchase a maximum of ${MAX_PRODUCT_QUANTITY} units of this product.`);
        }
        return cart;
      }
    }

    target.qty = nextQty;
    target.totalPrice = target.unitPrice * target.qty;
    saveCart(cart);
    updateHeaderBadges();

    if (sb && activeUserId && target.dbId) {
      sb.from('cart_items').update({ quantity: nextQty }).eq('id', target.dbId).eq('user_id', activeUserId).then(() => {});
    }
    return cart;
  }

  function removeCartItem(cartKey) {
    const current = getCart();
    const target = current.find((item) => item.cartKey === cartKey);
    const filtered = current.filter((item) => item.cartKey !== cartKey);
    saveCart(filtered);
    updateHeaderBadges();

    const sb = getSB();
    if (sb && activeUserId && target && target.dbId) {
      sb.from('cart_items').delete().eq('id', target.dbId).eq('user_id', activeUserId).then(() => {});
    }
    return filtered;
  }

  /* ---------- Wishlist Operations (Guest + Supabase) ---------- */
  function toggleWishlist(productId) {
    if (!productId || typeof productId !== 'string') return { wishlist: getWishlist(), added: false };
    const list = [...getWishlist()];
    const idx = list.indexOf(productId);
    let added = false;
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(productId);
      added = true;
    }
    saveWishlist(list);
    updateHeaderBadges();

    const sb = getSB();
    if (sb && activeUserId) {
      if (added) {
        sb.from('wishlist_items').insert({ user_id: activeUserId, product_id: productId }).then(() => {});
      } else {
        sb.from('wishlist_items').delete().eq('user_id', activeUserId).eq('product_id', productId).then(() => {});
      }
    }
    return { wishlist: list, added };
  }

  function removeFromWishlist(productId) {
    const list = getWishlist().filter((id) => id !== productId);
    saveWishlist(list);
    updateHeaderBadges();

    const sb = getSB();
    if (sb && activeUserId) {
      sb.from('wishlist_items').delete().eq('user_id', activeUserId).eq('product_id', productId).then(() => {});
    }
    return list;
  }

  function updateHeaderBadges() {
    const { totalQty } = getCartTotals();
    const wishCount = getWishlist().length;

    ['cartBadge', 'shopCartBadge', 'hdrCartBadge'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = totalQty === 0;
        el.textContent = String(totalQty);
      }
    });

    ['wishlistBadge', 'shopWishBadge', 'hdrWishBadge'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = wishCount === 0;
        el.textContent = String(wishCount);
      }
    });
  }

  let toastTimer = null;
  function showToast(msg, elementId) {
    const el =
      (elementId && document.getElementById(elementId)) ||
      document.getElementById('toast') ||
      document.getElementById('shopToast') ||
      document.getElementById('pageToast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  // Auto-subscribe to Supabase auth state once if available
  const sbInit = getSB();
  if (sbInit && sbInit.auth) {
    sbInit.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        activeUserId = null;
        cloudCart = null;
        cloudWishlist = null;
        updateHeaderBadges();
        global.dispatchEvent(new CustomEvent('gyara:store-updated'));
      } else if (session && session.user) {
        setTimeout(() => {
          if (event === 'SIGNED_IN') {
            mergeGuestToCloud(session.user);
          } else if (event === 'INITIAL_SESSION' && activeUserId !== session.user.id) {
            syncFromCloud(session.user.id);
          }
        }, 0);
      }
    });
  }

  global.GyaraStore = {
    MAX_PRODUCT_QUANTITY,
    KEYS,
    safeReadJSON,
    safeWriteJSON,
    formatINR,
    buildCartKey,
    getProductQtyInCart,
    getEffectiveLimit,
    showStockWarningPopup,
    getCart,
    saveCart,
    addToCart,
    updateCartQty,
    removeCartItem,
    getCartTotals,
    getWishlist,
    saveWishlist,
    toggleWishlist,
    removeFromWishlist,
    syncFromCloud,
    mergeGuestToCloud,
    updateHeaderBadges,
    showToast,
  };
})(window);
