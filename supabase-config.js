/* ==========================================================================
   GYARA GYARA — Supabase JavaScript v2 Client Configuration
   Uses ONLY the public publishable key (safe for frontend use).
   ========================================================================== */

(function (global) {
  const SUPABASE_URL = 'https://gghsfjsipbcdktftcqrd.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_KSSv_s_dzhKtT4E0G9OP7A_6nU5u9s_';

  let client = null;
  let cachePromise = null;

  function getClient() {
    if (client) return client;
    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      throw new Error('Supabase JS v2 library is not loaded.');
    }
    client = global.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    return client;
  }

  function mapProductRow(row) {
    const pricePaise = Number(row.price_paise);
    const priceRupees = Number.isFinite(pricePaise) ? pricePaise / 100 : 0;

    return {
      id: String(row.id),
      name: row.name || 'Untitled Product',
      category: row.category || 'Japandi',
      description: row.description || '',
      desc: row.description || '',
      price_paise: Number.isFinite(pricePaise) ? pricePaise : 0,
      price: priceRupees,
      image: row.image_url || '',
      image_url: row.image_url || '',
      material: row.material || '',
      color: row.color || '',
      texture: row.texture || '',
      dimensions: row.dimensions || '',
      stock: Number.isFinite(Number(row.stock)) ? Number(row.stock) : 0,
      customizable: Boolean(row.customizable),
      is_active: row.is_active !== false,
      created_at: row.created_at || null,
      inCatalog: true,
    };
  }

  async function fetchActiveProducts(forceRefresh = false) {
    if (cachePromise && !forceRefresh) return cachePromise;

    cachePromise = (async () => {
      const sb = getClient();
      const { data, error } = await sb
        .from('products')
        .select('id, name, category, description, price_paise, image_url, material, color, texture, dimensions, stock, customizable, is_active, created_at')
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      if (error) {
        cachePromise = null;
        throw new Error(error.message || 'Unable to load products from Supabase.');
      }

      const mapped = (Array.isArray(data) ? data : []).map(mapProductRow);
      if (global.GyaraCatalog && typeof global.GyaraCatalog.hydrateFromDB === 'function') {
        global.GyaraCatalog.hydrateFromDB(mapped);
      }
      return mapped;
    })();

    return cachePromise;
  }

  global.GyaraDB = {
    SUPABASE_URL,
    getClient,
    fetchActiveProducts,
  };
})(window);
