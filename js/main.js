/**
 * Habesha Thread - Global Application Engine
 * Server-backed cart, search and product data via /api. UI mirrors the original design.
 */

let cartState = { items: [], subtotal: 0, subtotal_cents: 0, total_qty: 0 };
let selectedSize = null;

document.addEventListener('DOMContentLoaded', () => {
  createCartDrawerUI();
  createSearchOverlayUI();
  createToastUI();
  bindGlobalEvents();
  initParallaxFallback();
  refreshCart().catch((err) => console.warn('Cart load failed:', err.message));
});

// ---------- Cart ----------

async function refreshCart() {
  try {
    const { cart } = await HTApi.getCart();
    cartState = cart;
    updateCartCounters();
    renderCartItems();
  } catch (err) {
    console.warn('refreshCart error:', err);
  }
}

function updateCartCounters() {
  const count = cartState.total_qty || 0;
  document.querySelectorAll('.cart-count-badge').forEach((badge) => {
    badge.textContent = count;
    badge.classList.toggle('hidden', count === 0);
  });
}

async function addToCart(productSlug, sizeLabel, qty = 1) {
  try {
    const { cart } = await HTApi.addToCart({ product_slug: productSlug, size_label: sizeLabel, qty });
    cartState = cart;
    updateCartCounters();
    renderCartItems();
    const item = cart.items.find((i) => i.slug === productSlug && i.size_label === sizeLabel);
    showToast(`Added ${item ? item.name : productSlug} (${sizeLabel}) to bag`);
    setTimeout(() => toggleCartDrawer(true), 300);
  } catch (err) {
    showToast(err.message || 'Could not add to bag');
  }
}

async function updateCartItemQty(itemId, change) {
  const current = cartState.items.find((i) => i.id === itemId);
  if (!current) return;
  const nextQty = Math.max(0, current.qty + change);
  try {
    const { cart } = await HTApi.updateCartItem(itemId, nextQty);
    cartState = cart;
    updateCartCounters();
    renderCartItems();
  } catch (err) {
    showToast(err.message || 'Could not update quantity');
  }
}

async function removeCartItem(itemId) {
  try {
    const { cart } = await HTApi.removeCartItem(itemId);
    cartState = cart;
    updateCartCounters();
    renderCartItems();
  } catch (err) {
    showToast(err.message || 'Could not remove item');
  }
}

// ---------- Bindings ----------

function bindGlobalEvents() {
  document.querySelectorAll('.size-selector-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document
        .querySelectorAll('.size-selector-btn')
        .forEach((b) => b.classList.remove('size-btn-active'));
      btn.classList.add('size-btn-active');
      selectedSize = btn.dataset.size || btn.textContent.trim();
    });
  });

  document.querySelectorAll('.cart-trigger').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      toggleCartDrawer(true);
    });
  });

  document.querySelectorAll('.search-trigger').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      toggleSearchOverlay(true);
    });
  });

  document.querySelectorAll('.add-to-cart-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const slug = btn.dataset.productId || btn.dataset.productSlug;
      const size = btn.dataset.size || selectedSize || 'IT 48';
      if (!slug) return;
      addToCart(slug, size);
    });
  });

  const header = document.querySelector('nav, header');
  if (header) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 40) {
        header.classList.add('bg-surface/95', 'shadow-sm');
        header.classList.remove('bg-surface/80', 'bg-surface/90');
      } else {
        header.classList.remove('bg-surface/95', 'shadow-sm');
        header.classList.add('bg-surface/80');
      }
    });
  }

  document.querySelectorAll('details').forEach((el) => {
    el.addEventListener('toggle', () => {
      if (el.open) {
        document.querySelectorAll('details').forEach((other) => {
          if (other !== el) other.open = false;
        });
      }
    });
  });
}

// ---------- Toast ----------

function createToastUI() {
  if (document.getElementById('global-toast')) return;
  const toast = document.createElement('div');
  toast.id = 'global-toast';
  toast.className = 'toast-msg';
  document.body.appendChild(toast);
}

function showToast(message) {
  const toast = document.getElementById('global-toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// ---------- Cart Drawer ----------

function createCartDrawerUI() {
  if (document.getElementById('cart-drawer-container')) return;

  const drawerHtml = `
    <div id="cart-overlay" class="fixed inset-0 z-50 hidden cart-overlay opacity-0"></div>
    <div id="cart-panel" class="fixed top-0 right-0 h-full w-full sm:w-[480px] bg-[#fbf9f8] border-l border-outline/10 z-50 drawer-transition transform translate-x-full shadow-2xl flex flex-col">
      <div class="px-md py-md border-b border-outline/10 flex justify-between items-center bg-[#1a1a1a] text-white">
        <h3 class="font-label-lg uppercase tracking-widest text-[14px]">YOUR BAG (<span id="cart-total-qty">0</span>)</h3>
        <button id="cart-close-btn" class="p-2 hover:text-[#d4af37] transition-colors">
          <span class="material-symbols-outlined align-middle">close</span>
        </button>
      </div>
      <div id="cart-items-list" class="flex-1 overflow-y-auto px-md py-md space-y-md"></div>
      <div class="border-t border-outline/10 p-md bg-[#efeded] space-y-md">
        <div class="flex justify-between items-baseline">
          <span class="font-label-lg uppercase tracking-wider text-sm">Estimated Subtotal</span>
          <span id="cart-subtotal" class="font-headline-md text-xl font-bold">$0.00</span>
        </div>
        <p class="text-xs text-on-surface-variant leading-relaxed">Tax and shipping calculated at checkout.</p>
        <button id="checkout-cta" class="w-full bg-[#1a1a1a] text-white py-lg font-label-lg uppercase tracking-[0.2em] hover:bg-[#d4af37] hover:text-[#1a1a1a] transition-all duration-300">
          PROCEED TO CHECKOUT
        </button>
      </div>
    </div>
  `;

  const wrapper = document.createElement('div');
  wrapper.id = 'cart-drawer-container';
  wrapper.innerHTML = drawerHtml;
  document.body.appendChild(wrapper);

  document.getElementById('cart-close-btn').addEventListener('click', () => toggleCartDrawer(false));
  document.getElementById('cart-overlay').addEventListener('click', () => toggleCartDrawer(false));
  document.getElementById('checkout-cta').addEventListener('click', () => {
    if (!cartState.items || cartState.items.length === 0) {
      showToast('YOUR BAG IS EMPTY');
      return;
    }
    window.location.href = 'checkout.html';
  });

  renderCartItems();
}

function toggleCartDrawer(open) {
  const overlay = document.getElementById('cart-overlay');
  const panel = document.getElementById('cart-panel');
  if (!overlay || !panel) return;

  if (open) {
    refreshCart();
    overlay.classList.remove('hidden');
    void overlay.offsetHeight;
    overlay.classList.add('opacity-100');
    panel.classList.remove('translate-x-full');
  } else {
    overlay.classList.remove('opacity-100');
    panel.classList.add('translate-x-full');
    setTimeout(() => overlay.classList.add('hidden'), 400);
  }
}

function renderCartItems() {
  const container = document.getElementById('cart-items-list');
  const totalQtyText = document.getElementById('cart-total-qty');
  const subtotalText = document.getElementById('cart-subtotal');
  if (!container) return;

  const items = cartState.items || [];
  const totalQty = items.reduce((t, i) => t + i.qty, 0);
  if (totalQtyText) totalQtyText.textContent = totalQty;
  if (subtotalText)
    subtotalText.textContent = `$${(cartState.subtotal || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
    })}`;

  if (items.length === 0) {
    container.innerHTML = `
      <div class="h-64 flex flex-col justify-center items-center text-center space-y-md text-on-surface-variant">
        <span class="material-symbols-outlined text-[48px] text-[#d4af37] opacity-60">shopping_bag</span>
        <p class="font-headline-md italic">The Loom awaits your curation.</p>
        <p class="font-label-sm uppercase tracking-widest text-xs">YOUR BAG IS CURRENTLY EMPTY.</p>
        <button onclick="toggleCartDrawer(false);" class="border border-[#1a1a1a] px-lg py-md text-xs font-label-lg uppercase hover:bg-[#1a1a1a] hover:text-white transition-all">
          Browse Curation
        </button>
      </div>`;
    return;
  }

  container.innerHTML = items
    .map(
      (item) => `
      <div class="flex gap-md py-md border-b border-outline/5 items-center">
        <img src="${item.image || ''}" alt="${item.name}" class="w-20 h-24 object-cover border border-outline/5" />
        <div class="flex-1 space-y-1">
          <h4 class="font-headline-md text-sm font-bold uppercase leading-tight">${item.name}</h4>
          <p class="text-xs text-[#d4af37] font-medium uppercase tracking-wider">SIZE: ${item.size_label}</p>
          <div class="flex items-center gap-xs pt-1">
            <button onclick="updateCartItemQty('${item.id}', -1);" class="w-6 h-6 border border-outline/20 hover:border-black flex items-center justify-center text-xs">
              <span class="material-symbols-outlined text-xs">remove</span>
            </button>
            <span class="w-8 text-center text-xs font-label-lg font-bold">${item.qty}</span>
            <button onclick="updateCartItemQty('${item.id}', 1);" class="w-6 h-6 border border-outline/20 hover:border-black flex items-center justify-center text-xs">
              <span class="material-symbols-outlined text-xs">add</span>
            </button>
          </div>
        </div>
        <div class="text-right flex flex-col justify-between h-20">
          <span class="font-label-lg text-sm font-bold text-[#1a1a1a]">$${(item.line_total_cents / 100).toLocaleString()}</span>
          <button onclick="removeCartItem('${item.id}');" class="text-xs text-on-surface-variant hover:text-red-600 transition-colors uppercase tracking-widest text-[10px] mt-2 underline">
            Remove
          </button>
        </div>
      </div>`
    )
    .join('');
}

// ---------- Search ----------

function createSearchOverlayUI() {
  if (document.getElementById('search-overlay-container')) return;

  const searchHtml = `
    <div id="search-overlay" class="fixed inset-0 z-50 bg-[#fbf9f8]/98 backdrop-blur-md hidden opacity-0 transition-opacity duration-300 flex flex-col justify-start">
      <div class="flex justify-end p-lg">
        <button id="search-close-btn" class="p-md hover:text-[#d4af37] transition-colors">
          <span class="material-symbols-outlined text-[32px] align-middle">close</span>
        </button>
      </div>
      <div class="max-w-4xl mx-auto w-full px-lg mt-12 space-y-lg">
        <span class="text-[#d4af37] font-label-lg uppercase tracking-[0.3em] block text-center">Atelier Search</span>
        <div class="border-b-2 border-[#1a1a1a] flex items-center py-sm">
          <input id="search-input-field" class="flex-1 bg-transparent border-none text-2xl md:text-4xl text-[#1a1a1a] placeholder-on-surface-variant/40 font-headline-xl uppercase tracking-tighter focus:ring-0 w-full" placeholder="What are you weaving today?" type="text" />
          <span class="material-symbols-outlined text-[32px] text-[#1a1a1a]">search</span>
        </div>
        <div id="search-results-panel" class="pt-lg grid grid-cols-1 md:grid-cols-2 gap-lg overflow-y-auto max-h-[50vh] pr-2 custom-scrollbar">
          <div class="md:col-span-2 text-center text-on-surface-variant/60 font-body-lg italic py-8">
            Start typing to explore the Modern Heritage edit...
          </div>
        </div>
      </div>
    </div>
  `;

  const wrapper = document.createElement('div');
  wrapper.id = 'search-overlay-container';
  wrapper.innerHTML = searchHtml;
  document.body.appendChild(wrapper);

  const inputField = document.getElementById('search-input-field');
  document.getElementById('search-close-btn').addEventListener('click', () => toggleSearchOverlay(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      toggleSearchOverlay(false);
      toggleCartDrawer(false);
    }
  });

  let debounceTimer;
  inputField.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    const q = e.target.value.trim();
    debounceTimer = setTimeout(() => renderSearchResults(q), 200);
  });
}

function toggleSearchOverlay(open) {
  const overlay = document.getElementById('search-overlay');
  const inputField = document.getElementById('search-input-field');
  if (!overlay) return;

  if (open) {
    overlay.classList.remove('hidden');
    void overlay.offsetHeight;
    overlay.classList.add('opacity-100');
    inputField.focus();
  } else {
    overlay.classList.remove('opacity-100');
    setTimeout(() => {
      overlay.classList.add('hidden');
      inputField.value = '';
      document.getElementById('search-results-panel').innerHTML = `
        <div class="md:col-span-2 text-center text-on-surface-variant/60 font-body-lg italic py-8">
          Start typing to explore the Modern Heritage edit...
        </div>`;
    }, 300);
  }
}

async function renderSearchResults(query) {
  const resultsContainer = document.getElementById('search-results-panel');
  if (!resultsContainer) return;

  if (!query) {
    resultsContainer.innerHTML = `
      <div class="md:col-span-2 text-center text-on-surface-variant/60 font-body-lg italic py-8">
        Start typing to explore the Modern Heritage edit...
      </div>`;
    return;
  }

  try {
    const { products } = await HTApi.searchProducts(query);
    if (!products || products.length === 0) {
      resultsContainer.innerHTML = `
        <div class="md:col-span-2 text-center space-y-sm py-12">
          <span class="material-symbols-outlined text-[40px] text-[#d4af37]">sentiment_dissatisfied</span>
          <p class="font-headline-md italic">No threads found matching "${query}"</p>
          <p class="text-xs text-on-surface-variant font-label-sm uppercase tracking-widest">Try "Suit", "Tunic", "Belt", or "Blazer"</p>
        </div>`;
      return;
    }

    resultsContainer.innerHTML = products
      .map(
        (item) => `
        <a href="product.html?slug=${encodeURIComponent(item.slug)}" class="flex gap-md p-md bg-[#efeded] border border-outline/5 hover:border-[#d4af37] transition-all cursor-pointer items-center">
          <img src="${item.image || ''}" alt="${item.name}" class="w-16 h-20 object-cover border border-outline/5" />
          <div class="space-y-xs">
            <h4 class="font-headline-md text-sm font-bold uppercase leading-tight">${item.name}</h4>
            <p class="text-xs text-on-surface-variant line-clamp-1">${item.description || ''}</p>
            <p class="font-label-lg text-sm text-[#d4af37] font-bold">$${item.price.toLocaleString()}</p>
          </div>
        </a>`
      )
      .join('');
  } catch (err) {
    resultsContainer.innerHTML = `
      <div class="md:col-span-2 text-center text-red-600 py-8 font-body-md">${err.message}</div>`;
  }
}

// ---------- Parallax fallback ----------

function initParallaxFallback() {
  if (CSS.supports('(animation-timeline: view()) and (animation-range: entry)')) return;
  const containers = document.querySelectorAll('.scroll-parallax-container');
  if (containers.length === 0) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) window.addEventListener('scroll', onScrollParallax);
      else window.removeEventListener('scroll', onScrollParallax);
    });
  }, { threshold: 0 });

  containers.forEach((container) => observer.observe(container));

  function onScrollParallax() {
    const scrollY = window.scrollY;
    const wh = window.innerHeight;
    containers.forEach((container) => {
      const image = container.querySelector('.scroll-parallax-image');
      if (!image) return;
      const rect = container.getBoundingClientRect();
      const top = rect.top + scrollY;
      const h = rect.height;
      if (scrollY >= top - wh && scrollY <= top + h) {
        const pct = (scrollY - (top - wh)) / (h + wh);
        image.style.transform = `scale(${0.95 + pct * 0.1})`;
      }
    });
  }
  onScrollParallax();
}

// Globals for inline handlers in injected markup
window.updateCartItemQty = updateCartItemQty;
window.removeCartItem = removeCartItem;
window.toggleCartDrawer = toggleCartDrawer;
window.addToCart = addToCart;
