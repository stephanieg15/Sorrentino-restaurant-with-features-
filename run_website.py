from flask import Flask, render_template
import os

app = Flask(__name__)

@app.route('/')
def index():
    # This will use your actual templates/index.html file
    return render_template('index.html')

@app.route('/api/menu')
def menu():
    return {"message": "Menu API working", "items": []}

if __name__ == '__main__':
    print("🚀 Starting ACTUAL Sorrentino's Website...")
    print("🌐 Your real website: http://localhost:5001")
    print("📁 Using template: templates/index.html")
    app.run(debug=True, port=5001, host='0.0.0.0')
