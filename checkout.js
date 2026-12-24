/* ==========================================================================
   GYARA GYARA — Checkout & Mock Payment Logic
   Invokes deployed Edge Functions: create-mock-order & process-mock-payment
   ========================================================================== */

(function () {
  const db = window.GyaraDB;
  const auth = window.GyaraAuth;
  const store = window.GyaraStore;
  if (!db || !auth || !store) return;

  const addrContainer = document.getElementById('addrContainer');
  const summaryItems = document.getElementById('summaryItems');
  const sumSubtotal = document.getElementById('sumSubtotal');
  const sumShipping = document.getElementById('sumShipping');
  const sumTotal = document.getElementById('sumTotal');
  const createOrderBtn = document.getElementById('createOrderBtn');
  const orderFeedback = document.getElementById('orderFeedback');
  const paymentCard = document.getElementById('paymentCard');
  const pendingOrderInfo = document.getElementById('pendingOrderInfo');
  const payFeedback = document.getElementById('payFeedback');

  let currentUser = null;
  let selectedAddressId = null;
  let selectedMethod = 'upi';
  let selectedBank = 'Demo Bank A';
  let activeOrder = null;
  let checkoutRequestId = `co_${crypto.randomUUID()}`;
  let paymentRequestId = null;
  let isBusy = false;

  const panels = {
    upi: document.getElementById('panel-upi'),
    card: document.getElementById('panel-card'),
    netbanking: document.getElementById('panel-netbanking'),
    confirm: document.getElementById('panel-confirm'),
    success: document.getElementById('panel-success'),
    failed: document.getElementById('panel-failed'),
  };

  function showPanel(name) {
    Object.keys(panels).forEach((k) => {
      if (panels[k]) panels[k].hidden = (k !== name);
    });
  }

  function updateMethodAmounts() {
    const label = activeOrder
      ? store.formatINR((activeOrder.total_paise || 0) / 100)
      : sumTotal.textContent;
    const upiPill = document.getElementById('upiAmountPill');
    const cardPill = document.getElementById('cardAmountPill');
    const nbPill = document.getElementById('nbAmountPill');
    if (upiPill) upiPill.textContent = label;
    if (cardPill) cardPill.textContent = label;
    if (nbPill) nbPill.textContent = label;
  }

  function showBox(el, msg, ok = false) {
    if (!el) return;
    if (!msg) { el.hidden = true; return; }
    el.textContent = msg;
    el.className = `co-feedback${ok ? ' co-feedback--ok' : ''}`;
    el.hidden = false;
  }

  function renderSummary() {
    const items = store.getCart();
    const totals = store.getCartTotals(items);
    store.updateHeaderBadges();

    if (items.length === 0) {
      summaryItems.innerHTML = '<p style="color:#625D54;font-size:14px;">Your cart is empty. <a href="shop.html" style="text-decoration:underline;">Browse Catalog</a></p>';
      sumSubtotal.textContent = store.formatINR(0);
      sumShipping.textContent = store.formatINR(0);
      sumTotal.textContent = store.formatINR(0);
      createOrderBtn.disabled = true;
      return;
    }

    summaryItems.innerHTML = items.map((e) => {
      const c = e.customization;
      const hasCustom = c && typeof c === 'object' && (c.material || c.frame || c.size || c.canvasType);
      const metaParts = hasCustom
        ? [c.material, c.frame, c.size ? `${c.size} in` : '', c.canvasType].filter(Boolean)
        : [];
      const meta = metaParts.length > 0 ? metaParts.join(' · ') : `Qty: ${e.qty}`;
      return `
        <div class="sum-item">
          <img src="${e.image}" alt="${e.name}" />
          <div>
            <div class="sum-item__name">${e.name} × ${e.qty}</div>
            <div class="sum-item__meta">${meta}</div>
          </div>
          <div class="sum-item__price">${store.formatINR(e.unitPrice * e.qty)}</div>
        </div>
      `;
    }).join('');

    sumSubtotal.textContent = store.formatINR(totals.subtotal);
    sumShipping.textContent = totals.shipping === 0 ? 'Free' : store.formatINR(totals.shipping);
    sumTotal.textContent = store.formatINR(totals.total);
    createOrderBtn.disabled = false;
  }

  async function loadAddresses() {
    const sb = db.getClient();
    const { data, error } = await sb
      .from('addresses')
      .select('id, full_name, phone, address_line1, address_line2, city, state, pincode, country, is_default')
      .eq('user_id', currentUser.id)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });

    if (error || !data || data.length === 0) {
      addrContainer.innerHTML = '<p style="color:#625D54;font-size:14px;">No saved addresses found. Please add one in your Profile.</p>';
      selectedAddressId = null;
      return;
    }

    selectedAddressId = data[0].id;
    addrContainer.innerHTML = data.map((a, idx) => `
      <label class="addr-option ${idx === 0 ? 'selected' : ''}" data-addr-id="${a.id}">
        <input type="radio" name="shippingAddr" value="${a.id}" ${idx === 0 ? 'checked' : ''} />
        <div class="addr-meta">
          <strong>${a.full_name}</strong>${a.is_default ? ' · Default' : ''}<br />
          ${a.address_line1}${a.address_line2 ? ', ' + a.address_line2 : ''}<br />
          ${a.city}, ${a.state} – ${a.pincode}, ${a.country || 'India'}<br />
          Phone: ${a.phone}
        </div>
      </label>
    `).join('');

    addrContainer.querySelectorAll('.addr-option').forEach((lbl) => {
      lbl.addEventListener('click', () => {
        addrContainer.querySelectorAll('.addr-option').forEach((l) => l.classList.remove('selected'));
        lbl.classList.add('selected');
        selectedAddressId = lbl.dataset.addrId;
      });
    });
  }

  // Payment method selector
  document.querySelectorAll('.pm-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isBusy) return;
      document.querySelectorAll('.pm-option').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMethod = btn.dataset.method;
      showBox(payFeedback, '');
      updateMethodAmounts();
      showPanel(selectedMethod);
    });
  });

  // Net Banking demo bank selector
  document.querySelectorAll('.bank-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isBusy) return;
      document.querySelectorAll('.bank-option').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedBank = btn.dataset.bank || 'Demo Bank A';
      const lbl = document.getElementById('selectedBankLabel');
      if (lbl) lbl.textContent = selectedBank;
    });
  });

  function openConfirmStep(methodLabel) {
    if (!activeOrder || isBusy) return;
    showBox(payFeedback, '');
    const heading = document.getElementById('confirmHeading');
    const subtext = document.getElementById('confirmSubtext');
    if (heading) heading.textContent = 'Waiting for simulated payment confirmation…';
    if (subtext) {
      subtext.textContent = `${methodLabel} · Amount: ${store.formatINR((activeOrder.total_paise || 0) / 100)} · Choose an outcome below.`;
    }
    showPanel('confirm');
  }

  const startUpiBtn = document.getElementById('startUpiBtn');
  if (startUpiBtn) startUpiBtn.addEventListener('click', () => openConfirmStep('UPI (testuser@demo-upi)'));

  const startCardBtn = document.getElementById('startCardBtn');
  if (startCardBtn) startCardBtn.addEventListener('click', () => openConfirmStep('Test Card (•••• 4242)'));

  const startNbBtn = document.getElementById('startNbBtn');
  if (startNbBtn) startNbBtn.addEventListener('click', () => openConfirmStep(`Net Banking (${selectedBank})`));

  async function processOutcome(outcome) {
    if (isBusy || !activeOrder) return;
    if (outcome === 'cancelled') {
      const ok = window.confirm('Cancel this simulated payment? Your order will remain pending and your cart will stay intact.');
      if (!ok) return;
    }

    isBusy = true;
    document.querySelectorAll('[data-outcome], [data-cancel-btn], .pm-option').forEach((b) => { b.disabled = true; });
    showBox(payFeedback, '');

    try {
      const sb = db.getClient();
      const { data, error } = await sb.functions.invoke('process-mock-payment', {
        body: {
          order_id: activeOrder.order_id,
          request_id: paymentRequestId || `pay_${crypto.randomUUID()}`,
          payment_method: selectedMethod,
          outcome,
        },
      });

      if (error) throw new Error(error.message || 'Payment simulation failed.');
      if (data && data.error) throw new Error(data.error);

      if (outcome === 'success') {
        const successDetails = document.getElementById('successDetails');
        if (successDetails) {
          successDetails.textContent = `Transaction ID: ${data.transaction_id} · Method: ${(data.payment_method || selectedMethod).toUpperCase()} · Paid: ${store.formatINR((data.amount_paise || 0) / 100)}`;
        }
        showPanel('success');
        await store.syncFromCloud(currentUser.id);
        setTimeout(() => {
          window.location.href = `order-success.html?order_id=${encodeURIComponent(data.order_id)}`;
        }, 1100);
        return;
      }

      // Generate fresh request_id for next genuinely new retry attempt
      paymentRequestId = `pay_${crypto.randomUUID()}`;

      if (outcome === 'failed') {
        const failedDetails = document.getElementById('failedDetails');
        if (failedDetails) {
          failedDetails.textContent = `Test Transaction ID: ${data.transaction_id}. Your order remains pending and your cart is intact.`;
        }
        showPanel('failed');
      } else {
        showPanel(selectedMethod);
        showBox(payFeedback, `Payment cancelled (TX: ${data.transaction_id}). Your pending order and cart are preserved.`);
      }
    } catch (err) {
      showBox(payFeedback, err.message || 'Payment request failed.');
    } finally {
      isBusy = false;
      document.querySelectorAll('[data-outcome], [data-cancel-btn], .pm-option').forEach((b) => { b.disabled = false; });
    }
  }

  // Cancel buttons inside method panels
  document.querySelectorAll('[data-cancel-btn]').forEach((btn) => {
    btn.addEventListener('click', () => processOutcome('cancelled'));
  });

  // Retry & Change Method buttons in failed state
  const retrySameMethodBtn = document.getElementById('retrySameMethodBtn');
  if (retrySameMethodBtn) {
    retrySameMethodBtn.addEventListener('click', () => {
      showBox(payFeedback, '');
      showPanel(selectedMethod);
    });
  }
  const changeMethodBtn = document.getElementById('changeMethodBtn');
  if (changeMethodBtn) {
    changeMethodBtn.addEventListener('click', () => {
      showBox(payFeedback, '');
      showPanel(selectedMethod);
    });
  }

  // Step 2: Invoke create-mock-order Edge Function
  createOrderBtn.addEventListener('click', async () => {
    if (isBusy) return;
    if (!selectedAddressId) {
      showBox(orderFeedback, 'Please select or add a shipping address before proceeding.');
      return;
    }

    isBusy = true;
    createOrderBtn.disabled = true;
    createOrderBtn.textContent = 'Creating test order…';
    showBox(orderFeedback, '');

    try {
      const sb = db.getClient();
      const { data, error } = await sb.functions.invoke('create-mock-order', {
        body: {
          address_id: selectedAddressId,
          checkout_request_id: checkoutRequestId,
        },
      });

      if (error) throw new Error(error.message || 'Unable to create test order.');
      if (data && data.error) throw new Error(data.error);

      activeOrder = data;
      paymentRequestId = `pay_${crypto.randomUUID()}`;

      sumSubtotal.textContent = store.formatINR((data.subtotal_paise || 0) / 100);
      sumShipping.textContent = (data.shipping_paise || 0) === 0 ? 'Free' : store.formatINR(data.shipping_paise / 100);
      sumTotal.textContent = store.formatINR((data.total_paise || 0) / 100);

      pendingOrderInfo.textContent = `Order ID: ${data.order_id} · Amount: ${store.formatINR((data.total_paise || 0) / 100)} (${data.currency || 'INR'}) · Status: ${data.order_status}`;
      updateMethodAmounts();
      showPanel(selectedMethod);
      paymentCard.hidden = false;
      showBox(orderFeedback, 'Test order created! Choose a simulated payment method below.', true);
      paymentCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      showBox(orderFeedback, err.message || 'Could not create order. Please try again.');
    } finally {
      isBusy = false;
      createOrderBtn.disabled = false;
      createOrderBtn.textContent = activeOrder ? 'Order Created (Ready to Pay)' : 'Proceed to Mock Payment';
    }
  });

  // Step 3: Outcome buttons inside confirmation panel
  document.querySelectorAll('[data-outcome]').forEach((btn) => {
    btn.addEventListener('click', () => processOutcome(btn.dataset.outcome));
  });

  // Init with proper authentication guard (hide checkout steps until signed in)
  async function initCheckout() {
    createOrderBtn.disabled = true;
    showBox(orderFeedback, '');

    const createOrderCard = document.getElementById('createOrderCard');
    const summaryAside = document.querySelector('.co-grid > aside');
    const manageAddrBtn = document.querySelector('.co-grid a[href="profile.html"]');

    try {
      const user = await auth.getUser();
      if (!user) {
        if (createOrderCard) createOrderCard.hidden = true;
        if (paymentCard) paymentCard.hidden = true;
        if (summaryAside) summaryAside.hidden = true;
        if (manageAddrBtn) {
          manageAddrBtn.hidden = true;
          if (manageAddrBtn.parentElement) manageAddrBtn.parentElement.hidden = true;
        }

        addrContainer.innerHTML = `
          <div style="text-align:center;padding:20px 10px;">
            <p style="font-size:15px;color:#24211B;margin-bottom:16px;">
              Please sign in first to continue to checkout. Your cart and wishlist will be preserved.
            </p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              <a href="index.html?login=1&next=checkout.html" class="btn-primary-navy" style="width:auto;padding:0 26px;display:inline-flex;align-items:center;">Sign In First</a>
              <button type="button" class="btn-outline" id="retryAuthBtn" style="height:40px;padding:0 18px;">Retry</button>
            </div>
          </div>
        `;
        const retryBtn = document.getElementById('retryAuthBtn');
        if (retryBtn) retryBtn.addEventListener('click', initCheckout);
        return;
      }

      if (createOrderCard) createOrderCard.hidden = false;
      if (summaryAside) summaryAside.hidden = false;
      if (manageAddrBtn) {
        manageAddrBtn.hidden = false;
        if (manageAddrBtn.parentElement) manageAddrBtn.parentElement.hidden = false;
      }

      currentUser = user;
      if (db.fetchActiveProducts) await db.fetchActiveProducts();
      await store.syncFromCloud(user.id);
      renderSummary();
      await loadAddresses();
    } catch (err) {
      if (createOrderCard) createOrderCard.hidden = true;
      if (summaryAside) summaryAside.hidden = true;
      if (manageAddrBtn) manageAddrBtn.hidden = true;
      addrContainer.innerHTML = `
        <div style="padding:12px 0;text-align:center;">
          <p style="font-size:14px;color:#9B2C2C;margin-bottom:10px;">
            Unable to verify your session right now. Please check your connection and retry.
          </p>
          <button type="button" class="btn-outline" id="retryCheckoutBtn" style="height:38px;padding:0 18px;">Retry</button>
        </div>
      `;
      const retryBtn = document.getElementById('retryCheckoutBtn');
      if (retryBtn) retryBtn.addEventListener('click', initCheckout);
      showBox(orderFeedback, err.message || 'Unable to initialize checkout.');
    }
  }

  initCheckout();
})();
