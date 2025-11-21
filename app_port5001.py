from flask import Flask
app = Flask(__name__)

@app.route('/')
def home():
    return """
    <!DOCTYPE html>
    <html>
    <head>
        <title>Sorrentino's - PORT 5001</title>
        <style>
            body { font-family: Arial; margin: 40px; background: #f0f0f0; }
            .container { max-width: 800px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; }
            h1 { color: #d51919; text-align: center; }
            .success { background: #4CAF50; color: white; padding: 20px; border-radius: 5px; text-align: center; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>🍕 Sorrentino's Italian Restaurant</h1>
            <div class="success">
                <h2>✅ SUCCESS! WEBSITE IS WORKING!</h2>
                <p>Using port 5001 to avoid AirPlay conflict</p>
            </div>
            <p><strong>URL:</strong> http://localhost:5001</p>
            <p><strong>All features should work now!</strong></p>
        </div>
    </body>
    </html>
    """

if __name__ == '__main__':
    print("🚀 Starting on PORT 5001 (avoiding AirPlay conflict)")
    print("🌐 WEBSITE: http://localhost:5001")
    print("⏹️  Press Ctrl+C to stop")
    app.run(debug=True, port=5001, host='0.0.0.0')
