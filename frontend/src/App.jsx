import { useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import {
  Routes,
  Route,
  Link,
  NavLink,
  Navigate,
  useNavigate,
} from 'react-router-dom'

import './App.css'
import BookDetails from './BookDetails'
import AddBook from './AddBook'
import AuthPage from './AuthPage'
import RequestsPanel from './RequestsPanel'
import SmartBookAssistant from './components/SmartBookAssistant'

const API_URL = 'https://bookbridge-backend-4w8m.onrender.com/api'
const OPEN_LIBRARY_API = 'https://openlibrary.org/search.json'
const BOOKS_PER_PAGE = 6
const discoveryCache = new Map()

const FALLBACK_CATALOGUE = [
  {
    id: 'fb-prog-1',
    title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
    author: 'Robert C. Martin',
    category: 'Programming',
    publishedDate: '2008',
    pageCount: 464,
    description:
      'Practical principles and patterns for writing readable, maintainable, and clean software.',
    infoLink: 'https://openlibrary.org/',
  },
  {
    id: 'fb-prog-2',
    title: 'You Don’t Know JS Yet: Scope & Closures',
    author: 'Kyle Simpson',
    category: 'Programming',
    publishedDate: '2020',
    pageCount: 143,
    description:
      'Deep dive into JavaScript lexical scope, closures, and how engines execute code.',
    infoLink: 'https://openlibrary.org/',
  },
  {
    id: 'fb-tech-1',
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    category: 'Technology',
    publishedDate: '2017',
    pageCount: 616,
    description:
      'Essential ideas behind reliable, scalable, and maintainable data systems and distributed architectures.',
    infoLink: 'https://openlibrary.org/',
  },
  {
    id: 'fb-ds-1',
    title: 'Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow',
    author: 'Aurélien Géron',
    category: 'Data Science',
    publishedDate: '2022',
    pageCount: 851,
    description:
      'Step-by-step guide to building intelligent systems, neural networks, and data pipelines.',
    infoLink: 'https://openlibrary.org/',
  },
  {
    id: 'fb-growth-1',
    title: 'Atomic Habits',
    author: 'James Clear',
    category: 'Self Improvement',
    publishedDate: '2018',
    pageCount: 320,
    description:
      'Proven framework for building good habits, breaking bad ones, and improving 1% every day.',
    infoLink: 'https://openlibrary.org/',
  },
  {
    id: 'fb-biz-1',
    title: 'The Lean Startup',
    author: 'Eric Ries',
    category: 'Business',
    publishedDate: '2011',
    pageCount: 336,
    description:
      'How modern entrepreneurs use continuous innovation and validated learning to build startups.',
    infoLink: 'https://openlibrary.org/',
  },
  {
    id: 'fb-fic-1',
    title: 'The Alchemist',
    author: 'Paulo Coelho',
    category: 'Fiction',
    publishedDate: '1988',
    pageCount: 208,
    description:
      'A philosophical story about following your dreams, listening to your heart, and finding your destiny.',
    infoLink: 'https://openlibrary.org/',
  },
]

function extractBooks(data) {
  let books = []

  if (Array.isArray(data)) {
    books = data
  } else if (Array.isArray(data?.books)) {
    books = data.books
  } else if (Array.isArray(data?.data)) {
    books = data.data
  } else if (Array.isArray(data?.data?.books)) {
    books = data.data.books
  } else if (Array.isArray(data?.results)) {
    books = data.results
  } else {
    console.error('Unexpected books API response:', data)
    return []
  }

  const uniqueBooks = new Map()

  books.forEach((book, index) => {
    const id = String(book._id || book.id || '')
    if (id) {
      uniqueBooks.set(id, book)
    } else {
      uniqueBooks.set(`unknown-${index}`, book)
    }
  })

  return Array.from(uniqueBooks.values()).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  )
}

function normalizeBookText(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function escapeXml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function getSubjectTheme(title = '', category = '') {
  const t = normalizeBookText(title)
  const c = normalizeBookText(category)

  if (t === 'oops' || t.includes('object oriented')) {
    return {
      tag: 'OOP CONCEPTS',
      badge: 'Classes & Objects',
      start: '#2563eb',
      end: '#1e1b4b',
      accent: '#93c5fd',
      icon: '{ }',
    }
  }
  if (t.includes('machine learning') || t === 'ml') {
    return {
      tag: 'MACHINE LEARNING',
      badge: 'AI & Models',
      start: '#059669',
      end: '#064e3b',
      accent: '#6ee7b7',
      icon: 'ML',
    }
  }
  if (t.includes('neural network') || t.includes('deep learning')) {
    return {
      tag: 'NEURAL NETWORKS',
      badge: 'Deep Learning',
      start: '#7c3aed',
      end: '#2e1065',
      accent: '#ddd6fe',
      icon: 'NN',
    }
  }
  if (
    t.includes('computer network') ||
    t === 'cn' ||
    t.includes('networking')
  ) {
    return {
      tag: 'COMPUTER NETWORKS',
      badge: 'TCP/IP & Routing',
      start: '#0284c7',
      end: '#082f49',
      accent: '#7dd3fc',
      icon: 'NET',
    }
  }
  if (t.includes('multimedia')) {
    return {
      tag: 'MULTIMEDIA TECH',
      badge: 'Audio · Video · Graphics',
      start: '#db2777',
      end: '#500724',
      accent: '#f9a8d4',
      icon: '▶',
    }
  }
  if (t.includes('operating system') || t === 'os') {
    return {
      tag: 'OPERATING SYSTEMS',
      badge: 'Kernel & Memory',
      start: '#d97706',
      end: '#451a03',
      accent: '#fcd34d',
      icon: 'OS',
    }
  }
  if (t.includes('dbms') || t.includes('database') || t.includes('sql')) {
    return {
      tag: 'DATABASE SYSTEMS',
      badge: 'Tables & Queries',
      start: '#0d9488',
      end: '#042f2e',
      accent: '#5eead4',
      icon: 'DB',
    }
  }
  if (
    c.includes('programming') ||
    c.includes('computer science') ||
    t.includes('programming')
  ) {
    return {
      tag: (category || 'PROGRAMMING').toUpperCase(),
      badge: 'Code & Logic',
      start: '#4f46e5',
      end: '#1e1b4b',
      accent: '#a5b4fc',
      icon: '</>',
    }
  }
  if (c.includes('fiction')) {
    return {
      tag: 'FICTION',
      badge: 'Story & Imagination',
      start: '#e11d48',
      end: '#4c0519',
      accent: '#fda4af',
      icon: '✦',
    }
  }
  if (c.includes('science') || c.includes('mathematics')) {
    return {
      tag: (category || 'SCIENCE').toUpperCase(),
      badge: 'Theory & Discovery',
      start: '#0891b2',
      end: '#164e63',
      accent: '#67e8f9',
      icon: '∑',
    }
  }
  if (c.includes('business')) {
    return {
      tag: 'BUSINESS',
      badge: 'Strategy & Growth',
      start: '#b45309',
      end: '#451a03',
      accent: '#fde68a',
      icon: '↗',
    }
  }

  return {
    tag: (category || 'BOOKBRIDGE').toUpperCase(),
    badge: 'Reader Collection',
    start: '#6d28d9',
    end: '#291547',
    accent: '#d8b4fe',
    icon: '📖',
  }
}

function createSubjectCoverDataUrl(title = '', category = '') {
  const theme = getSubjectTheme(title, category)
  const cleanTitle = String(title || 'Untitled Book').trim()
  const words = cleanTitle.split(/\s+/)
  const lines = []
  let current = ''

  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (next.length <= 15) {
      current = next
    } else {
      if (current) lines.push(current)
      current = word.slice(0, 15)
    }
    if (lines.length === 3) break
  }
  if (current && lines.length < 3) {
    lines.push(current)
  }

  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="50%" y="${132 + idx * 24}" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-size="18" font-weight="700">${escapeXml(line)}</text>`
    )
    .join('')

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="310" viewBox="0 0 220 310">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${theme.start}"/>
        <stop offset="100%" stop-color="${theme.end}"/>
      </linearGradient>
    </defs>
    <rect width="220" height="310" rx="14" fill="url(#bg)"/>
    <rect x="12" y="12" width="196" height="286" rx="10" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
    <text x="110" y="44" text-anchor="middle" fill="${theme.accent}" font-family="Arial, sans-serif" font-size="10" font-weight="700" letter-spacing="1.2">${escapeXml(theme.tag)}</text>
    <circle cx="110" cy="82" r="24" fill="rgba(255,255,255,0.14)"/>
    <text x="110" y="88" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-size="15" font-weight="800">${escapeXml(theme.icon)}</text>
    ${titleSvg}
    <text x="110" y="274" text-anchor="middle" fill="${theme.accent}" font-family="Arial, sans-serif" font-size="11" font-weight="600">${escapeXml(theme.badge)}</text>
  </svg>`

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

function getFallbackBooks(searchTerm) {
  const norm = normalizeBookText(searchTerm)
  const matched = FALLBACK_CATALOGUE.filter((book) =>
    normalizeBookText(
      `${book.title} ${book.author} ${book.category} ${book.description}`
    ).includes(norm)
  )
  const source = matched.length > 0 ? matched : FALLBACK_CATALOGUE
  return source.map((item) => ({
    ...item,
    image: createSubjectCoverDataUrl(item.title, item.category),
  }))
}

function ProtectedRoute({ user, authChecking, children }) {
  if (authChecking) {
    return <div className="loading-message">Checking your account...</div>
  }

  return user ? children : <Navigate to="/login" replace />
}

function BookCover({ book }) {
  const savedCover = String(book?.coverImage || '').trim()
  const normalizedSavedCover = savedCover
    ? savedCover.replace(/^http:\/\//i, 'https://')
    : ''

  const title = String(book?.title || '').trim()
  const category = String(book?.category || '').trim()

  const subjectCover = createSubjectCoverDataUrl(title, category)
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    setImageFailed(false)
  }, [normalizedSavedCover, title, category])

  const currentImage =
    !imageFailed && normalizedSavedCover ? normalizedSavedCover : subjectCover

  return (
    <div className="book-cover">
      <img
        src={currentImage}
        alt={`${title || 'Book'} cover`}
        loading="lazy"
        onError={() => setImageFailed(true)}
      />
    </div>
  )
}

function BookPriceActions({ book, price }) {
  const navigate = useNavigate()
  const bookPrice = book?.price ?? price ?? 0
  const bookId = book?._id || book?.id

  const openBook = (event) => {
    event.preventDefault()
    event.stopPropagation()

    if (bookId) {
      navigate(`/book/${bookId}`)
    }
  }

  return (
    <div className="book-card-footer">
      <strong>₹{bookPrice}</strong>

      <button
        type="button"
        className="view-book-btn"
        onClick={openBook}
        disabled={!bookId}
      >
        View Book <span>→</span>
      </button>
    </div>
  )
}

function DashboardPage({ user, books, favoriteIds, loading, onBookUpdated }) {
  const navigate = useNavigate()

  const safeBooks = Array.isArray(books) ? books : []
  const safeFavoriteIds = Array.isArray(favoriteIds) ? favoriteIds : []

  const myBooks = safeBooks.filter(
    (book) =>
      String(book.ownerId?._id || book.ownerId) ===
      String(user?._id || user?.id)
  )

  const profileName = user?.name || 'BookBridge Member'
  const profileEmail = user?.email || 'Email not available'

  return (
    <section className="dashboard-section">
      <div className="dashboard-container">
        <div className="dashboard-heading">
          <div>
            <p className="dashboard-eyebrow">YOUR PERSONAL SPACE</p>
            <h1>Welcome back, {profileName}! 👋</h1>
            <p>Manage your books and explore your reading journey.</p>
          </div>
        </div>

        <div className="profile-section">
          <div className="profile-header">
            <div className="profile-avatar">
              {profileName.charAt(0).toUpperCase()}
            </div>

            <div className="profile-intro">
              <h2>{profileName}</h2>
              <p>BookBridge Member</p>
            </div>

            <div className="profile-status">
              <span className="status-dot"></span>
              Active Account
            </div>
          </div>

          <div className="profile-details">
            <div className="profile-detail-item">
              <div className="profile-detail-icon">👤</div>
              <div>
                <span>Full Name</span>
                <strong>{profileName}</strong>
              </div>
            </div>

            <div className="profile-detail-item">
              <div className="profile-detail-icon">✉️</div>
              <div>
                <span>Registered Email</span>
                <strong>{profileEmail}</strong>
              </div>
            </div>

            <div className="profile-detail-item">
              <div className="profile-detail-icon">🛡️</div>
              <div>
                <span>Account Status</span>
                <strong>Active</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="dashboard-stats">
          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon">📚</div>
            <div>
              <h3>{myBooks.length}</h3>
              <p>Books Listed</p>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon">❤️</div>
            <div>
              <h3>{safeFavoriteIds.length}</h3>
              <p>Wishlist Books</p>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon">⭐</div>
            <div>
              <h3>Active</h3>
              <p>Membership</p>
            </div>
          </div>
        </div>

        <div className="dashboard-actions">
          <button
            type="button"
            className="dashboard-action-btn"
            onClick={() => navigate('/add-book')}
          >
            <span>➕</span> Add New Book
          </button>

          <button
            type="button"
            className="dashboard-action-btn"
            onClick={() => navigate('/wishlist')}
          >
            <span>❤️</span> My Wishlist
          </button>

          <button
            type="button"
            className="dashboard-action-btn"
            onClick={() => navigate('/')}
          >
            <span>🔍</span> Explore Books
          </button>
        </div>

        <RequestsPanel onBookUpdated={onBookUpdated} />

        <div className="dashboard-books">
          <div className="section-heading">
            <div>
              <h2>My Listed Books</h2>
              <p>Books you have shared with the community.</p>
            </div>

            <Link to="/add-book" className="view-all-link">
              + Add Book
            </Link>
          </div>

          {loading ? (
            <p className="loading-message">Loading your books...</p>
          ) : myBooks.length === 0 ? (
            <div className="empty-state">
              <span>📖</span>
              <h3>No books listed yet</h3>
              <p>Start sharing books with the BookBridge community.</p>

              <Link to="/add-book" className="primary-btn">
                Add Your First Book
              </Link>
            </div>
          ) : (
            <div className="book-grid">
              {myBooks.map((book) => (
                <Link
                  to={`/book/${book._id || book.id}`}
                  className="book-card dashboard-book-card"
                  key={book._id || book.id}
                >
                  <div className="book-card-cover">
                    <BookCover book={book} />
                  </div>

                  <div className="book-card-content">
                    <h3>{book.title}</h3>
                    <p>{book.author}</p>
                    <BookPriceActions book={book} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function BookDiscovery() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const [totalItems, setTotalItems] = useState(0)

  const suggestions = [
    { label: '💻 Programming', value: 'Programming' },
    { label: '🚀 Self Growth', value: 'Self Improvement' },
    { label: '📖 Fiction', value: 'Fiction' },
    { label: '🧠 Technology', value: 'Technology' },
    { label: '📊 Data Science', value: 'Data Science' },
    { label: '💼 Business', value: 'Business' },
  ]

  const searchBooks = async (searchTerm = query) => {
    if (loading) return

    const trimmedQuery = String(searchTerm || '').trim()

    if (!trimmedQuery) {
      setError('Please enter a book name, author or topic to search.')
      setResults([])
      setSearched(false)
      return
    }

    const cacheKey = trimmedQuery.toLowerCase()
    const cachedResult = discoveryCache.get(cacheKey)

    setQuery(searchTerm)
    setSearched(true)
    setError('')

    if (cachedResult) {
      setResults(cachedResult.items)
      setTotalItems(cachedResult.totalItems)
      return
    }

    setLoading(true)
    setResults([])
    setTotalItems(0)

    try {
      const response = await axios.get(OPEN_LIBRARY_API, {
        params: {
          q: trimmedQuery,
          limit: 12,
        },
        timeout: 12000,
      })

      const docs = Array.isArray(response.data?.docs) ? response.data.docs : []
      const total = Number(response.data?.numFound) || docs.length

      const mapped = docs.slice(0, 12).map((doc, idx) => {
        const title = doc.title || 'Untitled Book'
        const author =
          Array.isArray(doc.author_name) && doc.author_name.length > 0
            ? doc.author_name.slice(0, 2).join(', ')
            : 'Author unavailable'
        const category =
          Array.isArray(doc.subject) && doc.subject.length > 0
            ? doc.subject[0]
            : trimmedQuery
        const coverUrl = doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : createSubjectCoverDataUrl(title, category)

        return {
          id: doc.key || `ol-${idx}-${title}`,
          title,
          author,
          category,
          publishedDate: doc.first_publish_year
            ? String(doc.first_publish_year)
            : '',
          pageCount: doc.number_of_pages_median || null,
          description: `Discover "${title}" by ${author} on BookBridge reading catalogue.`,
          infoLink: doc.key
            ? `https://openlibrary.org${doc.key}`
            : 'https://openlibrary.org/',
          image: coverUrl,
          fallbackImage: createSubjectCoverDataUrl(title, category),
        }
      })

      const finalItems =
        mapped.length > 0 ? mapped : getFallbackBooks(trimmedQuery)
      const finalTotal = mapped.length > 0 ? total : finalItems.length

      discoveryCache.set(cacheKey, {
        items: finalItems,
        totalItems: finalTotal,
      })

      if (discoveryCache.size > 30) {
        const oldestKey = discoveryCache.keys().next().value
        discoveryCache.delete(oldestKey)
      }

      setResults(finalItems)
      setTotalItems(finalTotal)
    } catch {
      const fallback = getFallbackBooks(trimmedQuery)
      setResults(fallback)
      setTotalItems(fallback.length)
      setError('')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    searchBooks()
  }

  return (
    <section className="smart-assistant-section" id="reading-assistant">
      <div className="ai-background-glow ai-glow-one"></div>
      <div className="ai-background-glow ai-glow-two"></div>

      <div className="smart-assistant-container">
        <div
          className="ai-visual astra-ai-hub"
          onClick={() => searchBooks(query || 'Programming')}
          title="Click to discover with Astra AI"
        >
          <div className="astra-ring astra-ring-outer">
            <span className="astra-node astra-node-book">📚</span>
            <span className="astra-node astra-node-sparkle">✨</span>
            <span className="astra-node astra-node-heart">💜</span>
          </div>

          <div className="astra-ring astra-ring-inner"></div>

          <div className="astra-core-star">
            <span>✦</span>
          </div>
        </div>

        <div className="ai-content">
          <div className="ai-status-badge">
            <span className="ai-status-dot"></span>
            AI POWERED BOOK DISCOVERY
          </div>

          <h2>
            Meet Your Personal
            <span> Reading Assistant.</span>
          </h2>

          <p className="ai-description">
            Search thousands of books by title, author or topic.
            Explore new ideas and discover your next favourite read.
          </p>

          <div className="ai-suggestion-label">
            WHAT WOULD YOU LOVE TO READ?
          </div>

          <div className="ai-suggestions">
            {suggestions.map((item) => (
              <button
                type="button"
                key={item.value}
                onClick={() => searchBooks(item.value)}
                disabled={loading}
              >
                {item.label}
              </button>
            ))}
          </div>

          <form className="ai-search-form" onSubmit={handleSubmit}>
            <span className="ai-prompt-icon">✦</span>

            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search books, authors or topics..."
              aria-label="Search books, authors or topics"
            />

            <button
              type="submit"
              className="ai-search-button"
              disabled={loading}
              aria-label="Search books"
            >
              {loading ? '...' : '⌕'}
            </button>
          </form>

          <div className="ai-coming-soon">
            <span>✨</span>
            Discover books from the open reading catalogue.
          </div>
        </div>
      </div>

      {loading && (
        <div className="discovery-status">
          <span className="discovery-spinner"></span>
          <p>Discovering books for you...</p>
        </div>
      )}

      {error && !loading && (
        <div className="discovery-error">{error}</div>
      )}

      {searched && !loading && results.length > 0 && (
        <div className="discovery-results">
          <div className="discovery-results-heading">
            <div>
              <h3>Discover Books 📚</h3>
              <p>
                Showing {results.length} results for &quot;{query}&quot;
              </p>
            </div>

            <span>{totalItems.toLocaleString()} books found</span>
          </div>

          <div className="discovery-grid">
            {results.map((item) => (
              <article className="discovery-book-card" key={item.id}>
                <div className="discovery-book-cover">
                  <img
                    src={item.image}
                    alt={item.title || 'Book cover'}
                    loading="lazy"
                    onError={(e) => {
                      if (
                        item.fallbackImage &&
                        e.currentTarget.src !== item.fallbackImage
                      ) {
                        e.currentTarget.src = item.fallbackImage
                      }
                    }}
                  />
                </div>

                <div className="discovery-book-info">
                  <h4>{item.title}</h4>
                  <p className="discovery-author">By {item.author}</p>

                  {item.category && (
                    <span className="discovery-category">
                      {item.category}
                    </span>
                  )}

                  <p className="discovery-description">{item.description}</p>

                  <div className="discovery-book-meta">
                    {item.publishedDate && (
                      <span>📅 {item.publishedDate}</span>
                    )}

                    {item.pageCount && (
                      <span>📖 {item.pageCount} pages</span>
                    )}
                  </div>

                  <a
                    href={item.infoLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="discovery-view-btn"
                  >
                    View Book <span>↗</span>
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function HomePage({
  books,
  user,
  favoriteIds,
  onToggleFavorite,
}) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState('newest')
  const [currentPage, setCurrentPage] = useState(1)

  const categories = [
    'All',
    'Programming',
    'Computer Science',
    'Fiction',
    'Science',
    'Mathematics',
    'Business',
    'Other',
  ]

  const safeBooks = Array.isArray(books) ? books : []

  const filteredBooks = safeBooks.filter((book) => {
    const searchText = normalizeBookText(
      `${book.title || ''} ${book.author || ''}`
    )

    const matchesSearch = searchText.includes(normalizeBookText(search))
    const matchesCategory = category === 'All' || book.category === category
    const matchesPrice =
      maxPrice === '' || Number(book.price) <= Number(maxPrice)

    return matchesSearch && matchesCategory && matchesPrice
  })

  const sortedBooks = [...filteredBooks].sort((a, b) => {
    if (sort === 'low') {
      return Number(a.price || 0) - Number(b.price || 0)
    }

    if (sort === 'high') {
      return Number(b.price || 0) - Number(a.price || 0)
    }

    return (
      new Date(b.createdAt || 0).getTime() -
      new Date(a.createdAt || 0).getTime()
    )
  })

  const totalPages = Math.ceil(sortedBooks.length / BOOKS_PER_PAGE)
  const startIndex = (currentPage - 1) * BOOKS_PER_PAGE
  const currentBooks = sortedBooks.slice(
    startIndex,
    startIndex + BOOKS_PER_PAGE
  )

  useEffect(() => {
    setCurrentPage(1)
  }, [search, category, maxPrice, sort])

  return (
    <main className="home-page">
      <section className="hero-section">
        <div className="hero-inner">
          <div className="hero-content">
            <span className="hero-badge">
              ✨ YOUR DIGITAL BOOK COMMUNITY
            </span>

            <h1>
              Every Book Has a
              <span> New Story.</span>
              <br />
              Find Yours Here.
            </h1>

            <p>
              Discover amazing books, share your collection,
              and connect with readers who love books just like you.
            </p>

            <div className="hero-buttons">
              <Link to="/add-book" className="hero-primary-btn">
                + Share a Book
              </Link>

              <a href="#explore-books" className="hero-secondary-btn">
                Explore Books →
              </a>
            </div>

            <div className="hero-stats">
              <div className="hero-stat-item">
                <strong>{safeBooks.length}+</strong>
                <span>Books Listed</span>
              </div>

              <div className="hero-stat-item">
                <strong>100%</strong>
                <span>Reader Community</span>
              </div>

              <div className="hero-stat-item">
                <strong>∞</strong>
                <span>Stories to Explore</span>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-visual-glow"></div>

            <div className="hero-book hero-book-one">
              <span>📘</span>
              <strong>LEARN</strong>
            </div>

            <div className="hero-book hero-book-two">
              <span>📕</span>
              <strong>EXPLORE</strong>
            </div>

            <div className="hero-book hero-book-three">
              <span>📗</span>
              <strong>GROW</strong>
            </div>

            <div className="hero-floating-star star-one">✦</div>
            <div className="hero-floating-star star-two">✧</div>
            <div className="hero-floating-star star-three">✦</div>
          </div>
        </div>
      </section>

      <section className="explore-section" id="explore-books">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">FIND YOUR NEXT READ</span>
            <h2>
              Explore <span>Books</span>
            </h2>
            <p>Browse the collection and find something interesting.</p>
          </div>

          <Link to="/add-book" className="add-book-heading-btn">
            + Add Book
          </Link>
        </div>

        <div className="book-filter-panel">
          <div className="book-search-box">
            <span className="search-icon">⌕</span>

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by book title or author..."
              aria-label="Search books"
            />

            {search && (
              <button
                type="button"
                className="clear-search-btn"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="filter-controls">
            <div className="filter-group">
              <label htmlFor="category-filter">Category</label>
              <select
                id="category-filter"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label htmlFor="price-filter">Maximum Price (₹)</label>
              <input
                id="price-filter"
                type="number"
                min="0"
                value={maxPrice}
                onChange={(event) => setMaxPrice(event.target.value)}
                placeholder="Any price"
              />
            </div>

            <div className="filter-group">
              <label htmlFor="sort-filter">Sort By</label>
              <select
                id="sort-filter"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option value="newest">Newest First</option>
                <option value="low">Price: Low to High</option>
                <option value="high">Price: High to Low</option>
              </select>
            </div>
          </div>

          <div className="filter-bottom">
            <span>
              Showing <strong>{sortedBooks.length}</strong> books
            </span>

            <button
              type="button"
              className="reset-filters-btn"
              onClick={() => {
                setSearch('')
                setCategory('All')
                setMaxPrice('')
                setSort('newest')
              }}
            >
              Reset Filters ↺
            </button>
          </div>
        </div>

        {currentBooks.length > 0 ? (
          <>
            <div className="books-grid">
              {currentBooks.map((book) => {
                const bookId = String(book._id || book.id)
                const isFavorite =
                  Array.isArray(favoriteIds) && favoriteIds.includes(bookId)

                return (
                  <article className="book-card" key={bookId}>
                    <div className="book-card-cover">
                      <BookCover book={book} />
                    </div>

                    <button
                      type="button"
                      className={`book-wishlist-btn ${
                        isFavorite ? 'active' : ''
                      }`}
                      onClick={() => onToggleFavorite(bookId, user)}
                      aria-label={
                        isFavorite
                          ? 'Remove from wishlist'
                          : 'Add to wishlist'
                      }
                      title={
                        isFavorite
                          ? 'Remove from wishlist'
                          : 'Add to wishlist'
                      }
                    >
                      {isFavorite ? '♥' : '♡'}
                    </button>

                    <div className="book-card-content">
                      <div className="book-card-meta-row">
                        <span className="book-category-label">
                          {book.category || 'General'}
                        </span>

                        {book.condition && (
                          <span className="book-condition-badge">
                            {book.condition}
                          </span>
                        )}
                      </div>

                      <h3>{book.title || 'Untitled Book'}</h3>

                      <p className="book-author">
                        By {book.author || 'Unknown Author'}
                      </p>

                      {book.averageRating > 0 && (
                        <div className="book-rating">
                          <span>★</span>
                          {Number(book.averageRating).toFixed(1)}
                          <small>({book.totalReviews || 0} reviews)</small>
                        </div>
                      )}

                      <BookPriceActions book={book} />
                    </div>
                  </article>
                )
              })}
            </div>

            {totalPages > 1 && (
              <div className="pagination">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => page - 1)}
                >
                  ← Previous
                </button>

                <div className="pagination-pages">
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                    (page) => (
                      <button
                        type="button"
                        key={page}
                        className={currentPage === page ? 'active' : ''}
                        onClick={() => setCurrentPage(page)}
                      >
                        {page}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((page) => page + 1)}
                >
                  Next →
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="empty-books-state">
            <div className="empty-books-icon">📚</div>
            <h3>No Books Found</h3>
            <p>
              We couldn&apos;t find books matching your search. Try changing
              your filters.
            </p>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                setSearch('')
                setCategory('All')
                setMaxPrice('')
                setSort('newest')
              }}
            >
              Clear All Filters
            </button>
          </div>
        )}
      </section>

      <SmartBookAssistant books={safeBooks} />
      <BookDiscovery />
    </main>
  )
}

function WishlistPage({ books, favoriteIds, onToggleFavorite }) {
  const safeBooks = Array.isArray(books) ? books : []
  const safeFavoriteIds = Array.isArray(favoriteIds) ? favoriteIds : []

  const favoriteBooks = safeBooks.filter((book) =>
    safeFavoriteIds.includes(String(book._id || book.id))
  )

  return (
    <section className="wishlist-section">
      <div className="section-heading">
        <div>
          <h2>My Wishlist ❤️</h2>
          <p>Your saved books in one place.</p>
        </div>
      </div>

      {favoriteBooks.length === 0 ? (
        <div className="empty-state">
          <span>🤍</span>
          <h3>Your wishlist is empty</h3>
          <p>Explore books and save the ones you love.</p>

          <Link to="/" className="primary-btn">
            Explore Books
          </Link>
        </div>
      ) : (
        <div className="book-grid">
          {favoriteBooks.map((book) => {
            const bookId = String(book._id || book.id)

            return (
              <div className="book-card" key={bookId}>
                <Link to={`/book/${bookId}`} className="book-card-link">
                  <div className="book-card-cover">
                    <BookCover book={book} />
                  </div>

                  <div className="book-card-content">
                    <h3>{book.title}</h3>
                    <p>By {book.author}</p>
                    <BookPriceActions book={book} />
                  </div>
                </Link>

                <button
                  type="button"
                  className="wishlist-btn active"
                  onClick={() => onToggleFavorite(bookId)}
                  aria-label="Remove from wishlist"
                >
                  ❤️
                </button>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function App() {
  const navigate = useNavigate()
  const [books, setBooks] = useState([])
  const [user, setUser] = useState(null)
  const [favoriteIds, setFavoriteIds] = useState([])
  const [loading, setLoading] = useState(true)
  const [authChecking, setAuthChecking] = useState(true)

  const fetchBooks = useCallback(async () => {
    setLoading(true)
    try {
      const response = await axios.get(`${API_URL}/books`)
      setBooks(extractBooks(response.data))
    } catch (error) {
      console.error('Error fetching books:', error)
      setBooks([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchBooks()

    const savedUser = localStorage.getItem('bookbridge_user')
    const savedFavorites = localStorage.getItem('bookbridge_favorites')

    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser))
      } catch {
        localStorage.removeItem('bookbridge_user')
      }
    }

    if (savedFavorites) {
      try {
        const parsed = JSON.parse(savedFavorites)
        if (Array.isArray(parsed)) {
          setFavoriteIds(parsed.map(String))
        }
      } catch {
        localStorage.removeItem('bookbridge_favorites')
      }
    }

    setAuthChecking(false)
  }, [fetchBooks])

  const handleToggleFavorite = useCallback((bookId) => {
    const id = String(bookId)
    setFavoriteIds((prev) => {
      const exists = prev.includes(id)
      const updated = exists
        ? prev.filter((item) => item !== id)
        : [...prev, id]
      localStorage.setItem('bookbridge_favorites', JSON.stringify(updated))
      return updated
    })
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('bookbridge_user')
    localStorage.removeItem('bookbridge_token')
    setUser(null)
    navigate('/login')
  }

  const userName = user?.name || 'Member'

  return (
    <div className="app">
      <header className="navbar">
        <Link to="/" className="navbar-logo">
          <span>📚</span>
          BookBridge
        </Link>

        <nav className="navbar-links">
          <NavLink to="/" end>
            <span>🏠</span> Home
          </NavLink>
          <NavLink to="/add-book">
            <span>➕</span> Add Book
          </NavLink>
          <NavLink to="/dashboard">
            <span>📊</span> Dashboard
          </NavLink>
          <NavLink to="/wishlist">
            <span>❤️</span> Wishlist
          </NavLink>
        </nav>

        <div className="navbar-auth">
          {user ? (
            <>
              <div className="navbar-user">
                <span className="user-avatar">
                  {userName.charAt(0).toUpperCase()}
                </span>
                <span>{userName}</span>
              </div>

              <button
                type="button"
                className="logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="login-btn">
                Login
              </Link>
              <Link to="/signup" className="signup-btn">
                Sign Up
              </Link>
            </>
          )}
        </div>
      </header>

      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              books={books}
              user={user}
              favoriteIds={favoriteIds}
              onToggleFavorite={handleToggleFavorite}
            />
          }
        />

        <Route
          path="/book/:id"
          element={
            <BookDetails
              books={books}
              user={user}
              onBookUpdated={fetchBooks}
              onBookDeleted={fetchBooks}
            />
          }
        />

        <Route
          path="/add-book"
          element={
            <ProtectedRoute user={user} authChecking={authChecking}>
              <AddBook user={user} onBookAdded={fetchBooks} />
            </ProtectedRoute>
          }
        />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute user={user} authChecking={authChecking}>
              <DashboardPage
                user={user}
                books={books}
                favoriteIds={favoriteIds}
                loading={loading}
                onBookUpdated={fetchBooks}
              />
            </ProtectedRoute>
          }
        />

        <Route
          path="/wishlist"
          element={
            <ProtectedRoute user={user} authChecking={authChecking}>
              <WishlistPage
                books={books}
                favoriteIds={favoriteIds}
                onToggleFavorite={handleToggleFavorite}
              />
            </ProtectedRoute>
          }
        />

        <Route
          path="/login"
          element={<AuthPage mode="login" onAuthSuccess={setUser} />}
        />

        <Route
          path="/signup"
          element={<AuthPage mode="signup" onAuthSuccess={setUser} />}
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default App