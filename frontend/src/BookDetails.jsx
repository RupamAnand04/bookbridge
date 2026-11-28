import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'

const API_URL = 'https://bookbridge-backend-4w8m.onrender.com/api'

const CONDITION_GUIDES = {
  New: 'Unread / brand-new copy with crisp pages and intact binding.',
  'Like New': 'Gently read with minimal wear, clean pages, and no markings.',
  Good: 'Normal reading wear; all pages intact and readable.',
  Used: 'Visible shelf or study wear; suitable for budget campus reading.',
}

function getAuthToken() {
  return (
    localStorage.getItem('bookbridge_token') ||
    localStorage.getItem('bookbridge-token') ||
    ''
  )
}

function getUserIdFromToken(token = '') {
  try {
    if (!token) return ''
    const payloadPart = token.split('.')[1]
    if (!payloadPart) return ''
    const decoded = JSON.parse(atob(payloadPart))
    return String(decoded.userId || decoded.id || decoded._id || '')
  } catch {
    return ''
  }
}

function extractSingleBook(payload) {
  if (!payload) return null
  if (payload.book && typeof payload.book === 'object') return payload.book
  if (
    payload.data &&
    !Array.isArray(payload.data) &&
    typeof payload.data === 'object'
  ) {
    return payload.data.book || payload.data
  }
  if (payload._id || payload.id) return payload
  return null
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

export default function BookDetails({ books = [], user = null, onBookUpdated }) {
  const { id } = useParams()
  const navigate = useNavigate()

  const propBook = useMemo(
    () =>
      Array.isArray(books)
        ? books.find((item) => String(item._id || item.id) === String(id))
        : null,
    [books, id]
  )

  const [fetchedBook, setFetchedBook] = useState(null)
  const [bookLoading, setBookLoading] = useState(
    !propBook && (!Array.isArray(books) || books.length === 0)
  )

  const [isEditing, setIsEditing] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)

  const [requestData, setRequestData] = useState({
    type: 'BUY',
    offeredBookId: '',
    note: '',
  })
  const [requestLoading, setRequestLoading] = useState(false)
  const [requestMessage, setRequestMessage] = useState('')
  const [requestStatusType, setRequestStatusType] = useState('info')
  const [submittedRequest, setSubmittedRequest] = useState(null)

  const [reviews, setReviews] = useState([])
  const [averageRating, setAverageRating] = useState(0)
  const [totalReviews, setTotalReviews] = useState(0)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewMessage, setReviewMessage] = useState('')

  const [reviewData, setReviewData] = useState({
    reviewerName: user?.name || '',
    rating: 5,
    comment: '',
  })

  const [formData, setFormData] = useState({
    title: '',
    author: '',
    price: '',
    coverImage: '',
    category: 'Other',
    condition: 'Good',
  })

  useEffect(() => {
    if (user?.name) {
      setReviewData((prev) =>
        prev.reviewerName ? prev : { ...prev, reviewerName: user.name }
      )
    }
  }, [user])

  const book = propBook || fetchedBook
  const displayCoverImage =
    String(book?.coverImage || '').trim() ||
    (book ? createSubjectCoverDataUrl(book.title, book.category) : '')

  const token = getAuthToken()
  const isLoggedIn = Boolean(user || token)
  const currentUserId = String(
    user?._id || user?.id || getUserIdFromToken(token) || ''
  )
  const bookOwnerId = String(book?.ownerId?._id || book?.ownerId || '')
  const isOwnBook = Boolean(
    isLoggedIn && currentUserId && bookOwnerId && currentUserId === bookOwnerId
  )
  const canManageBook = isOwnBook

  const availabilityStatus = String(book?.status || 'AVAILABLE').toUpperCase()
  const isUnavailable = ['SOLD', 'EXCHANGED'].includes(availabilityStatus)
  const isRequestLocked = isOwnBook || isUnavailable || Boolean(submittedRequest)
  const conditionLabel = book?.condition || 'Good'
  const conditionDescription =
    CONDITION_GUIDES[conditionLabel] || CONDITION_GUIDES.Good

  const myExchangeableBooks = useMemo(() => {
    if (!Array.isArray(books) || !currentUserId) return []
    return books.filter((item) => {
      const itemId = String(item._id || item.id || '')
      const owner = String(item.ownerId?._id || item.ownerId || '')
      const itemStatus = String(item.status || 'AVAILABLE').toUpperCase()
      return (
        itemId &&
        itemId !== String(id) &&
        owner === currentUserId &&
        !['SOLD', 'EXCHANGED'].includes(itemStatus)
      )
    })
  }, [books, currentUserId, id])

  useEffect(() => {
    setSubmittedRequest(null)
    setRequestMessage('')
    setCopiedLink(false)
  }, [id])

  useEffect(() => {
    if (!id) {
      setBookLoading(false)
      return
    }

    if (propBook) {
      setFetchedBook(propBook)
      setBookLoading(false)
      return
    }

    if (Array.isArray(books) && books.length > 0) {
      setBookLoading(false)
    }

    let cancelled = false

    async function loadSingleBook() {
      if (!Array.isArray(books) || books.length === 0) {
        setBookLoading(true)
      }

      try {
        const response = await axios.get(`${API_URL}/books/${id}`)
        const singleBook = extractSingleBook(response.data)
        if (!cancelled) {
          setFetchedBook(singleBook)
        }
      } catch (error) {
        if (!cancelled) {
          setFetchedBook(null)
        }
        if (error.response?.status !== 404) {
          console.error('Error fetching book details:', error)
        }
      } finally {
        if (!cancelled) {
          setBookLoading(false)
        }
      }
    }

    loadSingleBook()

    return () => {
      cancelled = true
    }
  }, [id, propBook, books])

  const fetchReviews = useCallback(async () => {
    if (!id) return

    try {
      const response = await axios.get(`${API_URL}/books/${id}/reviews`)

      const fetchedReviews = Array.isArray(response.data?.reviews)
        ? response.data.reviews
        : []

      setReviews(fetchedReviews)
      setAverageRating(Number(response.data?.averageRating) || 0)
      setTotalReviews(
        typeof response.data?.totalReviews === 'number'
          ? response.data.totalReviews
          : fetchedReviews.length
      )
    } catch (error) {
      console.error('Error fetching reviews:', error)
    }
  }, [id])

  const bookKey = book?._id || book?.id

  useEffect(() => {
    if (bookKey) {
      fetchReviews()
    }
  }, [bookKey, fetchReviews])

  async function handleCopyBookLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      setMessage('Could not copy link automatically.')
    }
  }

  if (bookLoading) {
    return (
      <main className="details-page">
        <p className="loading-message">Loading book details...</p>
      </main>
    )
  }

  if (!book) {
    return (
      <main className="details-page">
        <h1>Book not found</h1>
        <p>This book may not be available right now.</p>

        <Link to="/" className="primary-btn">
          Back to Books
        </Link>
      </main>
    )
  }

  function handleEditClick() {
    if (!isOwnBook) {
      setMessage('Only the owner of this book can edit it.')
      return
    }

    const activeCover =
      String(book.coverImage || '').trim() ||
      createSubjectCoverDataUrl(book.title, book.category)

    setFormData({
      title: book.title || '',
      author: book.author || '',
      price: book.price ?? '',
      coverImage: activeCover,
      category: book.category || 'Other',
      condition: book.condition || 'Good',
    })

    setMessage('')
    setIsEditing(true)
  }

  function handleChange(event) {
    const { name, value } = event.target

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }))
  }

  function handleRequestChange(event) {
    const { name, value } = event.target

    setRequestData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  async function handleBookRequestSubmit(event) {
    event.preventDefault()
    setRequestMessage('')

    const authToken = getAuthToken()
    if (!authToken) {
      alert('Please login first to send a book request.')
      navigate('/login')
      return
    }

    if (isOwnBook) {
      setRequestStatusType('warning')
      setRequestMessage(
        'This is your own listed book — you cannot buy, borrow, or exchange it yourself.'
      )
      return
    }

    if (submittedRequest) {
      setRequestStatusType('success')
      setRequestMessage(
        'You have already sent a request for this book. Track it in your Dashboard.'
      )
      return
    }

    if (requestData.type === 'EXCHANGE' && !requestData.offeredBookId) {
      setRequestStatusType('warning')
      setRequestMessage('Please select one of your books to offer in exchange.')
      return
    }

    try {
      setRequestLoading(true)

      const response = await axios.post(
        `${API_URL}/books/${id}/requests`,
        {
          type: requestData.type,
          offeredBookId:
            requestData.type === 'EXCHANGE' ? requestData.offeredBookId : null,
          note: requestData.note.trim(),
        },
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      )

      setSubmittedRequest(
        response.data?.request || { status: 'PENDING', type: requestData.type }
      )
      setRequestData({
        type: 'BUY',
        offeredBookId: '',
        note: '',
      })
      setRequestStatusType('success')
      setRequestMessage(
        response.data?.message || 'Book request sent successfully!'
      )
    } catch (error) {
      console.error('Error sending book request:', error)
      setRequestStatusType('warning')
      setRequestMessage(
        error.response?.data?.message ||
          'Could not send request. Please try again.'
      )
    } finally {
      setRequestLoading(false)
    }
  }

  function handleReviewChange(event) {
    const { name, value } = event.target

    setReviewData((previousData) => ({
      ...previousData,
      [name]: value,
    }))
  }

  async function handleReviewSubmit(event) {
    event.preventDefault()
    setReviewMessage('')

    if (!reviewData.reviewerName.trim() || !reviewData.comment.trim()) {
      setReviewMessage('Please fill in all review details.')
      return
    }

    try {
      setReviewLoading(true)

      await axios.post(`${API_URL}/books/${id}/reviews`, {
        reviewerName: reviewData.reviewerName.trim(),
        rating: Number(reviewData.rating),
        comment: reviewData.comment.trim(),
      })

      setReviewData({
        reviewerName: user?.name || '',
        rating: 5,
        comment: '',
      })

      setReviewMessage('Your review has been submitted successfully!')

      await fetchReviews()
    } catch (error) {
      console.error('Error submitting review:', error)

      setReviewMessage(
        error.response?.data?.message ||
          'Could not submit review. Please try again.'
      )
    } finally {
      setReviewLoading(false)
    }
  }

  async function handleUpdate(event) {
    event.preventDefault()
    setMessage('')

    const authToken = getAuthToken()

    if (!authToken) {
      alert('Please login first to update this book.')
      navigate('/login')
      return
    }

    if (!isOwnBook) {
      setMessage('Only the book owner can update this book.')
      return
    }

    if (
      !formData.title.trim() ||
      !formData.author.trim() ||
      formData.price === '' ||
      !Number.isFinite(Number(formData.price)) ||
      Number(formData.price) < 0
    ) {
      setMessage('Please enter valid book details.')
      return
    }

    try {
      setLoading(true)

      await axios.put(
        `${API_URL}/books/${id}`,
        {
          title: formData.title.trim(),
          author: formData.author.trim(),
          price: Number(formData.price),
          coverImage: formData.coverImage.trim(),
          category: formData.category,
          condition: formData.condition,
        },
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      )

      if (typeof onBookUpdated === 'function') {
        await onBookUpdated()
      }

      setIsEditing(false)
      navigate('/')
    } catch (error) {
      console.error('Error updating book:', error)

      if (error.response?.status === 401) {
        localStorage.removeItem('bookbridge_token')
        localStorage.removeItem('bookbridge-token')
        alert('Your session has expired. Please login again.')
        navigate('/login')
        return
      }

      setMessage(
        error.response?.data?.message ||
          'Could not update book. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    const authToken = getAuthToken()

    if (!authToken) {
      alert('Please login first to delete a book.')
      navigate('/login')
      return
    }

    if (!isOwnBook) {
      setMessage('Only the book owner can delete this book.')
      return
    }

    const confirmed = window.confirm(
      'Are you sure you want to delete this book?'
    )

    if (!confirmed) return

    try {
      setLoading(true)
      setMessage('')

      await axios.delete(`${API_URL}/books/${id}`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })

      if (typeof onBookUpdated === 'function') {
        await onBookUpdated()
      }

      navigate('/')
    } catch (error) {
      console.error('Error deleting book:', error)

      if (error.response?.status === 401) {
        localStorage.removeItem('bookbridge_token')
        localStorage.removeItem('bookbridge-token')
        alert('Your session has expired. Please login again.')
        navigate('/login')
        return
      }

      setMessage(
        error.response?.data?.message ||
          'Could not delete book. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const roundedRating = Math.min(
    5,
    Math.max(0, Math.round(Number(averageRating) || 0))
  )

  return (
    <main className="details-page">
      <div className="details-top-bar">
        <Link to="/" className="back-link">
          ← Back to Books
        </Link>

        <button
          type="button"
          className="smart-clear-btn"
          onClick={handleCopyBookLink}
        >
          {copiedLink ? 'Link Copied ✓' : 'Copy Link'}
        </button>
      </div>

      <section className="details-card">
        <div className="details-book-icon">
          {displayCoverImage ? (
            <img
              src={displayCoverImage}
              alt={book.title}
              className="details-cover-image"
            />
          ) : (
            <span>📚</span>
          )}
        </div>

        <div className="details-content">
          <p className="section-label">BOOK DETAILS</p>

          <h1>{book.title}</h1>

          <p className="details-author">Author: {book.author}</p>

          <p className="details-description">
            Discover this book on BookBridge. Find your next read and share
            knowledge with fellow students.
          </p>

          <p className="details-price-label">Listed price</p>

          <p className="details-price">₹{book.price}</p>

          {!isEditing && (
            <>
              <div className="book-meta-row">
                <span
                  className="meta-pill meta-pill--category"
                  title="Subject Category"
                >
                  <small>Category</small>
                  <strong>{book.category || 'Other'}</strong>
                </span>

                <span
                  className="meta-pill meta-pill--condition"
                  title="Book Physical Condition"
                >
                  <small>Condition</small>
                  <strong>{conditionLabel}</strong>
                </span>

                <span
                  className={`meta-pill meta-pill--status meta-pill--${availabilityStatus.toLowerCase()}`}
                  title="Current Availability"
                >
                  <small>Status</small>
                  <strong>{availabilityStatus}</strong>
                </span>
              </div>

              <p className="smart-empty-note">
                <strong>{conditionLabel} Condition:</strong> {conditionDescription}
              </p>
            </>
          )}

          {message && <p className="form-message">{message}</p>}

          {isEditing ? (
            <form onSubmit={handleUpdate} className="edit-book-form">
              <label htmlFor="edit-title">Book Title</label>

              <input
                id="edit-title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                required
              />

              <label htmlFor="edit-author">Author Name</label>

              <input
                id="edit-author"
                name="author"
                value={formData.author}
                onChange={handleChange}
                required
              />

              <label htmlFor="edit-price">Price (₹)</label>

              <input
                id="edit-price"
                name="price"
                type="number"
                min="0"
                step="0.01"
                value={formData.price}
                onChange={handleChange}
                required
              />

              <label htmlFor="edit-category">Book Category</label>

              <select
                id="edit-category"
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="form-select"
              >
                <option value="Programming">Programming</option>
                <option value="Computer Science">Computer Science</option>
                <option value="Fiction">Fiction</option>
                <option value="Science">Science</option>
                <option value="Mathematics">Mathematics</option>
                <option value="Business">Business</option>
                <option value="Other">Other</option>
              </select>

              <label htmlFor="edit-condition">Book Condition</label>

              <select
                id="edit-condition"
                name="condition"
                value={formData.condition}
                onChange={handleChange}
                className="form-select"
              >
                <option value="New">New</option>
                <option value="Like New">Like New</option>
                <option value="Good">Good</option>
                <option value="Used">Used</option>
              </select>

              <label htmlFor="edit-cover">Cover Image URL</label>

              <input
                id="edit-cover"
                name="coverImage"
                type="text"
                value={formData.coverImage}
                onChange={handleChange}
              />

              <button type="submit" disabled={loading}>
                {loading ? 'Saving...' : 'Save Changes'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsEditing(false)
                  setMessage('')
                }}
                disabled={loading}
                className="cancel-edit-btn"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="details-actions">
              {canManageBook ? (
                <>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={handleEditClick}
                  >
                    Edit Book
                  </button>

                  <button
                    type="button"
                    className="delete-btn"
                    onClick={handleDelete}
                    disabled={loading}
                  >
                    Delete Book
                  </button>
                </>
              ) : (
                <p className="book-owner-message">
                  <span>🔒</span>{' '}
                  {isLoggedIn
                    ? 'Listed by another student — only the owner can edit or delete this book.'
                    : 'Please log in as the book owner to edit or delete this book.'}
                </p>
              )}
            </div>
          )}

          {loading && <p>Please wait...</p>}

          <div className="request-box">
            <h3>Request or Exchange This Book</h3>
            <p>
              Send a buy, borrow, or book-exchange offer to connect with the
              owner.
            </p>

            {isOwnBook && (
              <div className="own-book-notice">
                <span>⚠️</span>
                <span>
                  This is your own book listing — you cannot buy, borrow, or
                  exchange it yourself. Manage student requests in your
                  Dashboard.
                </span>
              </div>
            )}

            <form onSubmit={handleBookRequestSubmit} className="request-form">
              <label htmlFor="request-type">Request Type</label>
              <select
                id="request-type"
                name="type"
                value={requestData.type}
                onChange={handleRequestChange}
                className="form-select"
                disabled={isRequestLocked}
              >
                <option value="BUY">Buy Book</option>
                <option value="BORROW">Borrow Book</option>
                <option value="EXCHANGE">Exchange With My Book</option>
              </select>

              {requestData.type === 'EXCHANGE' && (
                <>
                  <label htmlFor="offered-book">Select Your Book to Offer</label>
                  <select
                    id="offered-book"
                    name="offeredBookId"
                    value={requestData.offeredBookId}
                    onChange={handleRequestChange}
                    className="form-select"
                    disabled={isRequestLocked}
                  >
                    <option value="">-- Choose one of your books --</option>
                    {myExchangeableBooks.map((myBook) => (
                      <option
                        key={myBook._id || myBook.id}
                        value={myBook._id || myBook.id}
                      >
                        {myBook.title} ({myBook.condition || 'Good'}) — ₹
                        {myBook.price}
                      </option>
                    ))}
                  </select>
                  {myExchangeableBooks.length === 0 && (
                    <small className="exchange-hint">
                      Add a book from &ldquo;+ Add Book&rdquo; first to offer
                      it for exchange.
                    </small>
                  )}
                </>
              )}

              <label htmlFor="request-note">Message / Pickup Note</label>
              <textarea
                id="request-note"
                name="note"
                rows="3"
                maxLength="400"
                placeholder={
                  isOwnBook
                    ? 'Requests from other students will appear in your Dashboard.'
                    : 'Share your budget, borrow duration, exchange details, or campus meet-up note...'
                }
                value={requestData.note}
                onChange={handleRequestChange}
                disabled={isRequestLocked}
              />

              {requestMessage && (
                <p
                  className={
                    requestStatusType === 'success'
                      ? 'request-alert request-alert--success'
                      : 'request-alert request-alert--warning'
                  }
                >
                  {requestMessage}
                </p>
              )}

              {submittedRequest && (
                <p className="request-status-badge">
                  Request Status: <strong>{submittedRequest.status}</strong> (
                  {submittedRequest.type})
                </p>
              )}

              <button
                type="submit"
                className={
                  isRequestLocked ? 'disabled-request-btn' : 'primary-btn'
                }
                disabled={requestLoading || isRequestLocked}
              >
                {isOwnBook
                  ? 'Your Own Book (Cannot Request)'
                  : isUnavailable
                  ? `Book ${availabilityStatus}`
                  : submittedRequest
                  ? 'Request Sent'
                  : requestLoading
                  ? 'Sending Request...'
                  : requestData.type === 'EXCHANGE'
                  ? 'Send Exchange Offer'
                  : 'Send Request'}
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="reviews-section">
        <div className="reviews-heading">
          <p className="section-label">COMMUNITY FEEDBACK</p>

          <h2>Reviews & Ratings</h2>

          <p>See what other readers think about this book.</p>
        </div>

        <div className="rating-summary">
          <div className="average-rating">
            <h3>{Number(averageRating || 0).toFixed(1)}</h3>

            <p className="rating-stars">
              {'★'.repeat(roundedRating)}
              {'☆'.repeat(5 - roundedRating)}
            </p>

            <span>{totalReviews} reviews</span>
          </div>
        </div>

        <form className="review-form" onSubmit={handleReviewSubmit}>
          <h3>Write a Review</h3>

          <label htmlFor="reviewerName">Your Name</label>

          <input
            id="reviewerName"
            name="reviewerName"
            type="text"
            placeholder="Enter your name"
            value={reviewData.reviewerName}
            onChange={handleReviewChange}
            maxLength="50"
            required
          />

          <label htmlFor="rating">Your Rating</label>

          <select
            id="rating"
            name="rating"
            value={reviewData.rating}
            onChange={handleReviewChange}
          >
            <option value="5">★★★★★ - Excellent</option>
            <option value="4">★★★★☆ - Very Good</option>
            <option value="3">★★★☆☆ - Good</option>
            <option value="2">★★☆☆☆ - Fair</option>
            <option value="1">★☆☆☆☆ - Poor</option>
          </select>

          <label htmlFor="comment">Your Review</label>

          <textarea
            id="comment"
            name="comment"
            placeholder="Share your thoughts about this book..."
            value={reviewData.comment}
            onChange={handleReviewChange}
            rows="4"
            maxLength="1000"
            required
          />

          {reviewMessage && <p className="form-message">{reviewMessage}</p>}

          <button type="submit" disabled={reviewLoading}>
            {reviewLoading ? 'Submitting...' : 'Submit Review'}
          </button>
        </form>

        <div className="reviews-list">
          <h3>Reader Reviews ({totalReviews})</h3>

          {reviews.length === 0 ? (
            <p className="no-reviews">
              No reviews yet. Be the first to review this book!
            </p>
          ) : (
            reviews.map((review) => {
              const stars = Math.min(
                5,
                Math.max(0, Number(review.rating) || 0)
              )
              return (
                <article
                  className="review-card"
                  key={review._id || review.id}
                >
                  <div className="review-card-header">
                    <h4>{review.reviewerName}</h4>

                    <span className="review-stars">
                      {'★'.repeat(stars)}
                      {'☆'.repeat(5 - stars)}
                    </span>
                  </div>

                  <p>{review.comment}</p>

                  <span className="review-date">
                    {review.createdAt
                      ? new Date(review.createdAt).toLocaleDateString()
                      : 'Recent'}
                  </span>
                </article>
              )
            })
          )}
        </div>
      </section>
    </main>
  )
}