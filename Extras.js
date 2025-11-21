// Extras.js - Complete Backend-Integrated Restaurant Website

const API_BASE_URL = 'http://localhost:5000/api'; 
let currentUser = null;
let authToken = null;
let shoppingCart = JSON.parse(localStorage.getItem('shoppingCart')) || [];
let currentTestimonial = 0;

document.addEventListener('DOMContentLoaded', function() {
    initializeWebsite();
    checkAuthentication();
    loadMenuItems();
});

// ==================== INITIALIZATION ====================
function initializeWebsite() {
    setupSmoothScrolling();
    setupMenuAnimations();
    setupReservationForm();
    setupContactForm();
    setupTestimonialSlider();
    setupMobileNavigation();
    startPromoCountdown();
    setupGalleryInteractions();
    setupSearchFunctionality();
    setupAuthenticationForms();
    updateCartDisplay();
    
    console.log('Sorrentino\'s website initialized with backend integration!');
}

function checkAuthentication() {
    const token = localStorage.getItem('authToken');
    const user = localStorage.getItem('currentUser');
    
    if (token && user) {
        authToken = token;
        currentUser = JSON.parse(user);
        updateUIForAuthenticatedUser();
    }
}

function updateUIForAuthenticatedUser() {
    const authButton = document.getElementById('auth-button');
    const userNavItem = document.getElementById('user-nav-item');
    
    if (authButton && currentUser) {
        authButton.textContent = `Welcome, ${currentUser.username}`;
        authButton.onclick = showUserDashboard;
    }
    
    if (userNavItem) {
        userNavItem.style.display = 'block';
    }
    
    // Show reservation history for logged-in users
    const reservationHistory = document.getElementById('reservation-history');
    if (reservationHistory) {
        reservationHistory.style.display = 'block';
        loadUserReservations();
    }
}

// ==================== AUTHENTICATION SYSTEM ====================
function setupAuthenticationForms() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
}

async function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const credentials = {
        email: formData.get('email'),
        password: formData.get('password')
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(credentials)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            authToken = data.session_token;
            currentUser = { id: data.user_id, username: data.username };
            
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            showNotification('Login successful!', 'success');
            updateUIForAuthenticatedUser();
            closeAuthModal();
            e.target.reset();
        } else {
            showNotification(data.error || 'Login failed', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showNotification('Network error. Please try again.', 'error');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const userData = {
        username: formData.get('username'),
        email: formData.get('email'),
        password: formData.get('password')
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(userData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Registration successful! Please login.', 'success');
            showLoginForm();
            e.target.reset();
        } else {
            showNotification(data.error || 'Registration failed', 'error');
        }
    } catch (error) {
        console.error('Registration error:', error);
        showNotification('Network error. Please try again.', 'error');
    }
}

function logoutUser() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    
    const authButton = document.getElementById('auth-button');
    const userNavItem = document.getElementById('user-nav-item');
    
    if (authButton) {
        authButton.textContent = 'Login';
        authButton.onclick = openAuthModal;
    }
    
    if (userNavItem) {
        userNavItem.style.display = 'none';
    }
    
    const reservationHistory = document.getElementById('reservation-history');
    if (reservationHistory) {
        reservationHistory.style.display = 'none';
    }
    
    showNotification('Logged out successfully', 'success');
    closeUserDashboard();
}

// ==================== MENU SYSTEM ====================
async function loadMenuItems() {
    try {
        const response = await fetch(`${API_BASE_URL}/menu`);
        
        if (response.ok) {
            const menuItems = await response.json();
            // Menu items are now loaded from backend
            console.log('Menu items loaded:', menuItems.length);
        } else {
            console.error('Failed to load menu items');
        }
    } catch (error) {
        console.error('Error loading menu:', error);
        // Fallback to static menu (already in HTML)
    }
}

async function searchMenu() {
    const searchInput = document.getElementById('search-input');
    const searchResults = document.getElementById('search-results');
    
    if (!searchInput || !searchResults) return;
    
    const query = searchInput.value.trim();
    
    if (!query) {
        searchResults.innerHTML = '';
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/menu/search?q=${encodeURIComponent(query)}`);
        
        if (response.ok) {
            const results = await response.json();
            displaySearchResults(results);
        } else {
            searchResults.innerHTML = '<p>Error searching menu. Please try again.</p>';
        }
    } catch (error) {
        console.error('Search error:', error);
        searchResults.innerHTML = '<p>Network error. Please try again.</p>';
    }
}

function displaySearchResults(results) {
    const searchResults = document.getElementById('search-results');
    if (!searchResults) return;
    
    if (results.length === 0) {
        searchResults.innerHTML = '<p>No items found matching your search.</p>';
        return;
    }
    
    const resultsHTML = results.map(item => `
        <div class="search-result-item">
            <h4>${item.name} - $${parseFloat(item.price).toFixed(2)}</h4>
            <p>${item.description || ''}</p>
            <span class="category">${item.category}</span>
            <button class="add-to-cart-btn" onclick="addToCart(${item.id})">Add to Cart</button>
        </div>
    `).join('');
    
    searchResults.innerHTML = resultsHTML;
}

// ==================== SHOPPING CART SYSTEM ====================
function addToCart(itemId) {
    // In a real implementation, you'd fetch item details from backend
    // For now, using static data based on itemId
    const itemPrices = {
        1: 9.99, 2: 11.99, 3: 19.99, 4: 14.99, 5: 19.99, 6: 14.99, 7: 11.99, 8: 4.25,
        9: 7.00, 10: 6.99, 11: 5.99, 12: 6.99, 13: 7.99, 14: 3.99, 15: 7.99, 16: 10.99,
        17: 8.99, 18: 9.99, 19: 14.50, 20: 13.50, 21: 13.50, 22: 12.99, 23: 13.99, 24: 10.99,
        25: 18.99, 26: 16.99, 27: 14.99, 28: 16.99, 29: 14.99, 30: 14.99, 31: 14.99, 32: 15.99,
        33: 16.99, 34: 17.99, 35: 12.99, 36: 13.99, 37: 15.99, 38: 14.99, 39: 12.99, 40: 15.99,
        41: 16.99, 42: 14.99, 43: 14.99, 44: 13.99, 45: 14.99, 46: 13.99, 47: 14.99, 48: 14.99,
        49: 14.99, 50: 14.99, 51: 12.99, 52: 15.99, 53: 15.99, 54: 29.24, 55: 29.24, 56: 26.24,
        57: 28.24, 58: 26.24, 59: 26.24, 60: 76.24, 61: 4.25, 62: 27.99, 63: 27.99, 64: 24.99,
        65: 27.99, 66: 29.24, 67: 27.99, 68: 28.99, 69: 29.24, 70: 4.25, 71: 6.00, 72: 4.25,
        73: 29.99, 74: 31.99, 75: 33.99, 76: 35.99, 77: 4.25, 78: 39.99, 79: 39.99, 80: 39.99,
        81: 39.99, 82: 39.99, 83: 39.99, 84: 39.99, 85: 41.99, 86: 42.99, 87: 42.99, 88: 42.99,
        89: 42.99, 90: 44.99, 91: 12.99, 92: 16.99, 93: 16.99, 94: 4.00, 95: 8.31, 96: 8.99,
        97: 5.19, 98: 6.23
    };
    
    const itemNames = {
        1: "Bambino Pizza", 2: "Baked Meatballs", 3: "Baked Vegan Meatballs", 4: "Boneless Wings (1lb)",
        5: "Traditional Wings (12pc)", 6: "Loaded Potato Wedges", 7: "Potato Wedges (1lb)", 8: "Side Sausage or Meatball",
        9: "Mozzarella Sticks (6pc)", 10: "Breadsticks", 11: "Garlic Bread (Full)", 12: "Garlic Cheese Bread (Full)",
        13: "Cashew Garlic Cheese Bread (Full)", 14: "Italian Bread (Full)", 15: "Pizza Bread", 16: "Stuffed Bell Pepper",
        17: "Pretzel", 18: "House Salad (Large)", 19: "Pietro's Antipasto (Large)", 20: "Antipasto Salad (Large)",
        21: "Vegetable Dish (Large)", 22: "Chef Salad", 23: "Chicken Salad", 24: "Caesar Salad (Large)",
        25: "Tortellini Alfredo (Dinner)", 26: "Tortellini Marinara (Dinner)", 27: "Pesto Pasta (Dinner)",
        28: "Chicken Parmigiana (Dinner)", 29: "Fettuccine Alfredo (Dinner)", 30: "Spaghetti Marinara (Dinner)",
        31: "Cheese Lasagna (Dinner)", 32: "Eggplant Parmigiana (Dinner)", 33: "Baked Manicotti (Dinner)",
        34: "Baked Cannelloni (Dinner)", 35: "Oil & Garlic (Dinner)", 36: "Ravioli's (Dinner)", 37: "Baked Ravioli (Dinner)",
        38: "Half & Half (Dinner)", 39: "Baked Mostaccioli (Dinner)", 40: "Spaghetti Ricotta (Dinner)", 41: "Creamy Pesto (Dinner)",
        42: "Buffalo Chicken Sub (Large)", 43: "Italian Beef Dip (Large)", 44: "Turkey Sub (Large)", 45: "Sorrentino Sub (Large)",
        46: "Ham Sub (Large)", 47: "Hot Pastrami (Large)", 48: "Meatball & Cheese Sub (Large)", 49: "Eggplant Sandwich (Large)",
        50: "Sausage & Cheese Sub (Large)", 51: "Vegetarian Sub (Large)", 52: "Philly Cheesesteak", 53: "Chicken Parmigiana Sub (Large)",
        54: "Pastrami Pizza (Giant)", 55: "Philly Pizza (Giant)", 56: "Isabella's Lemon Chicken Pizza (Giant)",
        57: "Pesto Sauce Pizza (Giant)", 58: "Vegetable Lovers Pizza (Giant)", 59: "White Sauce #2 Pizza (Giant)",
        60: "Taco Pizza (Giant)", 61: "Extra Cheese (Giant)", 62: "Vegetarian Calzone (Giant)", 63: "Three Meat Calzone (Giant)",
        64: "Two Topping Calzone (Giant)", 65: "Deluxe Calzone (Giant)", 66: "Pastrami Calzone (Giant)", 67: "BBQ Chicken Calzone (Giant)",
        68: "Chicken Calzone (Giant)", 69: "White Sauce #2 Calzone (Giant)", 70: "Extra Cheese", 71: "Vegan Cheese",
        72: "Extra Cheese BOGO", 73: "Cheese BOGO Only", 74: "BOGO 1 Topping", 75: "BOGO 2 Topping", 76: "BOGO 3 Topping",
        77: "Extra Cheese Specialty", 78: "Buffalo Pizza BOGO", 79: "Special Cheese BOGO", 80: "White Sauce #1 BOGO",
        81: "Margherita BOGO", 82: "BBQ Chicken Pizza BOGO", 83: "Diablo Pizza BOGO", 84: "Chorizo Pizza BOGO",
        85: "Healthy Choice BOGO", 86: "Sweet & Hot BOGO", 87: "Meat Lovers BOGO", 88: "Deluxe BOGO", 89: "Vegetarian BOGO",
        90: "Special Vegetarian BOGO", 91: "Gluten Free Pizza", 92: "Gluten Free Vegetarian", 93: "Gluten Free Deluxe",
        94: "Vegan Cheese", 95: "Tiramisu", 96: "Pizza Cookie", 97: "Strawberry Cheesecake", 98: "Cinnamon Rolls"
    };
    
    const item = {
        id: itemId,
        name: itemNames[itemId] || `Menu Item ${itemId}`,
        price: itemPrices[itemId] || 15.99,
        quantity: 1
    };
    
    const existingItem = shoppingCart.find(cartItem => cartItem.id === itemId);
    
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        shoppingCart.push(item);
    }
    
    localStorage.setItem('shoppingCart', JSON.stringify(shoppingCart));
    updateCartDisplay();
    showNotification(`${item.name} added to cart!`, 'success');
}

function updateCartDisplay() {
    const cartCount = document.getElementById('cart-count');
    const cartTotal = document.getElementById('cart-total');
    const cartItems = document.getElementById('cart-items');
    
    if (cartCount) {
        const totalItems = shoppingCart.reduce((sum, item) => sum + item.quantity, 0);
        cartCount.textContent = totalItems;
    }
    
    if (cartTotal) {
        const totalPrice = shoppingCart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        cartTotal.textContent = `$${totalPrice.toFixed(2)}`;
    }
    
    if (cartItems) {
        if (shoppingCart.length === 0) {
            cartItems.innerHTML = '<p>Your cart is empty</p>';
            return;
        }
        
        const cartHTML = shoppingCart.map(item => `
            <div class="cart-item">
                <div class="cart-item-info">
                    <div class="cart-item-name">${item.name}</div>
                    <div class="cart-item-price">$${item.price.toFixed(2)} each</div>
                </div>
                <div class="cart-item-quantity">
                    <button class="quantity-btn" onclick="updateCartItemQuantity(${item.id}, ${item.quantity - 1})">-</button>
                    <span>${item.quantity}</span>
                    <button class="quantity-btn" onclick="updateCartItemQuantity(${item.id}, ${item.quantity + 1})">+</button>
                </div>
            </div>
        `).join('');
        
        cartItems.innerHTML = cartHTML;
    }
}

function updateCartItemQuantity(itemId, newQuantity) {
    if (newQuantity <= 0) {
        shoppingCart = shoppingCart.filter(item => item.id !== itemId);
    } else {
        const item = shoppingCart.find(item => item.id === itemId);
        if (item) {
            item.quantity = newQuantity;
        }
    }
    
    localStorage.setItem('shoppingCart', JSON.stringify(shoppingCart));
    updateCartDisplay();
}

function toggleCart() {
    const cart = document.getElementById('shopping-cart');
    if (cart) {
        cart.classList.toggle('active');
    }
}

function closeCart() {
    const cart = document.getElementById('shopping-cart');
    if (cart) {
        cart.classList.remove('active');
    }
}

function checkout() {
    if (shoppingCart.length === 0) {
        showNotification('Your cart is empty!', 'error');
        return;
    }
    
    if (!currentUser) {
        showNotification('Please login to checkout', 'error');
        openAuthModal();
        return;
    }
    
    const total = shoppingCart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    showNotification(`Order placed! Total: $${total.toFixed(2)}. This is a demo - no real order was placed.`, 'success');
    
    // Clear cart after "checkout"
    shoppingCart = [];
    localStorage.setItem('shoppingCart', JSON.stringify(shoppingCart));
    updateCartDisplay();
    closeCart();
}

// ==================== RESERVATION SYSTEM ====================
function setupReservationForm() {
    const reservationForm = document.getElementById('reservation-form');
    if (reservationForm) {
        reservationForm.addEventListener('submit', handleReservationSubmit);
        
        // Set minimum date to today
        const dateInput = document.getElementById('date');
        if (dateInput) {
            const today = new Date().toISOString().split('T')[0];
            dateInput.min = today;
        }
    }
}

async function handleReservationSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const reservationData = {
        name: formData.get('name'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        date: formData.get('date'),
        time: formData.get('time'),
        guests: formData.get('guests'),
        special_requests: formData.get('special-requests')
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}/reservations`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(reservationData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Reservation submitted successfully! We will confirm shortly.', 'success');
            e.target.reset();
            
            // Reload reservation history if user is logged in
            if (currentUser) {
                loadUserReservations();
            }
        } else {
            showNotification(data.error || 'Error submitting reservation', 'error');
        }
    } catch (error) {
        console.error('Reservation error:', error);
        showNotification('Network error. Please try again or call us directly.', 'error');
    }
}

async function loadUserReservations() {
    if (!currentUser) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/reservations`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (response.ok) {
            const reservations = await response.json();
            displayReservationHistory(reservations);
        }
    } catch (error) {
        console.error('Error loading reservations:', error);
    }
}

function displayReservationHistory(reservations) {
    const reservationList = document.getElementById('reservation-list');
    if (!reservationList) return;
    
    if (reservations.length === 0) {
        reservationList.innerHTML = '<p>No reservations found.</p>';
        return;
    }
    
    const historyHTML = reservations.map(reservation => `
        <div class="reservation-item">
            <h4>Reservation for ${reservation.date} at ${reservation.time}</h4>
            <p><strong>Guests:</strong> ${reservation.guests} | <strong>Status:</strong> ${reservation.status}</p>
            <p><strong>Special Requests:</strong> ${reservation.special_requests || 'None'}</p>
        </div>
    `).join('');
    
    reservationList.innerHTML = historyHTML;
}

// ==================== CONTACT FORM ====================
function setupContactForm() {
    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', handleContactSubmit);
    }
}

async function handleContactSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const contactData = {
        name: formData.get('name'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        subject: formData.get('subject'),
        message: formData.get('message')
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}/contact`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(contactData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Message sent successfully! We\'ll get back to you soon.', 'success');
            e.target.reset();
        } else {
            showNotification(data.error || 'Error sending message', 'error');
        }
    } catch (error) {
        console.error('Contact form error:', error);
        showNotification('Network error. Please try again.', 'error');
    }
}

// ==================== USER DASHBOARD ====================
function showUserDashboard() {
    const dashboardContent = `
        <div class="user-dashboard">
            <h2>Welcome, ${currentUser.username}!</h2>
            <div class="dashboard-sections">
                <div class="dashboard-section">
                    <h3>Your Reservations</h3>
                    <div id="dashboard-reservation-list">
                        <p>Loading reservations...</p>
                    </div>
                </div>
                <div class="dashboard-section">
                    <h3>Account Settings</h3>
                    <p>Email: ${currentUser.email || 'Not provided'}</p>
                    <p>User since: ${new Date().toLocaleDateString()}</p>
                    <button onclick="logoutUser()" class="cta-button">Logout</button>
                </div>
            </div>
        </div>
    `;
    
    const dashboard = document.getElementById('user-dashboard');
    const content = document.getElementById('dashboard-content');
    
    if (content) {
        content.innerHTML = dashboardContent;
    }
    
    if (dashboard) {
        dashboard.style.display = 'block';
        loadDashboardReservations();
    }
}

async function loadDashboardReservations() {
    if (!currentUser) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/reservations`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (response.ok) {
            const reservations = await response.json();
            const reservationList = document.getElementById('dashboard-reservation-list');
            
            if (reservations.length === 0) {
                reservationList.innerHTML = '<p>No reservations found.</p>';
                return;
            }
            
            const historyHTML = reservations.map(reservation => `
                <div class="reservation-item">
                    <h4>${reservation.date} at ${reservation.time}</h4>
                    <p><strong>Guests:</strong> ${reservation.guests} | <strong>Status:</strong> ${reservation.status}</p>
                    ${reservation.special_requests ? `<p><strong>Requests:</strong> ${reservation.special_requests}</p>` : ''}
                </div>
            `).join('');
            
            reservationList.innerHTML = historyHTML;
        }
    } catch (error) {
        console.error('Error loading dashboard reservations:', error);
        const reservationList = document.getElementById('dashboard-reservation-list');
        if (reservationList) {
            reservationList.innerHTML = '<p>Error loading reservations.</p>';
        }
    }
}

function closeUserDashboard() {
    const dashboard = document.getElementById('user-dashboard');
    if (dashboard) {
        dashboard.style.display = 'none';
    }
}

// ==================== MODAL MANAGEMENT ====================
function openAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) {
        modal.style.display = 'block';
        showLoginForm();
    }
}

function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function showLoginForm() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    if (loginForm) loginForm.classList.add('active');
    if (registerForm) registerForm.classList.remove('active');
}

function showRegisterForm() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    if (loginForm) loginForm.classList.remove('active');
    if (registerForm) registerForm.classList.add('active');
}

// ==================== EXISTING FUNCTIONALITY ====================
function setupSmoothScrolling() {
    document.querySelectorAll('nav a, .cta-button, .header-buttons a').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            if (this.getAttribute('href') && this.getAttribute('href').startsWith('#')) {
                e.preventDefault();
                const targetId = this.getAttribute('href');
                scrollToSection(targetId);
            }
        });
    });
}

function scrollToSection(sectionId) {
    const targetElement = document.querySelector(sectionId);
    if (targetElement) {
        const headerHeight = document.querySelector('nav').offsetHeight;
        const targetPosition = targetElement.offsetTop - headerHeight - 20;
        
        window.scrollTo({
            top: targetPosition,
            behavior: 'smooth'
        });
    }
}

function setupMenuAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    document.querySelectorAll('.menu-item').forEach(item => {
        item.style.opacity = '0';
        item.style.transform = 'translateY(20px)';
        item.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(item);
    });
}

function setupTestimonialSlider() {
    const testimonials = document.querySelectorAll('.testimonial');
    if (testimonials.length > 0) {
        testimonials[0].classList.add('active');
        
        setInterval(() => {
            nextTestimonial();
        }, 5000);
    }
}

function nextTestimonial() {
    const testimonials = document.querySelectorAll('.testimonial');
    testimonials[currentTestimonial].classList.remove('active');
    
    currentTestimonial = (currentTestimonial + 1) % testimonials.length;
    testimonials[currentTestimonial].classList.add('active');
}

function prevTestimonial() {
    const testimonials = document.querySelectorAll('.testimonial');
    testimonials[currentTestimonial].classList.remove('active');
    
    currentTestimonial = (currentTestimonial - 1 + testimonials.length) % testimonials.length;
    testimonials[currentTestimonial].classList.add('active');
}

function setupMobileNavigation() {
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');
    
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', function() {
            navMenu.classList.toggle('active');
            navToggle.classList.toggle('active');
        });
        
        document.querySelectorAll('#navMenu a').forEach(link => {
            link.addEventListener('click', () => {
                navMenu.classList.remove('active');
                navToggle.classList.remove('active');
            });
        });
    }
}

function startPromoCountdown() {
    const countdownElement = document.getElementById('countdown');
    if (countdownElement) {
        const endTime = new Date();
        endTime.setHours(endTime.getHours() + 2);
        
        function updateCountdown() {
            const now = new Date();
            const timeLeft = endTime - now;
            
            if (timeLeft <= 0) {
                countdownElement.textContent = 'Offer expired!';
                return;
            }
            
            const hours = Math.floor(timeLeft / (1000 * 60 * 60));
            const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
            
            countdownElement.textContent = `Offer ends in: ${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
        
        updateCountdown();
        setInterval(updateCountdown, 1000);
    }
}

function setupGalleryInteractions() {
    const lazyImages = document.querySelectorAll('.gallery-item img');
    
    const imageObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const img = entry.target;
                img.src = img.dataset.src || img.src;
                img.classList.remove('lazy');
                imageObserver.unobserve(img);
            }
        });
    });
    
    lazyImages.forEach(img => imageObserver.observe(img));
}

function setupSearchFunctionality() {
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', function() {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchMenu();
            }, 300);
        });
    }
}

function openLightbox(imageSrc) {
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    
    if (lightbox && lightboxImg) {
        lightboxImg.src = imageSrc;
        lightbox.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }
}

function closeLightbox() {
    const lightbox = document.getElementById('lightbox');
    if (lightbox) {
        lightbox.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
}

function downloadMenu() {
    showNotification('Preparing your menu download...', 'info');
    
    setTimeout(() => {
        showNotification('Menu downloaded successfully!', 'success');
    }, 1500);
}

// ==================== NOTIFICATION SYSTEM ====================
function showNotification(message, type = 'info') {
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <span class="notification-message">${message}</span>
        <button class="notification-close" onclick="this.parentElement.remove()">&times;</button>
    `;
    
    if (!document.querySelector('#notification-styles')) {
        const styles = document.createElement('style');
        styles.id = 'notification-styles';
        styles.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 15px 20px;
                border-radius: 5px;
                color: white;
                z-index: 1000;
                max-width: 300px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                display: flex;
                align-items: center;
                justify-content: space-between;
                animation: slideIn 0.3s ease;
            }
            .notification-success { background: #2ecc71; }
            .notification-error { background: #e74c3c; }
            .notification-info { background: #3498db; }
            .notification-warning { background: #f39c12; }
            .notification-close {
                background: none;
                border: none;
                color: white;
                font-size: 18px;
                cursor: pointer;
                margin-left: 10px;
            }
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(styles);
    }
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// ==================== UTILITY FUNCTIONS ====================
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function formatPhoneNumber(phone) {
    return phone.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3');
}

// ==================== WINDOW EXPORTS ====================
window.scrollToSection = scrollToSection;
window.nextTestimonial = nextTestimonial;
window.prevTestimonial = prevTestimonial;
window.openLightbox = openLightbox;
window.closeLightbox = closeLightbox;
window.downloadMenu = downloadMenu;
window.addToCart = addToCart;
window.toggleCart = toggleCart;
window.closeCart = closeCart;
window.checkout = checkout;
window.updateCartItemQuantity = updateCartItemQuantity;
window.openAuthModal = openAuthModal;
window.closeAuthModal = closeAuthModal;
window.showLoginForm = showLoginForm;
window.showRegisterForm = showRegisterForm;
window.showUserDashboard = showUserDashboard;
window.closeUserDashboard = closeUserDashboard;
window.logoutUser = logoutUser;
window.searchMenu = searchMenu;

// Close modals when clicking outside
document.addEventListener('click', function(e) {
    const authModal = document.getElementById('auth-modal');
    const userDashboard = document.getElementById('user-dashboard');
    const lightbox = document.getElementById('lightbox');
    
    if (authModal && e.target === authModal) {
        closeAuthModal();
    }
    
    if (userDashboard && e.target === userDashboard) {
        closeUserDashboard();
    }
    
    if (lightbox && e.target === lightbox) {
        closeLightbox();
    }
});

// Close modals with Escape key
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        closeAuthModal();
        closeUserDashboard();
        closeLightbox();
        closeCart();
    }
});

// Current year for copyright
const currentYear = new Date().getFullYear();
const copyrightElement = document.querySelector('.copyright');
if (copyrightElement) {
    copyrightElement.textContent = copyrightElement.textContent.replace('2024', currentYear);
} 

// ==================== ENHANCED AUTHENTICATION ====================
async function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const credentials = {
        email: formData.get('email'),
        password: formData.get('password'),
        remember_me: document.getElementById('remember-me')?.checked || false
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(credentials)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            authToken = data.token;
            currentUser = data.user;
            
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            if (data.session_token) {
                localStorage.setItem('rememberToken', data.session_token);
            }
            
            showNotification('Login successful!', 'success');
            updateUIForAuthenticatedUser();
            closeAuthModal();
            e.target.reset();
            
            // Load user-specific data
            loadUserReservations();
            loadUserOrders();
        } else {
            showNotification(data.error || 'Login failed', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showNotification('Network error. Please try again.', 'error');
    }
}

// ==================== ENHANCED ORDER SYSTEM ====================
async function createOrder(orderData) {
    if (!authToken) {
        showNotification('Please login to place an order', 'error');
        openAuthModal();
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(orderData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification(`Order #${data.order_number} placed successfully!`, 'success');
            shoppingCart = [];
            localStorage.setItem('shoppingCart', JSON.stringify(shoppingCart));
            updateCartDisplay();
            return data;
        } else {
            showNotification(data.error || 'Order failed', 'error');
        }
    } catch (error) {
        console.error('Order error:', error);
        showNotification('Network error. Please try again.', 'error');
    }
}

async function loadUserOrders() {
    if (!currentUser) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/orders`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (response.ok) {
            const orders = await response.json();
            displayOrderHistory(orders);
        }
    } catch (error) {
        console.error('Error loading orders:', error);
    }
}

function displayOrderHistory(orders) {
    const orderHistoryElement = document.getElementById('order-history');
    if (!orderHistoryElement || !orders.length) return;
    
    const ordersHTML = orders.map(order => `
        <div class="order-item">
            <h4>Order #${order.order_number}</h4>
            <p><strong>Status:</strong> ${order.status} | <strong>Total:</strong> $${order.total_amount}</p>
            <p><strong>Date:</strong> ${new Date(order.created_at).toLocaleDateString()}</p>
            <button onclick="viewOrderDetails(${order.id})" class="cta-button">View Details</button>
        </div>
    `).join('');
    
    orderHistoryElement.innerHTML = ordersHTML;
}

// ==================== REVIEW SYSTEM ====================
async function submitReview(menuItemId, rating, comment) {
    if (!authToken) {
        showNotification('Please login to submit a review', 'error');
        openAuthModal();
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/reviews`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({
                menu_item_id: menuItemId,
                rating: rating,
                comment: comment
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Review submitted successfully!', 'success');
            return data;
        } else {
            showNotification(data.error || 'Review submission failed', 'error');
        }
    } catch (error) {
        console.error('Review error:', error);
        showNotification('Network error. Please try again.', 'error');
    }
}

// ==================== ENHANCED CHECKOUT ====================
async function checkout() {
    if (shoppingCart.length === 0) {
        showNotification('Your cart is empty!', 'error');
        return;
    }
    
    if (!currentUser) {
        showNotification('Please login to checkout', 'error');
        openAuthModal();
        return;
    }
    
    const total = shoppingCart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const orderData = {
        items: shoppingCart,
        total_amount: total,
        customer_name: currentUser.username,
        customer_email: currentUser.email,
        special_instructions: document.getElementById('special-instructions')?.value || ''
    };
    
    const result = await createOrder(orderData);
    if (result) {
        closeCart();
    }
}

// ==================== ENHANCED USER DASHBOARD ====================
function showUserDashboard() {
    const dashboardContent = `
        <div class="user-dashboard">
            <h2>Welcome, ${currentUser.username}!</h2>
            <div class="dashboard-sections">
                <div class="dashboard-section">
                    <h3>Your Reservations</h3>
                    <div id="dashboard-reservation-list">
                        <p>Loading reservations...</p>
                    </div>
                </div>
                <div class="dashboard-section">
                    <h3>Your Orders</h3>
                    <div id="order-history">
                        <p>Loading order history...</p>
                    </div>
                </div>
                <div class="dashboard-section">
                    <h3>Account Settings</h3>
                    <p><strong>Email:</strong> ${currentUser.email}</p>
                    <p><strong>Member since:</strong> ${new Date().toLocaleDateString()}</p>
                    <div class="dashboard-actions">
                        <button onclick="showEditProfile()" class="cta-button">Edit Profile</button>
                        <button onclick="logoutUser()" class="cta-button secondary">Logout</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    const dashboard = document.getElementById('user-dashboard');
    const content = document.getElementById('dashboard-content');
    
    if (content) {
        content.innerHTML = dashboardContent;
    }
    
    if (dashboard) {
        dashboard.style.display = 'block';
        loadDashboardReservations();
        loadUserOrders();
    }
}

// ==================== ADMIN FEATURES ====================
async function loadAdminDashboard() {
    if (!currentUser || currentUser.role !== 'admin') return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/admin/dashboard`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (response.ok) {
            const dashboardData = await response.json();
            displayAdminDashboard(dashboardData);
        }
    } catch (error) {
        console.error('Admin dashboard error:', error);
    }
}

function displayAdminDashboard(data) {
    // Implementation for admin dashboard display
    console.log('Admin data:', data);
}

// ==================== ENHANCED SEARCH ====================
function setupAdvancedSearch() {
    const searchInput = document.getElementById('search-input');
    const categoryFilter = document.getElementById('category-filter');
    
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', function() {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                const category = categoryFilter ? categoryFilter.value : '';
                searchMenu(this.value, category);
            }, 300);
        });
    }
    
    if (categoryFilter) {
        categoryFilter.addEventListener('change', function() {
            const searchTerm = searchInput ? searchInput.value : '';
            searchMenu(searchTerm, this.value);
        });
    }
}

async function searchMenu(query, category = '') {
    const searchResults = document.getElementById('search-results');
    
    if (!searchResults) return;
    
    if (!query.trim()) {
        searchResults.innerHTML = '';
        return;
    }
    
    try {
        let url = `${API_BASE_URL}/menu/search?q=${encodeURIComponent(query)}`;
        if (category) {
            url += `&category=${encodeURIComponent(category)}`;
        }
        
        const response = await fetch(url);
        
        if (response.ok) {
            const results = await response.json();
            displaySearchResults(results);
        } else {
            searchResults.innerHTML = '<p>Error searching menu. Please try again.</p>';
        }
    } catch (error) {
        console.error('Search error:', error);
        searchResults.innerHTML = '<p>Network error. Please try again.</p>';
    }
}

// Update the existing displaySearchResults function to include reviews
function displaySearchResults(results) {
    const searchResults = document.getElementById('search-results');
    if (!searchResults) return;
    
    if (results.length === 0) {
        searchResults.innerHTML = '<p>No items found matching your search.</p>';
        return;
    }
    
    const resultsHTML = results.map(item => `
        <div class="search-result-item">
            <h4>${item.name} - $${parseFloat(item.price).toFixed(2)}</h4>
            <p>${item.description || ''}</p>
            <div class="item-meta">
                <span class="category">${item.category}</span>
                ${item.preparation_time ? `<span class="prep-time">⏱ ${item.preparation_time}min</span>` : ''}
            </div>
            <div class="item-actions">
                <button class="add-to-cart-btn" onclick="addToCart(${item.id})">Add to Cart</button>
                <button class="view-details-btn" onclick="viewItemDetails(${item.id})">View Details</button>
            </div>
        </div>
    `).join('');
    
    searchResults.innerHTML = resultsHTML;
}

// ==================== REAL-TIME UPDATES ====================
function setupRealTimeUpdates() {
    // Simulate real-time updates for demo purposes
    setInterval(() => {
        if (currentUser) {
            loadUserReservations();
            loadUserOrders();
        }
    }, 30000); // Update every 30 seconds
}

// ==================== ENHANCED NOTIFICATION SYSTEM ====================
function showEnhancedNotification(message, type = 'info', duration = 5000) {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-icon">${getNotificationIcon(type)}</span>
            <span class="notification-message">${message}</span>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">&times;</button>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, duration);
}

function getNotificationIcon(type) {
    const icons = {
        success: '✓',
        error: '✗',
        warning: '⚠',
        info: 'ℹ'
    };
    return icons[type] || 'ℹ';
}

// Replace the existing showNotification function
window.showNotification = showEnhancedNotification;

// ==================== INITIALIZATION ENHANCEMENTS ====================
document.addEventListener('DOMContentLoaded', function() {
    initializeWebsite();
    checkAuthentication();
    loadMenuItems();
    setupAdvancedSearch();
    setupRealTimeUpdates();
    
    // Add admin features if user is admin
    if (currentUser && currentUser.role === 'admin') {
        setupAdminFeatures();
    }
});

function setupAdminFeatures() {
    // Add admin menu item
    const navMenu = document.getElementById('navMenu');
    if (navMenu) {
        const adminItem = document.createElement('li');
        adminItem.innerHTML = '<a href="#" onclick="showAdminDashboard()">Admin</a>';
        navMenu.appendChild(adminItem);
    }
}

// Export functions to window
window.createOrder = createOrder;
window.submitReview = submitReview;
window.loadAdminDashboard = loadAdminDashboard;
window.showAdminDashboard = showAdminDashboard;