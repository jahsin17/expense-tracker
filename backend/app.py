
from flask import Flask, jsonify, request
from flask_cors import CORS
import sqlite3
import os

app = Flask(__name__)
CORS(app)

# Database file location
DATABASE = os.path.join(os.path.dirname(__file__), 'expenses.db')


# Connect to database
def get_db_connection():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn


# Create database tables
def init_db():
    conn = get_db_connection()

    conn.execute('''
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            amount REAL NOT NULL CHECK(amount > 0),
            category TEXT NOT NULL,
            date TEXT NOT NULL
        )
    ''')

    # New monthly budget table
    conn.execute('''
        CREATE TABLE IF NOT EXISTS budget (
            id INTEGER PRIMARY KEY CHECK(id = 1),
            amount REAL NOT NULL CHECK(amount > 0)
        )
    ''')

    conn.commit()
    conn.close()


init_db()


# API to add an expense
@app.route('/api/expenses', methods=['POST'])
def add_expense():

    data = request.get_json()

    if not data:
        return jsonify({"error": "Invalid request data"}), 400

    title = data.get('title', '').strip()
    amount = data.get('amount')
    category = data.get('category', '').strip()
    date = data.get('date', '').strip()

    if not title or not category or not date or amount is None:
        return jsonify({"error": "All fields are required"}), 400

    try:
        amount = float(amount)
    except (ValueError, TypeError):
        return jsonify({"error": "Amount must be a number"}), 400

    if amount <= 0:
        return jsonify({"error": "Amount must be greater than zero"}), 400

    conn = get_db_connection()

    cursor = conn.execute(
        '''INSERT INTO expenses (title, amount, category, date)
           VALUES (?, ?, ?, ?)''',
        (title, amount, category, date)
    )

    conn.commit()
    expense_id = cursor.lastrowid
    conn.close()

    return jsonify({
        "message": "Expense added successfully",
        "id": expense_id
    }), 201


# API to get all expenses
@app.route('/api/expenses', methods=['GET'])
def get_expenses():
    conn = get_db_connection()

    expenses = conn.execute(
        'SELECT * FROM expenses ORDER BY date DESC'
    ).fetchall()

    conn.close()

    return jsonify([dict(expense) for expense in expenses]), 200


# API to update an expense
@app.route('/api/expenses/<int:id>', methods=['PUT'])
def update_expense(id):
    data = request.get_json()

    if not data:
        return jsonify({"error": "Invalid request data"}), 400

    title = data.get('title', '').strip()
    amount = data.get('amount')
    category = data.get('category', '').strip()
    date = data.get('date', '').strip()

    if not title or not category or not date or amount is None:
        return jsonify({"error": "All fields are required"}), 400

    try:
        amount = float(amount)
    except (ValueError, TypeError):
        return jsonify({"error": "Amount must be a number"}), 400

    if amount <= 0:
        return jsonify({"error": "Amount must be greater than zero"}), 400

    conn = get_db_connection()

    cursor = conn.execute(
        '''UPDATE expenses
           SET title = ?, amount = ?, category = ?, date = ?
           WHERE id = ?''',
        (title, amount, category, date, id)
    )

    conn.commit()
    conn.close()

    if cursor.rowcount == 0:
        return jsonify({"error": "Expense not found"}), 404

    return jsonify({"message": "Expense updated successfully"}), 200


# API to delete an expense
@app.route('/api/expenses/<int:id>', methods=['DELETE'])
def delete_expense(id):
    conn = get_db_connection()

    cursor = conn.execute(
        'DELETE FROM expenses WHERE id = ?',
        (id,)
    )

    conn.commit()
    conn.close()

    if cursor.rowcount == 0:
        return jsonify({"error": "Expense not found"}), 404

    return jsonify({"message": "Expense deleted successfully"}), 200


# NEW API: Get monthly budget
@app.route('/api/budget', methods=['GET'])
def get_budget():
    conn = get_db_connection()

    budget = conn.execute(
        'SELECT amount FROM budget WHERE id = 1'
    ).fetchone()

    conn.close()

    if budget is None:
        return jsonify({"amount": None}), 200

    return jsonify({"amount": budget['amount']}), 200


# NEW API: Save or update monthly budget
@app.route('/api/budget', methods=['PUT'])
def save_budget():
    data = request.get_json()

    if not data or data.get('amount') is None:
        return jsonify({"error": "Budget amount is required"}), 400

    try:
        amount = float(data['amount'])
    except (ValueError, TypeError):
        return jsonify({"error": "Budget must be a number"}), 400

    if amount <= 0:
        return jsonify({"error": "Budget must be greater than zero"}), 400

    conn = get_db_connection()

    conn.execute(
        '''INSERT INTO budget (id, amount)
           VALUES (1, ?)
           ON CONFLICT(id) DO UPDATE SET amount = excluded.amount''',
        (amount,)
    )

    conn.commit()
    conn.close()

    return jsonify({
        "message": "Budget saved successfully",
        "amount": amount
    }), 200


@app.route('/')
def home():
    return jsonify({"message": "Expense Tracker API is running!"})


if __name__ == '__main__':
    app.run(debug=True)
