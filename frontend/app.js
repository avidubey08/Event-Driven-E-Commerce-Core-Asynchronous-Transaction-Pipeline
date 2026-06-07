// Global State
const state = {
    token: localStorage.getItem('token') || null,
    user: JSON.parse(localStorage.getItem('user')) || null,
    products: [],
    cart: { items: [], total: 0 },
    orders: [],
    searchQuery: '',
    sortOrder: '-created_at',
    activeView: 'catalog-view'
};

// API Endpoints
const API_BASE = '/api';

// --- AUTH & STATE HELPERS ---
function saveAuth(token, user) {
    state.token = token;
    state.user = user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    updateAuthUI();
}

function clearAuth() {
    state.token = null;
    state.user = null;
    state.cart = { items: [], total: 0 };
    state.orders = [];
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    updateAuthUI();
    switchView('catalog-view');
    renderCart();
}

async function fetchWithAuth(url, options = {}) {
    options.headers = options.headers || {};
    if (state.token) {
        options.headers['Authorization'] = `Bearer ${state.token}`;
    }
    if (!(options.body instanceof FormData) && typeof options.body === 'object') {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(options.body);
    }
    
    try {
        const response = await fetch(url, options);
        if (response.status === 401) {
            // Token expired or invalid
            clearAuth();
            throw new Error('Authentication expired. Please sign in again.');
        }
        return response;
    } catch (err) {
        console.error('API Fetch Error:', err);
        throw err;
    }
}

// --- DOM NAVIGATION ---
function switchView(viewId) {
    state.activeView = viewId;
    document.querySelectorAll('.view-pane').forEach(pane => {
        pane.classList.remove('active');
    });
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    const targetPane = document.getElementById(viewId);
    if (targetPane) targetPane.classList.add('active');

    const activeBtn = document.querySelector(`.nav-btn[data-target="${viewId}"]`);
    if (activeBtn) activeBtn.classList.add('active');

    // Load dynamic data on view entry
    if (viewId === 'catalog-view') {
        loadProducts();
    } else if (viewId === 'cart-view') {
        loadCart();
    } else if (viewId === 'orders-view') {
        loadOrders();
    }
}

// --- RENDERING MODULES ---
function updateAuthUI() {
    const sidebarAuth = document.getElementById('sidebar-auth');
    const userProfileWidget = document.getElementById('user-profile-widget');

    if (state.token && state.user) {
        // Logged In State
        sidebarAuth.innerHTML = `
            <button class="user-widget-btn" id="logout-btn">
                <i class="fa-solid fa-right-from-bracket"></i>
                <span>Sign Out</span>
            </button>
        `;
        
        userProfileWidget.innerHTML = `
            <div class="user-avatar-badge">
                <i class="fa-solid fa-user-astronaut"></i>
                <span>${state.user.username}</span>
                <span class="user-role-lbl">${state.user.role}</span>
            </div>
        `;
        
        document.getElementById('logout-btn').addEventListener('click', clearAuth);
    } else {
        // Logged Out State
        sidebarAuth.innerHTML = `
            <button class="user-widget-btn" id="open-login-btn">
                <i class="fa-solid fa-right-to-bracket"></i>
                <span>Sign In / Register</span>
            </button>
        `;
        
        userProfileWidget.innerHTML = `
            <div class="user-avatar-badge anonymous">
                <i class="fa-solid fa-circle-user"></i>
                <span>Guest</span>
            </div>
        `;
        
        document.getElementById('open-login-btn').addEventListener('click', () => {
            document.getElementById('auth-modal').classList.add('active');
        });
    }
}

// --- PRODUCTS API CALLS & DOM ---
async function loadProducts() {
    const grid = document.getElementById('catalog-grid');
    grid.innerHTML = '<div class="loading-spinner"><i class="fa-solid fa-spinner fa-spin"></i> Fetching market catalog...</div>';

    try {
        let url = `${API_BASE}/products/?search=${state.searchQuery}&ordering=${state.sortOrder}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Failed to load products');
        const data = await res.json();
        
        // DRF Pagination returns {results: [...]}
        state.products = data.results || data;
        renderProducts();
    } catch (err) {
        grid.innerHTML = `<div class="empty-view-box"><i class="fa-solid fa-triangle-exclamation"></i><p>${err.message}</p></div>`;
    }
}

function renderProducts() {
    const grid = document.getElementById('catalog-grid');
    if (state.products.length === 0) {
        grid.innerHTML = `
            <div class="empty-view-box" style="grid-column: 1 / -1;">
                <i class="fa-solid fa-face-frown"></i>
                <p>No products match your filters.</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = state.products.map(prod => `
        <div class="product-card">
            <div class="product-img-wrapper">
                ${prod.image ? `<img src="${prod.image}" alt="${prod.name}">` : '<i class="fa-solid fa-box-open placeholder-img"></i>'}
            </div>
            <div class="product-details">
                <div class="product-category">${prod.category ? prod.category.name : 'General'}</div>
                <h3 title="${prod.name}">${prod.name}</h3>
                <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 1rem;">SKU: ${prod.sku}</p>
                <div class="product-footer">
                    <span class="price-tag">₹${parseFloat(prod.price).toFixed(2)}</span>
                    ${prod.inventory > 0 
                        ? `<button class="add-to-cart-btn" onclick="addToCart(${prod.id})" title="Add to cart"><i class="fa-solid fa-plus"></i></button>`
                        : '<span class="out-of-stock-label">Out of Stock</span>'
                    }
                </div>
            </div>
        </div>
    `).join('');
}

// --- CART API CALLS & DOM ---
async function loadCart() {
    if (!state.token) {
        renderCart();
        return;
    }

    try {
        const res = await fetchWithAuth(`${API_BASE}/orders/cart/`);
        if (!res.ok) throw new Error('Failed to load cart');
        const data = await res.json();
        state.cart = data;
        renderCart();
    } catch (err) {
        console.error(err);
    }
}

function renderCart() {
    const cartCount = document.getElementById('cart-count');
    const itemsList = document.getElementById('cart-items-list');
    const subtotalText = document.getElementById('cart-summary-subtotal');
    const totalText = document.getElementById('cart-summary-total');

    // Update nav count badge
    const count = state.cart.items.reduce((sum, item) => sum + item.quantity, 0);
    cartCount.innerText = count;

    if (!state.token) {
        itemsList.innerHTML = `
            <div class="empty-view-box">
                <i class="fa-solid fa-lock"></i>
                <p>Please login to manage your shopping cart.</p>
                <button class="empty-box-btn" onclick="document.getElementById('auth-modal').classList.add('active')">Sign In Now</button>
            </div>
        `;
        subtotalText.innerText = '₹0.00';
        totalText.innerText = '₹0.00';
        return;
    }

    if (state.cart.items.length === 0) {
        itemsList.innerHTML = `
            <div class="empty-view-box">
                <i class="fa-solid fa-basket-shopping"></i>
                <p>Your shopping cart is empty.</p>
                <button class="empty-box-btn" onclick="switchView('catalog-view')">Shop Catalog</button>
            </div>
        `;
        subtotalText.innerText = '₹0.00';
        totalText.innerText = '₹0.00';
        return;
    }

    itemsList.innerHTML = state.cart.items.map(item => `
        <div class="cart-item-row">
            <div class="cart-item-info">
                <div class="cart-item-title">
                    <h4>${item.product.name}</h4>
                    <p>SKU: ${item.product.sku}</p>
                </div>
            </div>
            <div class="qty-counter">
                <button class="qty-btn" onclick="updateQty(${item.product.id}, -1)"><i class="fa-solid fa-minus"></i></button>
                <div class="qty-val">${item.quantity}</div>
                <button class="qty-btn" onclick="updateQty(${item.product.id}, 1)"><i class="fa-solid fa-plus"></i></button>
            </div>
            <div class="cart-item-price">₹${parseFloat(item.subtotal).toFixed(2)}</div>
            <button class="remove-item-btn" onclick="removeCartItem(${item.product.id})"><i class="fa-solid fa-trash-can"></i></button>
        </div>
    `).join('');

    subtotalText.innerText = `₹${parseFloat(state.cart.total).toFixed(2)}`;
    totalText.innerText = `₹${parseFloat(state.cart.total).toFixed(2)}`;
}

async function addToCart(productId) {
    if (!state.token) {
        document.getElementById('auth-modal').classList.add('active');
        return;
    }

    try {
        const res = await fetchWithAuth(`${API_BASE}/orders/cart/add/`, {
            method: 'POST',
            body: { product_id: productId, quantity: 1 }
        });
        if (!res.ok) throw new Error('Out of stock or error');
        alert('Product added to cart!');
        loadCart();
    } catch (err) {
        alert(err.message);
    }
}

async function updateQty(productId, delta) {
    const item = state.cart.items.find(i => i.product.id === productId);
    if (!item) return;
    const newQty = item.quantity + delta;

    if (newQty <= 0) {
        removeCartItem(productId);
        return;
    }

    try {
        const res = await fetchWithAuth(`${API_BASE}/orders/cart/add/`, {
            method: 'POST',
            body: { product_id: productId, quantity: delta }
        });
        if (!res.ok) throw new Error('Out of stock or error');
        loadCart();
    } catch (err) {
        alert(err.message);
    }
}

async function removeCartItem(productId) {
    try {
        const res = await fetchWithAuth(`${API_BASE}/orders/cart/remove/${productId}/`, {
            method: 'DELETE'
        });
        if (!res.ok) throw new Error('Failed to remove item');
        loadCart();
    } catch (err) {
        alert(err.message);
    }
}

// --- ORDERS API CALLS & DOM ---
async function loadOrders() {
    if (!state.token) {
        document.getElementById('orders-list').innerHTML = `
            <div class="empty-view-box">
                <i class="fa-solid fa-lock"></i>
                <p>Please login to view your order history.</p>
            </div>
        `;
        return;
    }

    try {
        const res = await fetchWithAuth(`${API_BASE}/orders/orders/`);
        if (!res.ok) throw new Error('Failed to load orders');
        const data = await res.json();
        state.orders = data.results || data;
        renderOrders();
    } catch (err) {
        console.error(err);
    }
}

function renderOrders() {
    const list = document.getElementById('orders-list');
    if (state.orders.length === 0) {
        list.innerHTML = `
            <div class="empty-view-box">
                <i class="fa-solid fa-box-open"></i>
                <p>You haven't placed any orders yet.</p>
            </div>
        `;
        return;
    }

    list.innerHTML = state.orders.map(order => `
        <div class="order-card">
            <div class="order-card-header">
                <span class="order-id-label">Order #${order.id}</span>
                <span class="order-status-badge status-${order.status.toLowerCase()}">${order.status}</span>
            </div>
            <div class="order-meta-info">
                <span><i class="fa-regular fa-calendar"></i> ${new Date(order.created_at).toLocaleDateString()}</span>
                <span>Total Amount: <strong>₹${parseFloat(order.total_amount).toFixed(2)}</strong></span>
                ${order.courier ? `<span>Tracking: <strong>${order.courier} (${order.tracking_number})</strong></span>` : ''}
            </div>
            <div class="order-items-detail">
                ${order.items.map(item => `
                    <div class="order-item-summary">
                        • ${item.product} x ${item.quantity} @ ₹${parseFloat(item.price).toFixed(2)}
                    </div>
                `).join('')}
            </div>
            ${order.status.toLowerCase() === 'pending' ? `
                <button class="checkout-btn" style="margin-top: 1rem; width: auto; padding: 0.6rem 1.2rem;" onclick="initiateRazorpayPayment(${order.id})">
                    Pay Now <i class="fa-solid fa-wallet"></i>
                </button>
            ` : ''}
        </div>
    `).join('');
}

// --- PAYMENTS (RAZORPAY) ---
async function initiateRazorpayPayment(orderId) {
    try {
        const res = await fetchWithAuth(`${API_BASE}/payments/razorpay/create-order/`, {
            method: 'POST',
            body: { order_id: orderId }
        });
        if (!res.ok) throw new Error('Could not initiate payment order');
        const payConfig = await res.json();

        const options = {
            key: payConfig.key_id,
            amount: payConfig.amount,
            currency: payConfig.currency,
            name: 'HyperScale Store',
            description: `Payment for Order #${orderId}`,
            order_id: payConfig.order_id,
            handler: async function (response) {
                // Verify payment signature
                try {
                    const verifyRes = await fetchWithAuth(`${API_BASE}/payments/razorpay/verify/`, {
                        method: 'POST',
                        body: {
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                        }
                    });
                    if (verifyRes.ok) {
                        alert('Payment Verified Successfully! Your order will be shipped soon.');
                        switchView('orders-view');
                    } else {
                        alert('Payment Verification Failed!');
                    }
                } catch (err) {
                    alert('Signature Check Failed.');
                }
            },
            theme: {
                color: '#6366f1'
            }
        };

        const rzp = new Razorpay(options);
        rzp.open();
    } catch (err) {
        alert(err.message);
    }
}

async function triggerCheckout() {
    if (state.cart.items.length === 0) return;
    
    try {
        // 1. Create order
        const res = await fetchWithAuth(`${API_BASE}/orders/orders/`, {
            method: 'POST'
        });
        if (!res.ok) throw new Error('Checkout creation failed');
        const orderData = await res.json();
        
        // 2. Clear local cart details & switch views
        state.cart = { items: [], total: 0 };
        renderCart();
        
        // 3. Initiate payment
        initiateRazorpayPayment(orderData.id);
    } catch (err) {
        alert(err.message);
    }
}

// --- INITIALIZERS & EVENT LISTENERS ---
document.addEventListener('DOMContentLoaded', () => {
    // 1. Render starting state
    updateAuthUI();
    loadProducts();

    // 2. View switching hooks
    document.querySelectorAll('[data-target]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const target = e.currentTarget.getAttribute('data-target');
            switchView(target);
        });
    });

    // 3. Search catalog hook
    let searchTimeout;
    document.getElementById('search-input').addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        state.searchQuery = e.target.value;
        searchTimeout = setTimeout(() => {
            if (state.activeView === 'catalog-view') loadProducts();
        }, 400);
    });

    // 4. Sort selection hook
    document.getElementById('sort-select').addEventListener('change', (e) => {
        state.sortOrder = e.target.value;
        loadProducts();
    });

    // 5. Checkout button click
    document.getElementById('cart-checkout-btn').addEventListener('click', triggerCheckout);

    // 6. Modal triggers
    const authModal = document.getElementById('auth-modal');
    document.getElementById('close-auth-modal').addEventListener('click', () => {
        authModal.classList.remove('active');
    });

    // Tab buttons swapping
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    tabLogin.addEventListener('click', () => {
        tabLogin.classList.add('active');
        tabRegister.classList.remove('active');
        loginForm.classList.add('active');
        registerForm.classList.remove('active');
    });

    tabRegister.addEventListener('click', () => {
        tabRegister.classList.add('active');
        tabLogin.classList.remove('active');
        registerForm.classList.add('active');
        loginForm.classList.remove('active');
    });

    // 7. Login Submission
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;

        try {
            const res = await fetch(`${API_BASE}/users/login/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            if (!res.ok) throw new Error('Invalid credentials');
            const data = await res.json();
            
            // Decrypt dummy user role values from API
            const user = { username: username, role: username === 'admin' ? 'admin' : 'customer' };
            saveAuth(data.access, user);
            
            authModal.classList.remove('active');
            loginForm.reset();
            loadCart();
        } catch (err) {
            alert(err.message);
        }
    });

    // 8. Register Submission
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('reg-username').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        const role = document.getElementById('reg-role').value;

        try {
            const res = await fetch(`${API_BASE}/users/register/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password, role })
            });
            if (!res.ok) throw new Error('Registration failed. Username might exist.');
            alert('Account created! Please sign in.');
            tabLogin.click();
            registerForm.reset();
        } catch (err) {
            alert(err.message);
        }
    });
});
