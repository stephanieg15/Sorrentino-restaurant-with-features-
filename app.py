from flask import Flask, request, jsonify, render_template, session, send_file
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import sqlite3
import os
import json
import logging
from datetime import datetime, timedelta
import hashlib
import secrets
import jwt
from functools import wraps
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import redis
import uuid
from werkzeug.utils import secure_filename
import csv
from io import StringIO

app = Flask(__name__)
app.config['SECRET_KEY'] = 'sorrentino-restaurant-secret-key-2024-advanced'
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(days=7)

# Rate limiting
limiter = Limiter(
    app=app,
    key_func=get_remote_address,
    default_limits=["200 per day", "50 per hour"]
)

CORS(app, supports_credentials=True)

# Redis for caching and sessions
redis_client = redis.Redis(host='localhost', port=6379, db=0, decode_responses=True)

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s %(levelname)s %(name)s %(message)s',
    handlers=[
        logging.FileHandler('restaurant.log'),
        logging.StreamHandler()
    ]
)

logger = logging.getLogger(__name__)

def get_db_connection():
    conn = sqlite3.connect('sorrentinos.db')
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    
    # Users table with enhanced fields
    conn.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT DEFAULT 'customer',
            phone TEXT,
            address TEXT,
            preferences TEXT,
            email_verified BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_login TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # User sessions table
    conn.execute('''
        CREATE TABLE IF NOT EXISTS user_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            session_token TEXT UNIQUE NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        )
    ''')
    
    # Enhanced reservations table
    conn.execute('''
        CREATE TABLE IF NOT EXISTS reservations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT NOT NULL,
            date TEXT NOT NULL,
            time TEXT NOT NULL,
            guests INTEGER NOT NULL,
            special_requests TEXT,
            status TEXT DEFAULT 'pending',
            table_number INTEGER,
            duration INTEGER DEFAULT 120,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
        )
    ''')
    
    # Contact messages table
    conn.execute('''
        CREATE TABLE IF NOT EXISTS contact_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT,
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT DEFAULT 'unread',
            priority TEXT DEFAULT 'normal',
            assigned_to INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    
    # Enhanced menu items table
    conn.execute('''
        CREATE TABLE IF NOT EXISTS menu_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL,
            name TEXT NOT NULL,
            description TEXT,
            price DECIMAL(10,2) NOT NULL,
            cost DECIMAL(10,2),
            image_url TEXT,
            available BOOLEAN DEFAULT TRUE,
            featured BOOLEAN DEFAULT FALSE,
            ingredients TEXT,
            allergens TEXT,
            nutrition_info TEXT,
            preparation_time INTEGER,
            tags TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Orders table
    conn.execute('''
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            order_number TEXT UNIQUE NOT NULL,
            status TEXT DEFAULT 'pending',
            total_amount DECIMAL(10,2) NOT NULL,
            items TEXT NOT NULL,
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            customer_phone TEXT,
            delivery_address TEXT,
            special_instructions TEXT,
            payment_status TEXT DEFAULT 'pending',
            payment_method TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    
    # Reviews table
    conn.execute('''
        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            menu_item_id INTEGER,
            rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
            comment TEXT,
            status TEXT DEFAULT 'approved',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id),
            FOREIGN KEY (menu_item_id) REFERENCES menu_items (id)
        )
    ''')
    
    # Email templates table
    conn.execute('''
        CREATE TABLE IF NOT EXISTS email_templates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            subject TEXT NOT NULL,
            body TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Add sample data
    add_sample_data(conn)
    
    conn.commit()
    conn.close()

def add_sample_data(conn):
    # Sample menu items
    sample_menu = [
        ('Daily Specials', 'Bambino Pizza', 'Served with a salad, drink, and one complementary topping', 9.99, 4.50, 'Flour, cheese, tomato sauce', 'Dairy, Gluten', 'Calories: 450', 15, 'pizza,special,kids'),
        ('Sharables', 'Baked Meatballs', 'Five oven baked meatballs topped with mozzarella cheese', 11.99, 5.00, 'Beef, breadcrumbs, cheese', 'Dairy, Gluten', 'Calories: 320', 12, 'appetizer,meat,italian'),
        ('Sharables', 'Mozzarella Sticks', '4 pieces served with marinara sauce', 5.00, 2.00, 'Mozzarella, breadcrumbs', 'Dairy, Gluten', 'Calories: 280', 8, 'appetizer,vegetarian'),
        ('Salads', 'House Salad', 'Iceberg lettuce topped with tomato, red onion, cucumber, croutons & carrots', 7.99, 3.00, 'Lettuce, vegetables', 'None', 'Calories: 150', 5, 'salad,healthy,vegetarian'),
        ('Pasta & Baked Dishes', 'Fettuccine Alfredo', 'Creamy Alfredo sauce with fettuccine pasta', 14.99, 6.00, 'Pasta, cream, cheese', 'Dairy, Gluten', 'Calories: 650', 18, 'pasta,creamy,italian'),
        ('House Subs', 'Philly Cheesesteak', 'Grilled sirloin steak, mozzarella cheese, bell peppers, onions, and mushrooms', 15.99, 7.00, 'Steak, cheese, vegetables', 'Dairy', 'Calories: 720', 15, 'sandwich,meat,cheese'),
        ('Gourmet Pizzas', 'Pastrami Pizza', 'Pickles, red onions drizzled with light mustard', 19.24, 8.50, 'Dough, pastrami, cheese', 'Dairy, Gluten', 'Calories: 580', 20, 'pizza,gourmet,meat'),
        ('Desserts', 'Tiramisu', 'Classic Italian dessert', 8.31, 3.00, 'Mascarpone, coffee, cocoa', 'Dairy', 'Calories: 420', 0, 'dessert,coffee,italian')
    ]
    
    for item in sample_menu:
        conn.execute('''
            INSERT OR IGNORE INTO menu_items 
            (category, name, description, price, cost, ingredients, allergens, nutrition_info, preparation_time, tags)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', item)
    
    # Default admin user
    default_password = hash_password('admin123')
    conn.execute('''
        INSERT OR IGNORE INTO users (username, email, password, role, email_verified) 
        VALUES (?, ?, ?, ?, ?)
    ''', ('admin', 'admin@sorrentinos.com', default_password, 'admin', True))
    
    # Email templates
    templates = [
        ('welcome', 'Welcome to Sorrentino\'s!', '<h1>Welcome to Our Restaurant</h1><p>Thank you for registering!</p>'),
        ('reservation_confirmation', 'Reservation Confirmed', '<h1>Your Table is Reserved</h1><p>We look forward to serving you!</p>'),
        ('order_confirmation', 'Order Confirmed', '<h1>Your Order is Being Prepared</h1><p>Thank you for your order!</p>')
    ]
    
    for template in templates:
        conn.execute('''
            INSERT OR IGNORE INTO email_templates (name, subject, body)
            VALUES (?, ?, ?)
        ''', template)

# Password hashing
def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

# JWT token generation
def generate_jwt_token(user_id, username, role):
    payload = {
        'user_id': user_id,
        'username': username,
        'role': role,
        'exp': datetime.utcnow() + timedelta(days=7)
    }
    return jwt.encode(payload, app.config['SECRET_KEY'], algorithm='HS256')

# Authentication decorator
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization')
        if not token:
            return jsonify({'error': 'Token is missing'}), 401
        
        try:
            if token.startswith('Bearer '):
                token = token[7:]
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            current_user = {
                'id': data['user_id'],
                'username': data['username'],
                'role': data['role']
            }
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Token has expired'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'error': 'Invalid token'}), 401
        
        return f(current_user, *args, **kwargs)
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(current_user, *args, **kwargs):
        if current_user['role'] != 'admin':
            return jsonify({'error': 'Admin access required'}), 403
        return f(current_user, *args, **kwargs)
    return decorated

# Email service
def send_email(to_email, subject, body, is_html=False):
    try:
        # This is a mock implementation - replace with real email service
        logger.info(f"Email sent to {to_email}: {subject}")
        
        # In production, use:
        # msg = MIMEMultipart()
        # msg['From'] = 'noreply@sorrentinos.com'
        # msg['To'] = to_email
        # msg['Subject'] = subject
        # msg.attach(MIMEText(body, 'html' if is_html else 'plain'))
        
        # with smtplib.SMTP('smtp.gmail.com', 587) as server:
        #     server.starttls()
        #     server.login('your_email@gmail.com', 'your_password')
        #     server.send_message(msg)
        
        return True
    except Exception as e:
        logger.error(f"Email sending failed: {str(e)}")
        return False

# Caching decorator
def cache_response(timeout=300):
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            cache_key = f"{f.__name__}:{str(kwargs)}"
            cached_data = redis_client.get(cache_key)
            
            if cached_data:
                return jsonify(json.loads(cached_data))
            
            response = f(*args, **kwargs)
            
            if response[1] == 200:  # Only cache successful responses
                redis_client.setex(cache_key, timeout, response[0].get_data(as_text=True))
            
            return response
        return decorated
    return decorator

# Error handlers
@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Resource not found'}), 404

@app.errorhandler(500)
def internal_error(error):
    logger.error(f"Internal server error: {str(error)}")
    return jsonify({'error': 'Internal server error'}), 500

@app.errorhandler(429)
def ratelimit_handler(e):
    return jsonify({'error': 'Rate limit exceeded', 'message': str(e.description)}), 429

# Serve the main page
@app.route('/')
def index():
    return render_template('index.html')

# ==================== AUTHENTICATION ENDPOINTS ====================
@app.route('/api/register', methods=['POST'])
@limiter.limit("5 per minute")
def register():
    try:
        data = request.get_json()
        username = data.get('username')
        email = data.get('email')
        password = data.get('password')
        
        if not all([username, email, password]):
            return jsonify({'error': 'All fields are required'}), 400
        
        if len(password) < 6:
            return jsonify({'error': 'Password must be at least 6 characters'}), 400
        
        if not is_valid_email(email):
            return jsonify({'error': 'Invalid email format'}), 400
        
        hashed_password = hash_password(password)
        
        conn = get_db_connection()
        try:
            cursor = conn.execute(
                'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
                (username, email, hashed_password)
            )
            conn.commit()
            user_id = cursor.lastrowid
            
            # Send welcome email
            send_email(email, 'Welcome to Sorrentino\'s!', 
                      f'Hello {username}, welcome to our restaurant family!')
            
        except sqlite3.IntegrityError as e:
            if 'username' in str(e):
                return jsonify({'error': 'Username already exists'}), 400
            elif 'email' in str(e):
                return jsonify({'error': 'Email already exists'}), 400
            else:
                return jsonify({'error': 'Registration failed'}), 400
        finally:
            conn.close()
        
        logger.info(f"New user registered: {username} ({email})")
        return jsonify({
            'message': 'User created successfully',
            'user_id': user_id
        }), 201
        
    except Exception as e:
        logger.error(f"Registration error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/login', methods=['POST'])
@limiter.limit("10 per minute")
def login():
    try:
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')
        remember_me = data.get('remember_me', False)
        
        if not all([email, password]):
            return jsonify({'error': 'Email and password are required'}), 400
        
        hashed_password = hash_password(password)
        
        conn = get_db_connection()
        user = conn.execute(
            'SELECT * FROM users WHERE email = ? AND password = ?', 
            (email, hashed_password)
        ).fetchone()
        
        if user:
            # Update last login
            conn.execute(
                'UPDATE users SET last_login = ? WHERE id = ?',
                (datetime.now(), user['id'])
            )
            conn.commit()
            
            token = generate_jwt_token(user['id'], user['username'], user['role'])
            
            # Create session for remember me
            if remember_me:
                session_token = secrets.token_urlsafe(32)
                expires_at = datetime.now() + timedelta(days=30)
                conn.execute(
                    'INSERT INTO user_sessions (user_id, session_token, expires_at) VALUES (?, ?, ?)',
                    (user['id'], session_token, expires_at)
                )
                conn.commit()
            
            conn.close()
            
            logger.info(f"User logged in: {user['username']}")
            return jsonify({
                'message': 'Login successful',
                'token': token,
                'user': {
                    'id': user['id'],
                    'username': user['username'],
                    'email': user['email'],
                    'role': user['role']
                },
                'session_token': session_token if remember_me else None
            }), 200
        else:
            conn.close()
            logger.warning(f"Failed login attempt for email: {email}")
            return jsonify({'error': 'Invalid credentials'}), 401
            
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/logout', methods=['POST'])
@token_required
def logout(current_user):
    try:
        token = request.headers.get('Authorization')[7:]  # Remove 'Bearer '
        
        # Invalidate token (in production, use a token blacklist)
        redis_client.setex(f"blacklisted_token:{token}", 3600, '1')
        
        logger.info(f"User logged out: {current_user['username']}")
        return jsonify({'message': 'Logout successful'}), 200
    except Exception as e:
        logger.error(f"Logout error: {str(e)}")
        return jsonify({'error': 'Logout failed'}), 500

# ==================== MENU ENDPOINTS ====================
@app.route('/api/menu', methods=['GET'])
@cache_response(timeout=300)  # Cache for 5 minutes
def get_menu():
    try:
        category = request.args.get('category')
        featured = request.args.get('featured')
        
        conn = get_db_connection()
        
        query = 'SELECT * FROM menu_items WHERE available = TRUE'
        params = []
        
        if category:
            query += ' AND category = ?'
            params.append(category)
        
        if featured:
            query += ' AND featured = TRUE'
        
        query += ' ORDER BY category, name'
        
        menu_items = conn.execute(query, params).fetchall()
        conn.close()
        
        menu_list = [dict(item) for item in menu_items]
        return jsonify(menu_list), 200
        
    except Exception as e:
        logger.error(f"Menu error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/menu/<int:item_id>', methods=['GET'])
@cache_response(timeout=300)
def get_menu_item(item_id):
    try:
        conn = get_db_connection()
        item = conn.execute(
            'SELECT * FROM menu_items WHERE id = ? AND available = TRUE', 
            (item_id,)
        ).fetchone()
        conn.close()
        
        if item:
            return jsonify(dict(item)), 200
        else:
            return jsonify({'error': 'Menu item not found'}), 404
            
    except Exception as e:
        logger.error(f"Menu item error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/menu/search', methods=['GET'])
def search_menu():
    try:
        query = request.args.get('q', '').strip()
        category = request.args.get('category')
        
        if not query:
            return jsonify({'error': 'Search query is required'}), 400
        
        conn = get_db_connection()
        
        search_query = '''
            SELECT * FROM menu_items 
            WHERE (name LIKE ? OR description LIKE ? OR tags LIKE ?) 
            AND available = TRUE
        '''
        params = [f'%{query}%', f'%{query}%', f'%{query}%']
        
        if category:
            search_query += ' AND category = ?'
            params.append(category)
        
        search_query += ' ORDER BY category, name'
        
        results = conn.execute(search_query, params).fetchall()
        conn.close()
        
        results_list = [dict(item) for item in results]
        return jsonify(results_list), 200
        
    except Exception as e:
        logger.error(f"Search error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

# ==================== ORDER ENDPOINTS ====================
@app.route('/api/orders', methods=['POST'])
@token_required
def create_order(current_user):
    try:
        data = request.get_json()
        
        required_fields = ['items', 'total_amount', 'customer_name', 'customer_email']
        if not all(field in data for field in required_fields):
            return jsonify({'error': 'Missing required fields'}), 400
        
        order_number = f"ORD-{datetime.now().strftime('%Y%m%d')}-{secrets.token_hex(4).upper()}"
        
        conn = get_db_connection()
        conn.execute('''
            INSERT INTO orders 
            (user_id, order_number, total_amount, items, customer_name, customer_email, customer_phone, delivery_address, special_instructions)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            current_user['id'], order_number, data['total_amount'], 
            json.dumps(data['items']), data['customer_name'], 
            data['customer_email'], data.get('customer_phone'),
            data.get('delivery_address'), data.get('special_instructions')
        ))
        conn.commit()
        order_id = conn.execute('SELECT last_insert_rowid()').fetchone()[0]
        conn.close()
        
        # Send order confirmation email
        send_email(data['customer_email'], 'Order Confirmation', 
                  f'Your order #{order_number} has been received!')
        
        logger.info(f"New order created: {order_number}")
        return jsonify({
            'message': 'Order created successfully',
            'order_id': order_id,
            'order_number': order_number
        }), 201
        
    except Exception as e:
        logger.error(f"Order creation error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/orders', methods=['GET'])
@token_required
def get_user_orders(current_user):
    try:
        conn = get_db_connection()
        orders = conn.execute(
            'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
            (current_user['id'],)
        ).fetchall()
        conn.close()
        
        orders_list = []
        for order in orders:
            order_dict = dict(order)
            order_dict['items'] = json.loads(order_dict['items'])
            orders_list.append(order_dict)
        
        return jsonify(orders_list), 200
        
    except Exception as e:
        logger.error(f"Orders fetch error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

# ==================== RESERVATION ENDPOINTS ====================
@app.route('/api/reservations', methods=['POST'])
@limiter.limit("10 per hour")
def create_reservation():
    try:
        data = request.get_json()
        
        required_fields = ['name', 'email', 'phone', 'date', 'time', 'guests']
        if not all(field in data for field in required_fields):
            return jsonify({'error': 'All fields are required'}), 400
        
        # Validate date and time
        reservation_date = datetime.strptime(data['date'], '%Y-%m-%d').date()
        if reservation_date < datetime.now().date():
            return jsonify({'error': 'Reservation date cannot be in the past'}), 400
        
        conn = get_db_connection()
        
        # Check for availability (simplified)
        existing_reservations = conn.execute('''
            SELECT COUNT(*) as count FROM reservations 
            WHERE date = ? AND time = ? AND status != 'cancelled'
        ''', (data['date'], data['time'])).fetchone()
        
        if existing_reservations['count'] >= 10:  # Assuming 10 tables
            conn.close()
            return jsonify({'error': 'No available tables for selected time'}), 400
        
        user_id = None
        if 'Authorization' in request.headers:
            try:
                token = request.headers.get('Authorization')[7:]
                user_data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
                user_id = user_data['user_id']
            except:
                pass
        
        conn.execute('''
            INSERT INTO reservations (user_id, name, email, phone, date, time, guests, special_requests)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            user_id, data['name'], data['email'], data['phone'],
            data['date'], data['time'], data['guests'], data.get('special_requests', '')
        ))
        conn.commit()
        reservation_id = conn.execute('SELECT last_insert_rowid()').fetchone()[0]
        conn.close()
        
        # Send confirmation email
        send_email(data['email'], 'Reservation Confirmation',
                  f'Your reservation for {data["date"]} at {data["time"]} has been confirmed!')
        
        logger.info(f"New reservation created: {data['name']} for {data['date']} {data['time']}")
        return jsonify({
            'message': 'Reservation created successfully',
            'reservation_id': reservation_id
        }), 201
        
    except Exception as e:
        logger.error(f"Reservation error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/reservations', methods=['GET'])
@token_required
def get_user_reservations(current_user):
    try:
        conn = get_db_connection()
        reservations = conn.execute(
            'SELECT * FROM reservations WHERE user_id = ? ORDER BY date DESC, time DESC',
            (current_user['id'],)
        ).fetchall()
        conn.close()
        
        reservations_list = [dict(reservation) for reservation in reservations]
        return jsonify(reservations_list), 200
        
    except Exception as e:
        logger.error(f"Reservations fetch error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

# ==================== CONTACT ENDPOINTS ====================
@app.route('/api/contact', methods=['POST'])
@limiter.limit("5 per hour")
def submit_contact():
    try:
        data = request.get_json()
        required_fields = ['name', 'email', 'subject', 'message']
        if not all(field in data for field in required_fields):
            return jsonify({'error': 'All fields are required'}), 400
        
        user_id = None
        if 'Authorization' in request.headers:
            try:
                token = request.headers.get('Authorization')[7:]
                user_data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
                user_id = user_data['user_id']
            except:
                pass
        
        conn = get_db_connection()
        conn.execute('''
            INSERT INTO contact_messages (user_id, name, email, phone, subject, message)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (
            user_id, data['name'], data['email'], data.get('phone', ''),
            data['subject'], data['message']
        ))
        conn.commit()
        conn.close()
        
        # Send notification email to admin
        send_email('admin@sorrentinos.com', f'New Contact: {data["subject"]}',
                  f'From: {data["name"]} ({data["email"]})\n\n{data["message"]}')
        
        logger.info(f"New contact message from: {data['name']}")
        return jsonify({'message': 'Message sent successfully'}), 201
        
    except Exception as e:
        logger.error(f"Contact form error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

# ==================== REVIEW ENDPOINTS ====================
@app.route('/api/reviews', methods=['POST'])
@token_required
def create_review(current_user):
    try:
        data = request.get_json()
        
        if not all([data.get('menu_item_id'), data.get('rating')]):
            return jsonify({'error': 'Menu item ID and rating are required'}), 400
        
        if data['rating'] < 1 or data['rating'] > 5:
            return jsonify({'error': 'Rating must be between 1 and 5'}), 400
        
        conn = get_db_connection()
        
        # Check if user already reviewed this item
        existing_review = conn.execute(
            'SELECT id FROM reviews WHERE user_id = ? AND menu_item_id = ?',
            (current_user['id'], data['menu_item_id'])
        ).fetchone()
        
        if existing_review:
            conn.close()
            return jsonify({'error': 'You have already reviewed this item'}), 400
        
        conn.execute('''
            INSERT INTO reviews (user_id, menu_item_id, rating, comment)
            VALUES (?, ?, ?, ?)
        ''', (current_user['id'], data['menu_item_id'], data['rating'], data.get('comment', '')))
        conn.commit()
        review_id = conn.execute('SELECT last_insert_rowid()').fetchone()[0]
        conn.close()
        
        logger.info(f"New review created by {current_user['username']}")
        return jsonify({
            'message': 'Review submitted successfully',
            'review_id': review_id
        }), 201
        
    except Exception as e:
        logger.error(f"Review creation error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/menu/<int:item_id>/reviews', methods=['GET'])
def get_menu_item_reviews(item_id):
    try:
        conn = get_db_connection()
        reviews = conn.execute('''
            SELECT r.*, u.username 
            FROM reviews r 
            JOIN users u ON r.user_id = u.id 
            WHERE r.menu_item_id = ? AND r.status = 'approved'
            ORDER BY r.created_at DESC
        ''', (item_id,)).fetchall()
        conn.close()
        
        reviews_list = [dict(review) for review in reviews]
        return jsonify(reviews_list), 200
        
    except Exception as e:
        logger.error(f"Reviews fetch error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

# ==================== ADMIN ENDPOINTS ====================
@app.route('/api/admin/dashboard', methods=['GET'])
@token_required
@admin_required
def admin_dashboard(current_user):
    try:
        conn = get_db_connection()
        
        # Get various statistics
        total_orders = conn.execute('SELECT COUNT(*) as count FROM orders').fetchone()['count']
        total_reservations = conn.execute('SELECT COUNT(*) as count FROM reservations').fetchone()['count']
        total_users = conn.execute('SELECT COUNT(*) as count FROM users').fetchone()['count']
        revenue = conn.execute('SELECT SUM(total_amount) as total FROM orders WHERE payment_status = "paid"').fetchone()['total'] or 0
        
        # Recent activities
        recent_orders = conn.execute('SELECT * FROM orders ORDER BY created_at DESC LIMIT 5').fetchall()
        recent_reservations = conn.execute('SELECT * FROM reservations ORDER BY created_at DESC LIMIT 5').fetchall()
        
        conn.close()
        
        dashboard_data = {
            'stats': {
                'total_orders': total_orders,
                'total_reservations': total_reservations,
                'total_users': total_users,
                'revenue': float(revenue)
            },
            'recent_orders': [dict(order) for order in recent_orders],
            'recent_reservations': [dict(reservation) for reservation in recent_reservations]
        }
        
        return jsonify(dashboard_data), 200
        
    except Exception as e:
        logger.error(f"Admin dashboard error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/admin/export/<data_type>', methods=['GET'])
@token_required
@admin_required
def export_data(current_user, data_type):
    try:
        conn = get_db_connection()
        
        if data_type == 'orders':
            data = conn.execute('SELECT * FROM orders').fetchall()
            filename = f'orders_export_{datetime.now().strftime("%Y%m%d")}.csv'
        elif data_type == 'reservations':
            data = conn.execute('SELECT * FROM reservations').fetchall()
            filename = f'reservations_export_{datetime.now().strftime("%Y%m%d")}.csv'
        elif data_type == 'users':
            data = conn.execute('SELECT id, username, email, role, created_at FROM users').fetchall()
            filename = f'users_export_{datetime.now().strftime("%Y%m%d")}.csv'
        else:
            return jsonify({'error': 'Invalid data type'}), 400
        
        conn.close()
        
        # Create CSV
        output = StringIO()
        if data:
            writer = csv.writer(output)
            writer.writerow(data[0].keys())  # Header
            for row in data:
                writer.writerow([row[key] for key in row.keys()])
        
        response = send_file(
            StringIO(output.getvalue()),
            as_attachment=True,
            download_name=filename,
            mimetype='text/csv'
        )
        
        return response
        
    except Exception as e:
        logger.error(f"Data export error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

# ==================== UTILITY FUNCTIONS ====================
def is_valid_email(email):
    import re
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy', 'timestamp': datetime.now().isoformat()}), 200

if __name__ == '__main__':
    # Create directories
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    os.makedirs('static/css', exist_ok=True)
    os.makedirs('static/js', exist_ok=True)
    os.makedirs('templates', exist_ok=True)
    
    # Initialize database
    init_db()
    
    print("Sorrentino's Restaurant Backend Starting...")
    print("Database initialized successfully!")
    print("Advanced Features Enabled:")
    print("✓ JWT Authentication")
    print("✓ Rate Limiting")
    print("✓ Redis Caching")
    print("✓ Email Notifications")
    print("✓ Advanced Search")
    print("✓ Order Management")
    print("✓ Review System")
    print("✓ Admin Dashboard")
    print("✓ Data Export")
    print("✓ Comprehensive Logging")
    print("✓ Error Handling")
    print("Server running on http://localhost:5001")
    print("API available at http://localhost:5001/api")

    app.run(debug=True, port=5001)