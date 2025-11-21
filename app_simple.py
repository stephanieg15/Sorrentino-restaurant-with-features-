from flask import Flask, request, jsonify, render_template
import sqlite3
import os
import hashlib

app = Flask(__name__)

@app.route('/')
def home():
    return """
    <!DOCTYPE html>
    <html>
    <head>
        <title>Sorrentino's Restaurant</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 40px; background: #f5f5f5; }
            .container { max-width: 800px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            h1 { color: #d51919; text-align: center; }
            .status { background: #4CAF50; color: white; padding: 15px; border-radius: 5px; text-align: center; margin: 20px 0; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>🍕 Sorrentino's Italian Restaurant</h1>
            <div class="status">✅ BACKEND IS WORKING!</div>
            <h2>Test Links:</h2>
            <ul>
                <li><a href="/api/menu">Menu API</a></li>
                <li><a href="/api/health">Health Check</a></li>
            </ul>
            <p><strong>Server is running on:</strong> http://localhost:5000</p>
        </div>
    </body>
    </html>
    """

@app.route('/api/menu')
def get_menu():
    return jsonify([
        {"id": 1, "name": "Bambino Pizza", "price": 9.99, "category": "Daily Specials"},
        {"id": 2, "name": "Fettuccine Alfredo", "price": 14.99, "category": "Pasta"},
        {"id": 3, "name": "Tiramisu", "price": 8.31, "category": "Desserts"}
    ])

@app.route('/api/health')
def health():
    return jsonify({"status": "healthy", "message": "Sorrentino's API is running!"})

if __name__ == '__main__':
    print("🚀 Starting Sorrentino's Restaurant Server...")
    print("🌐 OPEN THIS URL: http://localhost:5001")
    print("🌐 OR THIS URL: http://127.0.0.1:5001")
    print("⏹️  Press Ctrl+C to stop the server")
    app.run(debug=True, port=5001, host='0.0.0.0')
