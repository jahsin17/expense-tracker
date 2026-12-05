
import { useState, useEffect } from 'react'
import './App.css'

const API = 'http://localhost:5000/api'

function App() {
  const [expenses, setExpenses] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [page, setPage] = useState('dashboard')

  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [date, setDate] = useState('')

  const [search, setSearch] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const [budget, setBudget] = useState('')

  // Authentication states
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authMode, setAuthMode] = useState('login')
  const [authName, setAuthName] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState('')

  // Check whether the user is already logged in
  useEffect(() => {
    checkSession()
  }, [])

  async function checkSession() {
    try {
      const response = await fetch(`${API}/auth/me`, {
        credentials: 'include'
      })

      if (!response.ok) {
        setUser(null)
        return
      }

      const data = await response.json()
      setUser(data.user || data)

      await loadUserData()

    } catch (error) {
      console.error('Session check failed:', error)
      setUser(null)
    } finally {
      setAuthLoading(false)
    }
  }

  // Load expenses and budget for the logged-in user
  async function loadUserData() {
    try {
      const [expenseResponse, budgetResponse] = await Promise.all([
        fetch(`${API}/expenses`, {
          credentials: 'include'
        }),
        fetch(`${API}/budget`, {
          credentials: 'include'
        })
      ])

      if (!expenseResponse.ok || !budgetResponse.ok) {
        throw new Error('Could not load your account data.')
      }

      const expenseData = await expenseResponse.json()
      const budgetData = await budgetResponse.json()

      setExpenses(expenseData.map(expense => ({
        ...expense,
        amount: Number(expense.amount)
      })))

      setBudget(
        budgetData.amount === null ? '' : String(budgetData.amount)
      )

    } catch (error) {
      console.error('Error loading account data:', error)
    }
  }

  // Login or register
  async function handleAuth(event) {
    event.preventDefault()
    setAuthError('')

    const endpoint =
      authMode === 'login' ? '/auth/login' : '/auth/register'

    const body = authMode === 'login'
      ? {
          email: authEmail,
          password: authPassword
        }
      : {
          name: authName,
          email: authEmail,
          password: authPassword
        }

    try {
      const response = await fetch(`${API}${endpoint}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed.')
      }

      const meResponse = await fetch(`${API}/auth/me`, {
        credentials: 'include'
      })

      if (!meResponse.ok) {
        throw new Error('Could not verify your login.')
      }

      const userData = await meResponse.json()

      setUser(userData.user || userData)
      await loadUserData()

      setAuthPassword('')
      setAuthName('')
      setAuthEmail('')
      setPage('dashboard')

    } catch (error) {
      setAuthError(error.message)
    }
  }

  // Logout
  async function handleLogout() {
    try {
      const response = await fetch(`${API}/auth/logout`, {
        method: 'POST',
        credentials: 'include'
      })

      if (!response.ok) {
        throw new Error('Could not log out.')
      }

      setUser(null)
      setExpenses([])
      setBudget('')
      clearForm()
      clearFilters()
      setPage('dashboard')

      setAuthMode('login')
      setAuthError('')
      setAuthEmail('')
      setAuthPassword('')

    } catch (error) {
      alert(error.message)
    }
  }

  // Save budget to SQLite
  useEffect(() => {
    if (!user || budget === '' || Number(budget) <= 0) return

    async function saveBudget() {
      try {
        const response = await fetch(`${API}/budget`, {
          method: 'PUT',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            amount: Number(budget)
          })
        })

        if (!response.ok) {
          console.error('Could not save budget')
        }
      } catch (error) {
        console.error('Error saving budget:', error)
      }
    }

    saveBudget()
  }, [budget, user])

  // Fetch expenses from Flask
  async function fetchExpensesAgain() {
    try {
      const response = await fetch(`${API}/expenses`, {
        credentials: 'include'
      })

      if (!response.ok) {
        throw new Error('Failed to fetch expenses')
      }

      const data = await response.json()

      setExpenses(data.map(expense => ({
        ...expense,
        amount: Number(expense.amount)
      })))

    } catch (error) {
      console.error('Error fetching expenses:', error)
    }
  }

  // Total spending
  const total = expenses.reduce((sum, expense) => {
    return sum + expense.amount
  }, 0)

  // Category-wise spending
  const categoryTotals = expenses.reduce((totals, expense) => {
    totals[expense.category] =
      (totals[expense.category] || 0) + expense.amount

    return totals
  }, {})

  // Current month spending
  const currentMonth = new Date().getMonth() + 1
  const currentYear = new Date().getFullYear()

  const monthlyTotal = expenses.reduce((sum, expense) => {
    const [year, month] = expense.date.split('-')

    if (
      Number(month) === currentMonth &&
      Number(year) === currentYear
    ) {
      return sum + expense.amount
    }

    return sum
  }, 0)

  // Check whether budget is reached
  const budgetReached =
    Number(budget) > 0 && monthlyTotal >= Number(budget)

  // Add or update expense
  async function handleSubmit(event) {
    event.preventDefault()

    const numericAmount = Number(amount)

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      alert('Please enter a valid amount greater than zero.')
      return
    }

    if (!title.trim() || !category || !date) {
      alert('Please fill in all fields.')
      return
    }

    const expenseData = {
      title: title.trim(),
      amount: numericAmount,
      category,
      date
    }

    const isEditing = editingId !== null

    try {
      const response = await fetch(
        isEditing
          ? `${API}/expenses/${editingId}`
          : `${API}/expenses`,
        {
          method: isEditing ? 'PUT' : 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(expenseData)
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Operation failed')
      }

      await fetchExpensesAgain()
      clearForm()

      alert(data.message)

    } catch (error) {
      console.error('Error:', error)
      alert(error.message)
    }
  }

  // Clear form
  function clearForm() {
    setTitle('')
    setAmount('')
    setCategory('')
    setDate('')
    setEditingId(null)
  }

  // Edit expense
  function handleEdit(expense) {
    setEditingId(expense.id)
    setTitle(expense.title)
    setAmount(String(expense.amount))
    setCategory(expense.category)
    setDate(expense.date)

    setPage('dashboard')
  }

  // Delete expense
  async function handleDelete(id) {
    const confirmDelete = window.confirm(
      'Are you sure you want to delete this expense?'
    )

    if (!confirmDelete) return

    try {
      const response = await fetch(`${API}/expenses/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete expense')
      }

      await fetchExpensesAgain()
      alert(data.message)

    } catch (error) {
      console.error('Error:', error)
      alert(error.message)
    }
  }

  // Search and filters
  const filteredExpenses = expenses.filter(expense => {
    const matchesSearch = expense.title
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesCategory =
      filterCategory === '' ||
      expense.category === filterCategory

    const matchesStartDate =
      startDate === '' || expense.date >= startDate

    const matchesEndDate =
      endDate === '' || expense.date <= endDate

    return (
      matchesSearch &&
      matchesCategory &&
      matchesStartDate &&
      matchesEndDate
    )
  })

  // Clear filters
  function clearFilters() {
    setSearch('')
    setFilterCategory('')
    setStartDate('')
    setEndDate('')
  }

  // Export expenses to CSV
  function exportCSV() {
    if (filteredExpenses.length === 0) {
      alert('No expenses available to export.')
      return
    }

    const headers = ['Title', 'Amount', 'Category', 'Date']

    const rows = filteredExpenses.map(expense => [
      expense.title,
      expense.amount,
      expense.category,
      expense.date
    ])

    const csvContent = [
      headers,
      ...rows
    ].map(row =>
      row.map(value =>
        `"${String(value).replace(/"/g, '""')}"`
      ).join(',')
    ).join('\n')

    const blob = new Blob([csvContent], {
      type: 'text/csv;charset=utf-8;'
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'expense-history.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    URL.revokeObjectURL(url)
  }

  // Show loading while checking login session
  if (authLoading) {
    return (
      <div className="app">
        <header>
          <h1>EVERY PENNY MATTERS</h1>
          <p>Track your expenses. Manage your money.</p>
        </header>
        <main>
          <section className="expense-section">
            <p>Checking your session...</p>
          </section>
        </main>
      </div>
    )
  }

  // Login and registration page
  if (!user) {
    return (
      <div className="app">

        <header>
          <h1>EVERY PENNY MATTERS</h1>
          <p>Track your expenses. Manage your money.</p>
        </header>

        <main>
          <section className="expense-section">

            <h2>
              {authMode === 'login' ? 'Login' : 'Create Account'}
            </h2>

            <form onSubmit={handleAuth}>

              {authMode === 'register' && (
                <input
                  type="text"
                  placeholder="Your name"
                  required
                  value={authName}
                  onChange={e => setAuthName(e.target.value)}
                />
              )}

              <input
                type="email"
                placeholder="Email address"
                required
                value={authEmail}
                onChange={e => setAuthEmail(e.target.value)}
              />

              <input
                type="password"
                placeholder="Password (minimum 8 characters)"
                required
                minLength="8"
                value={authPassword}
                onChange={e => setAuthPassword(e.target.value)}
              />

              {authError && (
                <p style={{
                  color: '#dc2626',
                  fontWeight: 'bold'
                }}>
                  {authError}
                </p>
              )}

              <button type="submit">
                {authMode === 'login' ? 'Login' : 'Register'}
              </button>

            </form>

            <p>
              {authMode === 'login'
                ? "Don't have an account?"
                : 'Already have an account?'}
            </p>

            <button
              type="button"
              onClick={() => {
                setAuthMode(
                  authMode === 'login' ? 'register' : 'login'
                )
                setAuthError('')
              }}
            >
              {authMode === 'login'
                ? 'Create Account'
                : 'Back to Login'}
            </button>

          </section>
        </main>

      </div>
    )
  }

  return (
    <div className="app">

      <header>
        <h1>EVERY PENNY MATTERS</h1>
        <p>Track your expenses. Manage your money.</p>

        <p>
          Welcome, {user.name || user.email || 'User'}!
        </p>

        <button type="button" onClick={handleLogout}>
          Logout
        </button>
      </header>

      <main>

        {/* DASHBOARD PAGE */}
        {page === 'dashboard' && (
          <>

            <section className="summary">

              <div className="card">
                <h3>Total Spending</h3>
                <h2>₹{total.toFixed(2)}</h2>
              </div>

              <div className="card">
                <h3>This Month</h3>
                <h2>₹{monthlyTotal.toFixed(2)}</h2>
              </div>

            </section>

            {/* MONTHLY BUDGET */}
            <section className="expense-section">
              <h2>Monthly Budget</h2>

              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Enter your monthly budget (₹)"
                value={budget}
                onChange={e => setBudget(e.target.value)}
              />

              {budget !== '' && Number(budget) > 0 && (
                <p>
                  Budget remaining: ₹
                  {Math.max(Number(budget) - monthlyTotal, 0).toFixed(2)}
                </p>
              )}

              {budgetReached && (
                <p style={{
                  color: '#dc2626',
                  fontWeight: 'bold',
                  marginTop: '12px'
                }}>
                  Warning! You have reached or exceeded your monthly budget.
                </p>
              )}

            </section>

            <section className="expense-section">
              <h2>Category-wise Spending</h2>

              {Object.keys(categoryTotals).length === 0 ? (
                <p>No spending data available.</p>
              ) : (
                Object.entries(categoryTotals).map(([category, amount]) => (
                  <div className="expense-item" key={category}>
                    <h3>{category}</h3>
                    <strong>₹{amount.toFixed(2)}</strong>
                  </div>
                ))
              )}

            </section>

            <section className="expense-section">

              <h2>
                {editingId !== null ? 'Edit Expense' : 'Add New Expense'}
              </h2>

              <form onSubmit={handleSubmit}>

                <input
                  type="text"
                  placeholder="Expense title"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                />

                <input
                  type="number"
                  placeholder="Amount (₹)"
                  min="0.01"
                  step="0.01"
                  required
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                />

                <select
                  value={category}
                  required
                  onChange={e => setCategory(e.target.value)}
                >
                  <option value="" disabled>Select category</option>
                  <option>Food</option>
                  <option>Travel</option>
                  <option>Bills</option>
                  <option>Shopping</option>
                  <option>Other</option>
                </select>

                <input
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                />

                <button type="submit">
                  {editingId !== null ? 'Update Expense' : 'Add Expense'}
                </button>

                {editingId !== null && (
                  <button type="button" onClick={clearForm}>
                    Cancel
                  </button>
                )}

              </form>

            </section>

            <button
              type="button"
              onClick={() => setPage('history')}
            >
              View Expense History
            </button>

          </>
        )}

        {/* EXPENSE HISTORY PAGE */}
        {page === 'history' && (

          <section className="expense-section">

            <h2>Expense History</h2>

            <input
              type="text"
              placeholder="Search expenses..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <select
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
            >
              <option value="">All Categories</option>
              <option value="Food">Food</option>
              <option value="Travel">Travel</option>
              <option value="Bills">Bills</option>
              <option value="Shopping">Shopping</option>
              <option value="Other">Other</option>
            </select>

            <label>From:</label>

            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
            />

            <label>To:</label>

            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
            />

            <button
              type="button"
              onClick={clearFilters}
            >
              Clear Filters
            </button>

            <button
              type="button"
              onClick={exportCSV}
            >
              Export CSV
            </button>

            {expenses.length === 0 ? (
              <p>No expenses added yet.</p>
            ) : filteredExpenses.length === 0 ? (
              <p>No matching expenses found.</p>
            ) : (
              filteredExpenses.map(expense => (
                <div className="expense-item" key={expense.id}>

                  <div>
                    <h3>{expense.title}</h3>
                    <p>{expense.category} · {expense.date}</p>
                  </div>

                  <strong>₹{expense.amount.toFixed(2)}</strong>

                  <div className="expense-actions">

                    <button onClick={() => handleEdit(expense)}>
                      Edit
                    </button>

                    <button onClick={() => handleDelete(expense.id)}>
                      Delete
                    </button>

                  </div>

                </div>
              ))
            )}

            <button
              type="button"
              onClick={() => setPage('dashboard')}
            >
              Back to Dashboard
            </button>

          </section>

        )}

      </main>
    </div>
  )
}

export default App
