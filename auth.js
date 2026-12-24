/* ==========================================================================
   GYARA GYARA — Shared Supabase Authentication Module
   Reuses window.GyaraDB.getClient() — never creates a duplicate client.
   ========================================================================== */

(function (global) {
  function getRedirectURL(targetPage = 'index.html') {
    const allowedPages = new Set([
      'index.html',
      'shop.html',
      'product.html',
      'cart.html',
      'wishlist.html',
      'profile.html',
      'checkout.html',
      'about.html',
      'order-success.html',
    ]);
    const cleanTarget = String(targetPage || 'index.html').split('?')[0].split('#')[0];
    const safePage = allowedPages.has(cleanTarget) ? targetPage : 'index.html';
    return new URL(safePage, window.location.origin + '/').href;
  }

  function getSB() {
    if (!global.GyaraDB || typeof global.GyaraDB.getClient !== 'function') {
      throw new Error('Supabase configuration (supabase-config.js) must load before auth.js');
    }
    return global.GyaraDB.getClient();
  }

  async function getSession() {
    const { data, error } = await getSB().auth.getSession();
    if (error) throw error;
    return data.session || null;
  }

  async function getUser() {
    const { data, error } = await getSB().auth.getUser();
    if (error) return null;
    return data.user || null;
  }

  function onAuthStateChange(callback) {
    return getSB().auth.onAuthStateChange((event, session) => {
      if (typeof callback === 'function') callback(event, session);
    });
  }

  function normalizePhone(input) {
    const cleaned = String(input || '').trim().replace(/[\s\-()]/g, '');
    return cleaned.startsWith('+') ? cleaned : `+91${cleaned}`;
  }

  function isPhoneIdentifier(input) {
    const cleaned = String(input || '').trim();
    return !cleaned.includes('@') && /^\+?[\d\s\-()]{8,15}$/.test(cleaned);
  }

  async function signUp({ fullName, email, password }) {
    const identifier = String(email || '').trim();
    const payload = isPhoneIdentifier(identifier)
      ? {
          phone: normalizePhone(identifier),
          password,
          options: { data: { full_name: fullName.trim() } },
        }
      : {
          email: identifier,
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: getRedirectURL(),
          },
        };
    const { data, error } = await getSB().auth.signUp(payload);
    if (error) throw error;
    return data;
  }

  async function signIn({ email, password }) {
    const identifier = String(email || '').trim();
    const payload = isPhoneIdentifier(identifier)
      ? { phone: normalizePhone(identifier), password }
      : { email: identifier, password };
    const { data, error } = await getSB().auth.signInWithPassword(payload);
    if (error) throw error;
    return data;
  }

  async function signInWithGoogle() {
    const { data, error } = await getSB().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getRedirectURL(),
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) throw error;
    return data;
  }

  async function signInWithPhoneOtp(phone) {
    const cleaned = String(phone || '').trim().replace(/\s+/g, '');
    const normalized = cleaned.startsWith('+') ? cleaned : `+91${cleaned}`;
    const { data, error } = await getSB().auth.signInWithOtp({ phone: normalized });
    if (error) throw error;
    return { data, phone: normalized };
  }

  async function verifyPhoneOtp(phone, token) {
    const cleaned = String(phone || '').trim().replace(/\s+/g, '');
    const normalized = cleaned.startsWith('+') ? cleaned : `+91${cleaned}`;
    const { data, error } = await getSB().auth.verifyOtp({
      phone: normalized,
      token: String(token || '').trim(),
      type: 'sms',
    });
    if (error) throw error;
    return data;
  }

  async function resendVerification(email) {
    const { data, error } = await getSB().auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: getRedirectURL(),
      },
    });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    const { error } = await getSB().auth.signOut();
    if (error) throw error;
  }

  async function resetPassword(email) {
    const { data, error } = await getSB().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getRedirectURL(),
    });
    if (error) throw error;
    return data;
  }

  async function updatePassword(newPassword) {
    const { data, error } = await getSB().auth.updateUser({ password: newPassword });
    if (error) throw error;
    return data;
  }

  function getDisplayName(user) {
    if (!user) return null;
    const meta = user.user_metadata || {};
    return meta.full_name || meta.name || (user.email ? user.email.split('@')[0] : 'Account');
  }

  /**
   * Ensures a customer profile row exists in Supabase `profiles`
   * without overwriting manually updated names or phone numbers.
   */
  async function ensureProfile(user) {
    if (!user || !user.id) return null;
    try {
      const sb = getSB();
      const { data: existing, error: selErr } = await sb
        .from('profiles')
        .select('id, full_name, phone')
        .eq('id', user.id)
        .maybeSingle();

      if (selErr) return null;
      if (existing) return existing;

      const fullName = getDisplayName(user) || '';
      const { data: created, error: insErr } = await sb
        .from('profiles')
        .insert({ id: user.id, full_name: fullName, phone: '' })
        .select('id, full_name, phone')
        .maybeSingle();

      if (insErr) return null;
      return created;
    } catch {
      return null;
    }
  }

  global.GyaraAuth = {
    getRedirectURL,
    getSession,
    getUser,
    onAuthStateChange,
    signUp,
    signIn,
    signInWithGoogle,
    signInWithPhoneOtp,
    verifyPhoneOtp,
    resendVerification,
    signOut,
    resetPassword,
    updatePassword,
    getDisplayName,
    ensureProfile,
  };
})(window);
