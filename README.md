# Expense Tracker

A full-stack web-based Expense Tracker application that helps users manage daily expenses, monitor monthly spending, and stay within a set budget. The application supports multiple user accounts, with each user having separate expenses and budget information.

## Features

### User Authentication
- User registration
- Login and logout functionality
- Session management
- Password hashing for secure password storage
- Separate expense records and budgets for each user

### Expense Management
- Add, view, edit, and delete expenses (CRUD operations)
- Search expenses by title
- Filter expenses by category and date range
- View total and monthly spending
- View category-wise expense breakdown

### Budget Management
- Set a monthly budget
- Monitor remaining budget
- Receive a warning when spending reaches or exceeds the budget
- Store budget information separately for each user

### Additional Features
- Export expense history as a CSV file
- Persistent data storage using SQLite
- Responsive user interface

## Technologies Used

**Frontend**
- React.js
- Vite
- HTML
- CSS
- JavaScript

**Backend**
- Python
- Flask
- Flask-CORS
- REST API

**Database**
- SQLite

## Project Structure

```text
expense-tracker/
├── backend/
│   ├── app.py
│   ├── expenses.db
│   └── ...
├── frontend/
│   ├── src/
│   ├── package.json
│   └── ...
└── README.md
```

## How to Run the Project

### 1. Clone the Repository

```bash
git clone https://github.com/jahsin17/expense-tracker.git
cd expense-tracker
```

### 2. Run the Backend

```bash
cd backend
python -m venv venv
```

Activate the virtual environment on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install flask flask-cors
```

Start the Flask server:

```bash
python app.py
```

Backend runs at:

`http://localhost:5000`

### 3. Run the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed by Vite, usually:

`http://localhost:5173`

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Get current user information |

### Expense Management

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/expenses` | Retrieve user's expenses |
| POST | `/api/expenses` | Add an expense |
| PUT | `/api/expenses/<id>` | Update an expense |
| DELETE | `/api/expenses/<id>` | Delete an expense |

### Budget Management

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/budget` | Retrieve user's monthly budget |
| PUT | `/api/budget` | Save or update monthly budget |

## Database

SQLite is used to store user accounts, expense records, and monthly budget information.

Passwords are stored as hashes rather than plain text. Each registered user has separate expense and budget records. Data remains available after refreshing or restarting the application.

## Author

Developed as a full-stack web development project using React.js, Flask, and SQLite.