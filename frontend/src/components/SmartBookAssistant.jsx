import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { extractBudget, rankSmartCampusBooks } from '../utils/smartBookAi'

const QUICK_PROMPTS = [
  'Programming under ₹300',
  'Exchange ready',
  'Computer Science',
  'Fiction',
  'Available under ₹200',
]

export default function SmartBookAssistant({ books = [] }) {
  const [prompt, setPrompt] = useState('')
  const [activeQuery, setActiveQuery] = useState('')

  const matches = useMemo(
    () => rankSmartCampusBooks(books, activeQuery),
    [books, activeQuery]
  )

  const budgetLimit = useMemo(
    () => extractBudget(activeQuery),
    [activeQuery]
  )

  const handleSearch = (e) => {
    e.preventDefault()
    setActiveQuery(prompt.trim())
  }

  const handleQuickSelect = (text) => {
    setPrompt(text)
    setActiveQuery(text)
  }

  const handleClear = () => {
    setPrompt('')
    setActiveQuery('')
  }

  return (
    <section className="smart-campus-box" id="smart-campus-assistant">
      <div className="smart-campus-header">
        <div>
          <span className="section-eyebrow">SMART CAMPUS MATCH</span>
          <h3>
            Find Books by Topic, Exchange or Budget <span>(₹)</span>
          </h3>
          <p>
            Search your listed BookBridge books by subject, author, condition, exchange readiness, or price limit.
          </p>
        </div>
      </div>

      <form className="smart-campus-form" onSubmit={handleSearch}>
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Try 'Programming under ₹300', 'Exchange ready', or 'DBMS'..."
          aria-label="Smart campus book search"
        />
        <button type="submit" className="primary-btn">
          Smart Match ✦
        </button>
        {(prompt || activeQuery) && (
          <button
            type="button"
            className="smart-clear-btn"
            onClick={handleClear}
          >
            Clear
          </button>
        )}
      </form>

      <div className="smart-campus-prompts">
        {QUICK_PROMPTS.map((item) => (
          <button
            type="button"
            key={item}
            className="smart-prompt-chip"
            onClick={() => handleQuickSelect(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {activeQuery && (
        <div className="smart-campus-results">
          <div className="smart-match-summary">
            <span>
              <strong>{matches.length}</strong> book
              {matches.length === 1 ? '' : 's'} matched for{' '}
              <strong>&quot;{activeQuery}&quot;</strong>
              {budgetLimit !== null ? ` within ₹${budgetLimit}` : ''}
            </span>
          </div>

          {matches.length === 0 ? (
            <p className="smart-empty-note">
              No matching BookBridge books found for &quot;{activeQuery}&quot;. Try another topic or budget.
            </p>
          ) : (
            <div className="book-grid">
              {matches.map((book) => {
                const bookId = book._id || book.id
                return (
                  <Link
                    to={`/book/${bookId}`}
                    className="book-card"
                    key={bookId}
                  >
                    <div className="book-card-content">
                      <span className="book-category-label">
                        {book.category || 'General'}
                      </span>
                      <h4>{book.title}</h4>
                      <p>By {book.author || 'Unknown Author'}</p>
                      <div className="book-card-footer">
                        <strong>₹{Number(book.price ?? 0)}</strong>
                        <span>{book.reasons?.[0] || 'Match'} →</span>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}