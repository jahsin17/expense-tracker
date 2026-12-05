
from flask import Flask, jsonify, request, session
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
import sqlite3
import os

app = Flask(__name__)

app.secret_key = os.environ.get(
    'SECRET_KEY', 'expense-tracker-local-development-key'
)

CORS(
    app,
    origins=['http://localhost:5173'],
    supports_credentials=True
)

app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_COOKIE_HTTPONLY'] = True

DATABASE = os.path.join(os.path.dirname(__file__), 'expenses.db')


# Database connection
def get_db_connection():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn


# Authentication protection
def login_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({"error": "Please login first"}), 401

        return function(*args, **kwargs)

    return wrapper


# Create and update database tables
def init_db():
    conn = get_db_connection()

    conn.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL
        )
    ''')

    conn.execute('''
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            amount REAL NOT NULL CHECK(amount > 0),
            category TEXT NOT NULL,
            date TEXT NOT NULL
        )
    ''')

    # Add user_id to an existing expenses table
    expense_columns = [
        row['name']
        for row in conn.execute(
            'PRAGMA table_info(expenses)'
        ).fetchall()
    ]

    if 'user_id' not in expense_columns:
        conn.execute(
            'ALTER TABLE expenses ADD COLUMN user_id INTEGER'
        )

    # Migrate the old single-user budget table
    budget_columns = [
        row['name']
        for row in conn.execute(
            'PRAGMA table_info(budget)'
        ).fetchall()
    ]

    if budget_columns and 'user_id' not in budget_columns:
        conn.execute('ALTER TABLE budget RENAME TO budget_legacy')

    conn.execute('''
        CREATE TABLE IF NOT EXISTS budget (
            user_id INTEGER PRIMARY KEY,
            amount REAL NOT NULL CHECK(amount > 0),
            FOREIGN KEY(user_id) REFERENCES users(id)
        )
    ''')

    conn.commit()
    conn.close()


init_db()


# Register a new user
@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json()

    if not data:
        return jsonify({"error": "Invalid request data"}), 400

    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not name or not email or not password:
        return jsonify({"error": "All fields are required"}), 400

    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters"
        }), 400

    hashed_password = generate_password_hash(password)

    conn = get_db_connection()

    try:
        cursor = conn.execute(
            '''INSERT INTO users (name, email, password)
               VALUES (?, ?, ?)''',
            (name, email, hashed_password)
        )

        user_id = cursor.lastrowid

        # Assign existing records to the first registered user
        user_count = conn.execute(
            'SELECT COUNT(*) FROM users'
        ).fetchone()[0]

        if user_count == 1:
            conn.execute(
                'UPDATE expenses SET user_id = ? WHERE user_id IS NULL',
                (user_id,)
            )

            # Preserve the previous monthly budget
            legacy_exists = conn.execute(
                """SELECT name FROM sqlite_master
                   WHERE type='table' AND name='budget_legacy'"""
            ).fetchone()

            if legacy_exists:
                old_budget = conn.execute(
                    'SELECT amount FROM budget_legacy WHERE id = 1'
                ).fetchone()

                if old_budget:
                    conn.execute(
                        'INSERT INTO budget (user_id, amount) VALUES (?, ?)',
                        (user_id, old_budget['amount'])
                    )

                conn.execute('DROP TABLE budget_legacy')

        conn.commit()

        session.clear()
        session['user_id'] = user_id

        return jsonify({
            "message": "Registration successful",
            "user": {
                "id": user_id,
                "name": name,
                "email": email
            }
        }), 201

    except sqlite3.IntegrityError:
        conn.rollback()
        return jsonify({"error": "Email already registered"}), 409

    finally:
        conn.close()


# Login
@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()

    if not data:
        return jsonify({"error": "Invalid request data"}), 400

    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    conn = get_db_connection()

    user = conn.execute(
        'SELECT * FROM users WHERE email = ?',
        (email,)
    ).fetchone()

    conn.close()

    if user is None or not check_password_hash(
        user['password'], password
    ):
        return jsonify({"error": "Invalid email or password"}), 401

    session.clear()
    session['user_id'] = user['id']

    return jsonify({
        "message": "Login successful",
        "user": {
            "id": user['id'],
            "name": user['name'],
            "email": user['email']
        }
    }), 200


# Check logged-in user
@app.route('/api/auth/me', methods=['GET'])
@login_required
def current_user():
    conn = get_db_connection()

    user = conn.execute(
        'SELECT id, name, email FROM users WHERE id = ?',
        (session['user_id'],)
    ).fetchone()

    conn.close()

    if user is None:
        session.clear()
        return jsonify({"error": "User not found"}), 401

    return jsonify(dict(user)), 200


# Logout
@app.route('/api/auth/logout', methods=['POST'])
@login_required
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully"}), 200


# Add expense
@app.route('/api/expenses', methods=['POST'])
@login_required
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
        '''INSERT INTO expenses
           (title, amount, category, date, user_id)
           VALUES (?, ?, ?, ?, ?)''',
        (title, amount, category, date, session['user_id'])
    )

    conn.commit()
    expense_id = cursor.lastrowid
    conn.close()

    return jsonify({
        "message": "Expense added successfully",
        "id": expense_id
    }), 201


# Get expenses belonging to logged-in user
@app.route('/api/expenses', methods=['GET'])
@login_required
def get_expenses():
    conn = get_db_connection()

    expenses = conn.execute(
        '''SELECT id, title, amount, category, date
           FROM expenses
           WHERE user_id = ?
           ORDER BY date DESC''',
        (session['user_id'],)
    ).fetchall()

    conn.close()

    return jsonify([dict(expense) for expense in expenses]), 200


# Update expense
@app.route('/api/expenses/<int:id>', methods=['PUT'])
@login_required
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
           WHERE id = ? AND user_id = ?''',
        (title, amount, category, date, id, session['user_id'])
    )

    conn.commit()
    conn.close()

    if cursor.rowcount == 0:
        return jsonify({"error": "Expense not found"}), 404

    return jsonify({"message": "Expense updated successfully"}), 200


# Delete expense
@app.route('/api/expenses/<int:id>', methods=['DELETE'])
@login_required
def delete_expense(id):
    conn = get_db_connection()

    cursor = conn.execute(
        'DELETE FROM expenses WHERE id = ? AND user_id = ?',
        (id, session['user_id'])
    )

    conn.commit()
    conn.close()

    if cursor.rowcount == 0:
        return jsonify({"error": "Expense not found"}), 404

    return jsonify({"message": "Expense deleted successfully"}), 200


# Get logged-in user's budget
@app.route('/api/budget', methods=['GET'])
@login_required
def get_budget():
    conn = get_db_connection()

    budget = conn.execute(
        'SELECT amount FROM budget WHERE user_id = ?',
        (session['user_id'],)
    ).fetchone()

    conn.close()

    if budget is None:
        return jsonify({"amount": None}), 200

    return jsonify({"amount": budget['amount']}), 200


# Save or update logged-in user's budget
@app.route('/api/budget', methods=['PUT'])
@login_required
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
        '''INSERT INTO budget (user_id, amount)
           VALUES (?, ?)
           ON CONFLICT(user_id) DO UPDATE SET amount = excluded.amount''',
        (session['user_id'], amount)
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
