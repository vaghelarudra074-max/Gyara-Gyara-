/* ==========================================================================
   GYARA GYARA — Centralized Master Product Catalog & Pricing Rules
   Single source of truth shared across all pages.
   ========================================================================== */

(function (global) {
  const IMG_A = 'https://images.unsplash.com/photo-1597696929736-6d13bed8e6a8?auto=format&fit=crop&w=1200&q=85';
  const IMG_B = 'https://images.unsplash.com/photo-1792541844474-e49059c13a25?auto=format&fit=crop&w=1200&q=85';

  const CANVAS_PRICING = {
    sizeExtra: {
      '12': -500,
      '18': -200,
      '22': 0,
      '24': 600,
      '30': 1400,
    },
    frameExtra: {
      'Natural Oak': 0,
      'Black': 200,
      'Walnut': 350,
      'No Frame': -400,
    },
  };

  const VALID_CATEGORIES = ['Japandi', 'Elementary', 'Sets', 'Canvas'];

  const PRODUCTS = [
    // --- Homepage Featured Selection ---
    {
      id: 'ribana-1',
      name: 'Ribana - 3',
      category: 'Japandi',
      price: 1999,
      image: IMG_A,
      featured: true,
      material: 'Stoneware',
      color: 'Earth Brown',
      texture: 'Ribbed Matte',
      l: '14cm',
      w: '10cm',
      h: '22cm',
      desc: 'A sculptural vase with a curvy, double-gourd silhouette showcasing a warm natural grain. The concentric rings enhance its organic charm.',
    },
    {
      id: 'ribana-2',
      name: 'Ribana - 4',
      category: 'Elementary',
      price: 2299,
      image: IMG_B,
      featured: true,
      material: 'Ceramic',
      color: 'Sandstone',
      texture: 'Sculpted',
      l: '16cm',
      w: '12cm',
      h: '24cm',
      desc: 'Hand-shaped minimalist vessel finished in a soft tactile glaze that pairs gracefully with dried stems or open shelving.',
    },
    {
      id: 'ribana-3',
      name: 'Aara Trio',
      category: 'Sets',
      price: 3499,
      image: IMG_A,
      featured: true,
      material: 'Stoneware',
      color: 'Mixed Earth',
      texture: 'Raw Clay',
      l: '28cm',
      w: '12cm',
      h: '26cm',
      desc: 'A coordinated trio of handcrafted ceramic vessels designed to bring calm rhythm and warmth to living spaces.',
    },
    {
      id: 'ribana-4',
      name: 'Kintsugi Calm',
      category: 'Canvas',
      price: 1799,
      image: IMG_B,
      featured: true,
      customizable: true,
      material: 'Archival Canvas',
      color: 'Warm Cream',
      texture: 'Matte Print',
      l: '45cm',
      w: '3cm',
      h: '60cm',
      desc: 'Minimalist abstract wall artwork celebrating subtle organic veins and serene neutral tones.',
    },
    {
      id: 'ribana-5',
      name: 'Sora Vessel',
      category: 'Japandi',
      price: 2150,
      image: IMG_A,
      featured: true,
      material: 'Stoneware',
      color: 'Warm Taupe',
      texture: 'Smooth Matte',
      l: '15cm',
      w: '15cm',
      h: '25cm',
      desc: 'Gracefully tapered ceramic vessel designed for pampas grass and sculptural dried branches.',
    },

    // --- Main Shop Catalog (12 unique pottery & décor items) ---
    {
      id: 'ethera-b',
      name: 'Meera Fluted Urn',
      category: 'Japandi',
      price: 1850,
      image: 'assets/images/products/ethera-b.png',
      inCatalog: true,
      material: 'Terracotta Clay',
      color: 'Antique Bronze',
      texture: 'Hand-Fluted',
      l: '14cm',
      w: '14cm',
      h: '23cm',
      desc: 'Gracefully flared heirloom urn adorned with subtle hand-pressed relief lines and a warm burnished sheen.',
    },
    {
      id: 'ethera-c',
      name: 'Kora Ribbed Vase',
      category: 'Japandi',
      price: 1450,
      image: 'assets/images/products/ethera-c.png',
      inCatalog: true,
      material: 'Stoneware',
      color: 'Teak Umber',
      texture: 'Linear Grain',
      l: '12cm',
      w: '12cm',
      h: '21cm',
      desc: 'Wheel-thrown stoneware vessel scored with flowing vertical grooves reminiscent of aged river wood.',
    },
    {
      id: 'ethera-d',
      name: 'Vana Ash Vessel',
      category: 'Elementary',
      price: 1650,
      image: 'assets/images/products/ethera-d.png',
      inCatalog: true,
      material: 'High-Fire Clay',
      color: 'Forest Ash',
      texture: 'Mineral Glaze',
      l: '13cm',
      w: '13cm',
      h: '22cm',
      desc: 'Finished in a smoky speckled ash glaze that shifts softly between slate grey and mossy earth tones.',
    },
    {
      id: 'ethera-e',
      name: 'Aranya Clay Pot',
      category: 'Elementary',
      price: 1350,
      image: 'assets/images/products/ethera-e.png',
      inCatalog: true,
      material: 'Red Clay',
      color: 'Burnt Cocoa',
      texture: 'Textured Matte',
      l: '13cm',
      w: '11cm',
      h: '19cm',
      desc: 'Compact rustic pot shaped by hand to celebrate the tactile warmth of unrefined Indian earth clay.',
    },
    {
      id: 'sandel-vase',
      name: 'Tvara Carved Amphora',
      category: 'Japandi',
      price: 4499,
      image: 'assets/images/products/sandel-vase.png',
      inCatalog: true,
      material: 'Kiln Stoneware',
      color: 'Muted Sage',
      texture: 'Fine Carved',
      l: '15cm',
      w: '12cm',
      h: '26cm',
      desc: 'Tall sculptural amphora featuring delicate hand-carved motifs and a serene coastal mineral finish.',
    },
    {
      id: 'abstract-art',
      name: 'Chitra Earth Canvas',
      category: 'Canvas',
      price: 4999,
      image: 'assets/images/products/abstract-art.png',
      inCatalog: true,
      customizable: true,
      material: 'Cotton Canvas',
      color: 'Ochre & Teal',
      texture: 'Layered Relief',
      l: '50cm',
      w: '3cm',
      h: '70cm',
      desc: 'Statement gallery artwork evoking terraced clay ridges in warm ochre, ivory, and muted slate.',
    },
    {
      id: 'wood-flowers',
      name: 'Kusum Blossom Vase',
      category: 'Japandi',
      price: 1750,
      image: 'assets/images/products/wood-flowers.png',
      inCatalog: true,
      material: 'Mango Wood',
      color: 'Golden Honey',
      texture: 'Turned Grain',
      l: '14cm',
      w: '14cm',
      h: '22cm',
      desc: 'Softly rounded hand-turned vessel crafted to frame delicate dried stems and pastel blooms.',
    },
    {
      id: 'orange-bloom',
      name: 'Surya Marigold Jar',
      category: 'Elementary',
      price: 1899,
      image: 'assets/images/products/orange-bloom.png',
      inCatalog: true,
      material: 'Seasoned Wood',
      color: 'Warm Amber',
      texture: 'Satin Smooth',
      l: '13cm',
      w: '13cm',
      h: '21cm',
      desc: 'Sunlit amber vase designed to bring vibrant warmth to coffee tables, consoles, and quiet corners.',
    },
    {
      id: 'light-wood',
      name: 'Shwet Birch Vessel',
      category: 'Japandi',
      price: 1599,
      image: 'assets/images/products/light-wood.png',
      inCatalog: true,
      material: 'Pale Ash Wood',
      color: 'Ivory Oak',
      texture: 'Silky Matte',
      l: '12cm',
      w: '12cm',
      h: '23cm',
      desc: 'Minimalist pale vessel showcasing delicate light-toned grain lines for airy Japandi interiors.',
    },
    {
      id: 'dark-wood',
      name: 'Kala Walnut Urn',
      category: 'Elementary',
      price: 2099,
      image: 'assets/images/products/dark-wood.png',
      inCatalog: true,
      material: 'Smoked Walnut',
      color: 'Deep Espresso',
      texture: 'Hand-Polished',
      l: '14cm',
      w: '12cm',
      h: '25cm',
      desc: 'Richly contoured dark urn whose swirling grain anchors neutral shelving with quiet sophistication.',
    },
    {
      id: 'bamboo-vase',
      name: 'Venu Cane Planter',
      category: 'Sets',
      price: 3799,
      image: 'assets/images/products/bamboo-vase.png',
      inCatalog: true,
      material: 'Natural Cane',
      color: 'Raw Sandstone',
      texture: 'Ribbed Weave',
      l: '16cm',
      w: '16cm',
      h: '28cm',
      desc: 'Tall sculptural vessel ideal for lush indoor foliage, palm fronds, and grounding entryway accents.',
    },
    {
      id: 'ceramic-duo',
      name: 'Yugma Ceramic Duo',
      category: 'Sets',
      price: 2699,
      image: 'assets/images/products/ceramic-duo.png',
      inCatalog: true,
      material: 'Stoneware Set',
      color: 'Clay & Cream',
      texture: 'Concentric Ring',
      l: '22cm',
      w: '12cm',
      h: '21cm',
      desc: 'A harmonious pair of wheel-thrown vessels shaped to complement one another on dining or side tables.',
    },

    // --- Canvas Collection (7 unique HD artworks) ---
    {
      id: 'canvas-ocean',
      name: 'Samudra Wave Canvas',
      category: 'Canvas',
      price: 5499,
      image: 'assets/images/products/canvas-ocean.jpg',
      inCatalog: true,
      customizable: true,
      material: 'Cotton Canvas',
      color: 'Deep Teal & Gold',
      texture: 'Impasto Stroke',
      l: '60cm',
      w: '4cm',
      h: '60cm',
      desc: 'Sweeping ocean-blue brushwork streaked with delicate metallic gold foil, framed in natural light oak.',
    },
    {
      id: 'canvas-arches',
      name: 'Udaya Arch Canvas',
      category: 'Canvas',
      price: 4799,
      image: 'assets/images/products/canvas-arches.jpg',
      inCatalog: true,
      customizable: true,
      material: 'Linen Canvas',
      color: 'Terracotta & Cream',
      texture: 'Woven Matte',
      l: '60cm',
      w: '4cm',
      h: '60cm',
      desc: 'Minimalist geometric arches meeting a warm terracotta sun, bringing serene architectural balance to neutral walls.',
    },
    {
      id: 'canvas-dunes',
      name: 'Maru Dune Relief',
      category: 'Canvas',
      price: 5299,
      image: 'assets/images/products/canvas-dunes.jpg',
      inCatalog: true,
      customizable: true,
      material: 'Textured Plaster',
      color: 'Sand & Rust',
      texture: 'Sculpted Ridge',
      l: '60cm',
      w: '4cm',
      h: '60cm',
      desc: 'Hand-troweled desert dune ridges layered in ivory, ochre, terracotta, and soft olive plaster.',
    },
    {
      id: 'canvas-kintsugi',
      name: 'Shunya Ink & Gold',
      category: 'Canvas',
      price: 5799,
      image: 'assets/images/products/canvas-kintsugi.jpg',
      inCatalog: true,
      customizable: true,
      material: 'Mixed Media',
      color: 'Charcoal & Gold',
      texture: 'Palette Knife',
      l: '60cm',
      w: '4cm',
      h: '60cm',
      desc: 'Bold expressive charcoal strokes accented with luminous gold leaf over warm textured ivory and taupe.',
    },
    {
      id: 'canvas-botanical',
      name: 'Vana Leaf Relief',
      category: 'Canvas',
      price: 4899,
      image: 'assets/images/products/canvas-botanical.jpg',
      inCatalog: true,
      customizable: true,
      material: 'Textured Canvas',
      color: 'Sage & Cream',
      texture: 'Carved Botanical',
      l: '60cm',
      w: '4cm',
      h: '60cm',
      desc: 'Organic sculptural leaves rendered in calming olive, sage, and soft cream impasto relief.',
    },
    {
      id: 'canvas-cobalt',
      name: 'Neel & Ochre Form',
      category: 'Canvas',
      price: 4599,
      image: 'assets/images/products/canvas-cobalt.jpg',
      inCatalog: true,
      customizable: true,
      material: 'Cotton Canvas',
      color: 'Cobalt & Ochre',
      texture: 'Brushed Acrylic',
      l: '60cm',
      w: '4cm',
      h: '60cm',
      desc: 'Modernist organic forms pairing rich cobalt blue and warm amber ochre across raw cream canvas.',
    },
    {
      id: 'canvas-blush',
      name: 'Gulab Horizon Relief',
      category: 'Canvas',
      price: 5199,
      image: 'assets/images/products/canvas-blush.jpg',
      inCatalog: true,
      customizable: true,
      material: 'Textured Plaster',
      color: 'Blush & Rose Sand',
      texture: 'Sculpted Wave',
      l: '60cm',
      w: '4cm',
      h: '60cm',
      desc: 'Soft sweeping plaster waves layered in dusty rose, blush clay, warm peach, and ivory cream, framed in natural light oak.',
    },
  ];

  let liveProducts = [];
  let isLiveLoaded = false;

  function hydrateFromDB(dbRows) {
    if (!Array.isArray(dbRows)) return;
    liveProducts = dbRows.map((row) => {
      const fallback = PRODUCTS.find((p) => p.id === row.id || p.name.toLowerCase() === String(row.name).toLowerCase());
      return {
        ...row,
        desc: row.desc || (fallback ? fallback.desc : ''),
        description: row.description || (fallback ? fallback.desc : ''),
        material: row.material || (fallback ? fallback.material : 'Handcrafted'),
        color: row.color || (fallback ? fallback.color : 'Natural'),
        texture: row.texture || (fallback ? fallback.texture : 'Artisan Finish'),
        l: row.dimensions || (fallback ? fallback.l : '14cm'),
        w: fallback ? fallback.w : '12cm',
        h: fallback ? fallback.h : '22cm',
        image: row.image || (fallback ? fallback.image : IMG_A),
        customizable: Boolean(row.customizable || row.category === 'Canvas'),
        inCatalog: true,
        featured: Boolean(fallback ? fallback.featured : false),
      };
    });
    isLiveLoaded = true;
  }

  function getActiveList() {
    return isLiveLoaded ? liveProducts : PRODUCTS;
  }

  function getProductById(id) {
    if (!id || typeof id !== 'string') return null;
    return getActiveList().find((p) => p.id === id) || null;
  }

  function isCanvasProduct(product) {
    if (!product) return false;
    return Boolean(
      product.customizable ||
      product.category === 'Canvas' ||
      String(product.id).startsWith('canvas-')
    );
  }

  /**
   * Centralized dynamic pricing calculation.
   * Uses only the defined size & frame customization rules.
   */
  function calculateCustomizationPrice(basePrice, size, frame) {
    const safeBase = Number.isFinite(Number(basePrice)) ? Number(basePrice) : 0;
    const sizeCharge = Number(CANVAS_PRICING.sizeExtra[String(size)] || 0);
    const frameCharge = Number(CANVAS_PRICING.frameExtra[String(frame)] || 0);
    const extraCharge = sizeCharge + frameCharge;
    const unitPrice = Math.max(999, safeBase + extraCharge);
    return {
      basePrice: safeBase,
      sizeCharge,
      frameCharge,
      extraCharge,
      unitPrice,
    };
  }

  global.GyaraCatalog = {
    IMG_A,
    IMG_B,
    VALID_CATEGORIES,
    CANVAS_PRICING,
    PRODUCTS,
    hydrateFromDB,
    isLive: () => isLiveLoaded,
    getFeaturedProducts: () => {
      const list = getActiveList();
      const feat = list.filter((p) => p.featured);
      return feat.length > 0 ? feat : list.slice(0, 5);
    },
    getCatalogProducts: () => getActiveList().filter((p) => p.inCatalog),
    getProductById,
    isCanvasProduct,
    calculateCustomizationPrice,
  };
})(window);
