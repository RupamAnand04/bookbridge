import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

const API_BASE_URL = 'https://bookbridge-backend-4w8m.onrender.com'

function AddBook({ onBookAdded }) {
  const navigate = useNavigate()
  const submittingRef = useRef(false)

  const [formData, setFormData] = useState({
    title: '',
    author: '',
    price: '',
    coverImage: '',
    category: 'Other',
    condition: 'Good',
  })

  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (submittingRef.current) return

    setMessage('')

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

    const token = localStorage.getItem('bookbridge-token')

    if (!token) {
      setMessage('Please login before adding a book.')
      navigate('/login')
      return
    }

    submittingRef.current = true
    setLoading(true)

    try {
      await axios.post(
        `${API_BASE_URL}/api/books`,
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
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (typeof onBookAdded === 'function') {
        await onBookAdded()
      }

      navigate('/')
    } catch (error) {
      console.error('Error adding book:', error)

      if (error.response?.status === 401) {
        localStorage.removeItem('bookbridge-token')
        setMessage('Your session has expired. Please login again.')
        navigate('/login')
        return
      }

      setMessage(
        error.response?.data?.message ||
          'Could not add the book. Please try again.'
      )
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <main className="add-book-page">
      <section className="add-book-card">
        <p className="section-label">SHARE YOUR BOOK</p>

        <h1>Add a New Book</h1>

        <p className="add-book-description">
          Give your book a second life by sharing it with fellow students.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="title">Book Title</label>
          <input
            id="title"
            name="title"
            type="text"
            value={formData.title}
            onChange={handleChange}
            placeholder="Enter book title"
            required
          />

          <label htmlFor="author">Author Name</label>
          <input
            id="author"
            name="author"
            type="text"
            value={formData.author}
            onChange={handleChange}
            placeholder="Enter author name"
            required
          />

          <label htmlFor="price">Price (₹)</label>
          <input
            id="price"
            name="price"
            type="number"
            min="0"
            step="0.01"
            value={formData.price}
            onChange={handleChange}
            placeholder="Enter price"
            required
          />

          <label htmlFor="category">Book Category</label>
          <select
            id="category"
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

          <label htmlFor="condition">Book Condition</label>
          <select
            id="condition"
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

          <label htmlFor="coverImage">
            Book Cover Image URL (Optional)
          </label>

          <input
            id="coverImage"
            name="coverImage"
            type="url"
            value={formData.coverImage}
            onChange={handleChange}
            placeholder="Paste book cover image URL"
          />

          <p className="image-help-text">
            Paste a publicly accessible image URL to display your book cover.
          </p>

          {formData.coverImage.trim() && (
            <div className="cover-preview">
              <p>Image Preview</p>
              <img
                src={formData.coverImage}
                alt="Book cover preview"
                onError={(event) => {
                  event.currentTarget.style.display = 'none'
                }}
                onLoad={(event) => {
                  event.currentTarget.style.display = 'block'
                }}
              />
            </div>
          )}

          {message && <p className="form-message">{message}</p>}

          <button type="submit" disabled={loading}>
            {loading ? 'Adding Book...' : 'Add Book'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default AddBook