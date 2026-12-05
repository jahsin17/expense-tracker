# Expense Tracker

A web-based Expense Tracker application that helps users manage their daily expenses, monitor monthly spending, and stay within a set budget.

## Features

- Add, view, edit, and delete expenses (CRUD operations)
- Search expenses by title
- Filter expenses by category and date range
- View total and monthly spending
- View category-wise expense breakdown
- Set a monthly budget
- Receive a warning when spending reaches the budget
- Export expense history as a CSV file
- Store expenses and budget persistently using SQLite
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
- REST API

**Database**
- SQLite

## Project Structure

```text
expense-tracker/
├── backend/
│   ├── app.py
│   └── ...
├── frontend/
│   ├── src/
│   ├── package.json
│   └── ...
└── README.md
```

## How to Run the Project

### 1. Clone the repository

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

`http://127.0.0.1:5000`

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

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/expenses` | Retrieve all expenses |
| POST | `/api/expenses` | Add an expense |
| PUT | `/api/expenses/<id>` | Update an expense |
| DELETE | `/api/expenses/<id>` | Delete an expense |
| GET | `/api/budget` | Retrieve monthly budget |
| PUT | `/api/budget` | Save monthly budget |

## Database

SQLite is used to store expense records and monthly budget information. Data remains available after refreshing or restarting the application.

## Author

Developed as a full-stack web development project using React.js, Flask, and SQLite.