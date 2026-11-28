import express from 'express'
import mongoose from 'mongoose'
import cors from 'cors'
import dotenv from 'dotenv'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 8000
const JWT_SECRET =
  process.env.JWT_SECRET || 'bookbridge_dev_secret_change_in_production'

app.use(cors())
app.use(express.json({ limit: '5mb' }))

const bookCategories = [
  'Programming',
  'Computer Science',
  'Fiction',
  'Science',
  'Mathematics',
  'Business',
  'Other',
]

const bookConditions = ['New', 'Like New', 'Good', 'Used']
const bookStatuses = ['AVAILABLE', 'RESERVED', 'SOLD', 'EXCHANGED']
const requestTypes = ['BUY', 'BORROW', 'EXCHANGE']
const requestStatuses = ['PENDING', 'ACCEPTED', 'REJECTED', 'COMPLETED']

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
  },
  { timestamps: true, strict: false }
)

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    coverImage: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      enum: bookCategories,
      default: 'Other',
    },
    condition: {
      type: String,
      enum: bookConditions,
      default: 'Good',
    },
    status: {
      type: String,
      enum: bookStatuses,
      default: 'AVAILABLE',
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    averageRating: {
      type: Number,
      default: 0,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
)

const reviewSchema = new mongoose.Schema(
  {
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    reviewerName: {
      type: String,
      required: true,
      trim: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
)

const wishlistSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    bookIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book',
      },
    ],
  },
  { timestamps: true }
)

const bookRequestSchema = new mongoose.Schema(
  {
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: requestTypes,
      required: true,
    },
    offeredBookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      default: null,
    },
    note: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: requestStatuses,
      default: 'PENDING',
    },
  },
  { timestamps: true }
)

const User = mongoose.model('User', userSchema)
const Book = mongoose.model('Book', bookSchema)
const Review = mongoose.model('Review', reviewSchema)
const Wishlist = mongoose.model('Wishlist', wishlistSchema)
const BookRequest = mongoose.model('BookRequest', bookRequestSchema)

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization || ''
  const parts = authHeader.split(' ')
  const token =
    parts.length === 2 && parts[0] === 'Bearer' ? parts[1].trim() : ''

  if (!token) {
    return res.status(401).json({
      message: 'Authentication required. Please log in.',
    })
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET)
    req.userId = String(decoded.userId || decoded.id || decoded._id || '')
    if (!req.userId) {
      return res.status(401).json({
        message: 'Invalid token payload.',
      })
    }
    return next()
  } catch {
    return res.status(401).json({
      message: 'Invalid or expired token. Please log in again.',
    })
  }
}

async function recalculateBookRating(bookId) {
  const reviews = await Review.find({ bookId })
  const totalReviews = reviews.length
  const averageRating =
    totalReviews > 0
      ? Number(
          (
            reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) /
            totalReviews
          ).toFixed(1)
        )
      : 0

  await Book.findByIdAndUpdate(bookId, {
    averageRating,
    totalReviews,
  })

  return { averageRating, totalReviews }
}

app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to the BookBridge API',
    status: 'running',
  })
})

app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body

    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      password.length < 6
    ) {
      return res.status(400).json({
        message:
          'Please provide name, valid email, and password (minimum 6 characters).',
      })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const existingUser = await User.findOne({ email: normalizedEmail })

    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    })

    const token = jwt.sign(
      { userId: user._id.toString(), email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    )

    return res.status(201).json({
      message: 'Account created successfully!',
      token,
      user: {
        _id: user._id,
        id: user._id,
        name: user.name,
        email: user.email,
      },
    })
  } catch (error) {
    console.error('Signup error:', error.message)
    return res.status(500).json({
      message: 'Could not create account.',
    })
  }
})

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body

    if (
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      !password
    ) {
      return res.status(400).json({
        message: 'Please provide email and password.',
      })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const user = await User.findOne({ email: normalizedEmail })

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      })
    }

    const rawUser = user.toObject ? user.toObject() : user
    const storedHash = rawUser.passwordHash || rawUser.password

    if (!storedHash || typeof storedHash !== 'string') {
      return res.status(401).json({
        message: 'Invalid email or password.',
      })
    }

    const isPasswordValid = await bcrypt.compare(password, storedHash)

    if (!isPasswordValid) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      })
    }

    const token = jwt.sign(
      { userId: user._id.toString(), email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    )

    return res.json({
      message: 'Logged in successfully!',
      token,
      user: {
        _id: user._id,
        id: user._id,
        name: user.name,
        email: user.email,
      },
    })
  } catch (error) {
    console.error('Login error:', error.message)
    return res.status(500).json({
      message: 'Could not log in.',
    })
  }
})

app.get('/api/books', async (req, res) => {
  try {
    const books = await Book.find().sort({ createdAt: -1 })
    return res.json({ books })
  } catch (error) {
    console.error('Error fetching books:', error.message)
    return res.status(500).json({
      message: 'Could not fetch books.',
    })
  }
})

app.get('/api/books/:id', async (req, res) => {
  try {
    const { id } = req.params

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid book ID.',
      })
    }

    const book = await Book.findById(id)

    if (!book) {
      return res.status(404).json({
        message: 'Book not found.',
      })
    }

    return res.json({ book })
  } catch (error) {
    console.error('Error fetching book:', error.message)
    return res.status(500).json({
      message: 'Could not fetch book details.',
    })
  }
})

app.post('/api/books', authenticateToken, async (req, res) => {
  try {
    const { title, author, price, coverImage, category, condition } = req.body

    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof author !== 'string' ||
      !author.trim() ||
      price === undefined ||
      price === '' ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      return res.status(400).json({
        message: 'Please provide valid title, author, and price.',
      })
    }

    const book = await Book.create({
      title: title.trim(),
      author: author.trim(),
      price: Number(price),
      coverImage: typeof coverImage === 'string' ? coverImage.trim() : '',
      category: bookCategories.includes(category) ? category : 'Other',
      condition: bookConditions.includes(condition) ? condition : 'Good',
      status: 'AVAILABLE',
      ownerId: req.userId,
    })

    return res.status(201).json({
      message: 'Book added successfully!',
      book,
    })
  } catch (error) {
    console.error('Create book error:', error.message)
    return res.status(400).json({
      message: 'Could not create book.',
    })
  }
})

app.put('/api/books/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid book ID.',
      })
    }

    const {
      title,
      author,
      price,
      coverImage,
      category,
      condition,
      status,
    } = req.body

    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof author !== 'string' ||
      !author.trim() ||
      price === undefined ||
      price === '' ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      return res.status(400).json({
        message: 'Please provide valid book details.',
      })
    }

    if (coverImage !== undefined && typeof coverImage !== 'string') {
      return res.status(400).json({
        message: 'Invalid cover image URL.',
      })
    }

    const existingBook = await Book.findById(id)

    if (!existingBook) {
      return res.status(404).json({
        message: 'Book not found.',
      })
    }

    if (
      !existingBook.ownerId ||
      existingBook.ownerId.toString() !== req.userId
    ) {
      return res.status(403).json({
        message: 'Only the book owner can edit this book.',
      })
    }

    existingBook.title = title.trim()
    existingBook.author = author.trim()
    existingBook.price = Number(price)

    if (typeof coverImage === 'string') {
      existingBook.coverImage = coverImage.trim()
    }

    existingBook.category = bookCategories.includes(category)
      ? category
      : 'Other'
    existingBook.condition = bookConditions.includes(condition)
      ? condition
      : 'Good'

    if (status && bookStatuses.includes(status)) {
      existingBook.status = status
    }

    await existingBook.save()

    return res.json({
      message: 'Book updated successfully!',
      book: existingBook,
    })
  } catch (error) {
    console.error('Update book error:', error.message)
    return res.status(400).json({
      message:
        error.name === 'ValidationError'
          ? 'Invalid category or book condition.'
          : 'Could not update book.',
    })
  }
})

app.delete('/api/books/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid book ID.',
      })
    }

    const existingBook = await Book.findById(id)

    if (!existingBook) {
      return res.status(404).json({
        message: 'Book not found.',
      })
    }

    if (
      !existingBook.ownerId ||
      existingBook.ownerId.toString() !== req.userId
    ) {
      return res.status(403).json({
        message: 'Only the book owner can delete this book.',
      })
    }

    await Book.findByIdAndDelete(id)

    await Review.deleteMany({ bookId: id })

    await BookRequest.deleteMany({
      $or: [{ bookId: id }, { offeredBookId: id }],
    })

    await Wishlist.updateMany(
      { bookIds: id },
      {
        $pull: {
          bookIds: id,
        },
      }
    )

    return res.json({
      message: 'Book deleted successfully!',
      deletedCount: 1,
      deletedBookId: id,
    })
  } catch (error) {
    console.error('Delete book error:', error.message)
    return res.status(500).json({
      message: 'Could not delete book.',
    })
  }
})

app.get('/api/books/:id/reviews', async (req, res) => {
  try {
    const { id } = req.params

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid book ID.',
      })
    }

    const reviews = await Review.find({ bookId: id }).sort({ createdAt: -1 })
    const totalReviews = reviews.length
    const averageRating =
      totalReviews > 0
        ? Number(
            (
              reviews.reduce(
                (sum, item) => sum + Number(item.rating || 0),
                0
              ) / totalReviews
            ).toFixed(1)
          )
        : 0

    return res.json({
      reviews,
      averageRating,
      totalReviews,
    })
  } catch (error) {
    console.error('Error fetching reviews:', error.message)
    return res.status(500).json({
      message: 'Could not fetch reviews.',
    })
  }
})

app.post('/api/books/:id/reviews', async (req, res) => {
  try {
    const { id } = req.params
    const { reviewerName, rating, comment } = req.body

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid book ID.',
      })
    }

    const book = await Book.findById(id)
    if (!book) {
      return res.status(404).json({
        message: 'Book not found.',
      })
    }

    const numericRating = Number(rating)

    if (
      typeof reviewerName !== 'string' ||
      !reviewerName.trim() ||
      typeof comment !== 'string' ||
      !comment.trim() ||
      !Number.isFinite(numericRating) ||
      numericRating < 1 ||
      numericRating > 5
    ) {
      return res.status(400).json({
        message: 'Please provide reviewer name, rating (1-5), and comment.',
      })
    }

    const review = await Review.create({
      bookId: id,
      reviewerName: reviewerName.trim(),
      rating: numericRating,
      comment: comment.trim(),
    })

    const stats = await recalculateBookRating(id)

    return res.status(201).json({
      message: 'Review submitted successfully!',
      review,
      ...stats,
    })
  } catch (error) {
    console.error('Error creating review:', error.message)
    return res.status(400).json({
      message: 'Could not submit review.',
    })
  }
})

app.get('/api/wishlist/:userId', async (req, res) => {
  try {
    const { userId } = req.params
    const wishlist = await Wishlist.findOne({ userId })
    return res.json({
      userId,
      bookIds: wishlist ? wishlist.bookIds.map(String) : [],
    })
  } catch (error) {
    console.error('Error fetching wishlist:', error.message)
    return res.status(500).json({
      message: 'Could not fetch wishlist.',
    })
  }
})

app.post('/api/wishlist/toggle', async (req, res) => {
  try {
    const { userId, bookId } = req.body

    if (!userId || !mongoose.isValidObjectId(bookId)) {
      return res.status(400).json({
        message: 'Valid userId and bookId are required.',
      })
    }

    let wishlist = await Wishlist.findOne({ userId: String(userId) })

    if (!wishlist) {
      wishlist = await Wishlist.create({
        userId: String(userId),
        bookIds: [bookId],
      })
    } else {
      const exists = wishlist.bookIds.some(
        (existingId) => String(existingId) === String(bookId)
      )

      if (exists) {
        wishlist.bookIds = wishlist.bookIds.filter(
          (existingId) => String(existingId) !== String(bookId)
        )
      } else {
        wishlist.bookIds.push(bookId)
      }

      await wishlist.save()
    }

    return res.json({
      bookIds: wishlist.bookIds.map(String),
    })
  } catch (error) {
    console.error('Error toggling wishlist:', error.message)
    return res.status(500).json({
      message: 'Could not update wishlist.',
    })
  }
})

app.post('/api/books/:id/requests', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params
    const { type, offeredBookId, note } = req.body

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid book ID.',
      })
    }

    const normalizedType = String(type || '').toUpperCase()
    if (!requestTypes.includes(normalizedType)) {
      return res.status(400).json({
        message: 'Request type must be BUY, BORROW, or EXCHANGE.',
      })
    }

    const book = await Book.findById(id)
    if (!book) {
      return res.status(404).json({
        message: 'Book not found.',
      })
    }

    if (!book.ownerId) {
      return res.status(400).json({
        message: 'This book does not have a registered owner.',
      })
    }

    if (book.ownerId.toString() === req.userId) {
      return res.status(400).json({
        message: 'You cannot send a request for your own book.',
      })
    }

    if (['SOLD', 'EXCHANGED'].includes(book.status)) {
      return res.status(400).json({
        message: `This book is already ${book.status.toLowerCase()}.`,
      })
    }

    const existingPending = await BookRequest.findOne({
      bookId: id,
      requesterId: req.userId,
      status: 'PENDING',
    })

    if (existingPending) {
      return res.status(409).json({
        message: 'You already have a pending request for this book.',
      })
    }

    let validOfferedBookId = null

    if (normalizedType === 'EXCHANGE') {
      if (!offeredBookId || !mongoose.isValidObjectId(offeredBookId)) {
        return res.status(400).json({
          message: 'Please select a valid book of yours to offer for exchange.',
        })
      }

      if (String(offeredBookId) === String(id)) {
        return res.status(400).json({
          message: 'You cannot exchange a book with itself.',
        })
      }

      const offeredBook = await Book.findById(offeredBookId)
      if (!offeredBook) {
        return res.status(404).json({
          message: 'Selected exchange book was not found.',
        })
      }

      if (
        !offeredBook.ownerId ||
        offeredBook.ownerId.toString() !== req.userId
      ) {
        return res.status(403).json({
          message: 'You can only offer a book that belongs to you.',
        })
      }

      validOfferedBookId = offeredBook._id
    }

    const createdRequest = await BookRequest.create({
      bookId: book._id,
      ownerId: book.ownerId,
      requesterId: req.userId,
      type: normalizedType,
      offeredBookId: validOfferedBookId,
      note: typeof note === 'string' ? note.trim() : '',
      status: 'PENDING',
    })

    const populatedRequest = await BookRequest.findById(createdRequest._id)
      .populate('bookId', 'title author price status condition category')
      .populate('offeredBookId', 'title author price status condition category')
      .populate('requesterId', 'name email')
      .populate('ownerId', 'name email')

    return res.status(201).json({
      message:
        normalizedType === 'EXCHANGE'
          ? 'Exchange offer sent successfully!'
          : 'Book request sent successfully!',
      request: populatedRequest,
    })
  } catch (error) {
    console.error('Create book request error:', error.message)
    return res.status(400).json({
      message: 'Could not create book request.',
    })
  }
})

app.get('/api/requests/my', authenticateToken, async (req, res) => {
  try {
    const [incoming, sent] = await Promise.all([
      BookRequest.find({ ownerId: req.userId })
        .populate('bookId', 'title author price status condition category')
        .populate('offeredBookId', 'title author price status condition category')
        .populate('requesterId', 'name email')
        .sort({ createdAt: -1 }),
      BookRequest.find({ requesterId: req.userId })
        .populate('bookId', 'title author price status condition category')
        .populate('offeredBookId', 'title author price status condition category')
        .populate('ownerId', 'name email')
        .sort({ createdAt: -1 }),
    ])

    return res.json({
      incoming,
      sent,
    })
  } catch (error) {
    console.error('Fetch my requests error:', error.message)
    return res.status(500).json({
      message: 'Could not load requests.',
    })
  }
})

app.patch('/api/requests/:id/status', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params
    const nextStatus = String(req.body?.status || '').toUpperCase()

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid request ID.',
      })
    }

    if (!['ACCEPTED', 'REJECTED', 'COMPLETED'].includes(nextStatus)) {
      return res.status(400).json({
        message: 'Status must be ACCEPTED, REJECTED, or COMPLETED.',
      })
    }

    const requestDoc = await BookRequest.findById(id)
    if (!requestDoc) {
      return res.status(404).json({
        message: 'Request not found.',
      })
    }

    if (requestDoc.ownerId.toString() !== req.userId) {
      return res.status(403).json({
        message: 'Only the book owner can update this request status.',
      })
    }

    const book = await Book.findById(requestDoc.bookId)
    if (!book) {
      return res.status(404).json({
        message: 'Requested book not found.',
      })
    }

    if (nextStatus === 'ACCEPTED') {
      if (requestDoc.status !== 'PENDING') {
        return res.status(400).json({
          message: `Cannot accept a request that is already ${requestDoc.status}.`,
        })
      }

      if (['SOLD', 'EXCHANGED'].includes(book.status)) {
        return res.status(400).json({
          message: `Book is already ${book.status.toLowerCase()}.`,
        })
      }

      requestDoc.status = 'ACCEPTED'
      await requestDoc.save()

      book.status = 'RESERVED'
      await book.save()

      await BookRequest.updateMany(
        {
          _id: { $ne: requestDoc._id },
          bookId: book._id,
          status: 'PENDING',
        },
        { $set: { status: 'REJECTED' } }
      )
    } else if (nextStatus === 'REJECTED') {
      if (!['PENDING', 'ACCEPTED'].includes(requestDoc.status)) {
        return res.status(400).json({
          message: `Cannot reject a ${requestDoc.status} request.`,
        })
      }

      const wasAccepted = requestDoc.status === 'ACCEPTED'
      requestDoc.status = 'REJECTED'
      await requestDoc.save()

      if (wasAccepted && book.status === 'RESERVED') {
        book.status = 'AVAILABLE'
        await book.save()
      }
    } else if (nextStatus === 'COMPLETED') {
      if (requestDoc.status !== 'ACCEPTED') {
        return res.status(400).json({
          message: 'Only ACCEPTED requests can be marked as COMPLETED.',
        })
      }

      requestDoc.status = 'COMPLETED'
      await requestDoc.save()

      if (requestDoc.type === 'BUY') {
        book.status = 'SOLD'
      } else if (requestDoc.type === 'EXCHANGE') {
        book.status = 'EXCHANGED'
        if (requestDoc.offeredBookId) {
          await Book.findByIdAndUpdate(requestDoc.offeredBookId, {
            status: 'EXCHANGED',
          })
        }
      } else if (requestDoc.type === 'BORROW') {
        book.status = 'AVAILABLE'
      }

      await book.save()
    }

    const updatedRequest = await BookRequest.findById(requestDoc._id)
      .populate('bookId', 'title author price status condition category')
      .populate('offeredBookId', 'title author price status condition category')
      .populate('requesterId', 'name email')
      .populate('ownerId', 'name email')

    return res.json({
      message: `Request marked as ${nextStatus}.`,
      request: updatedRequest,
    })
  } catch (error) {
    console.error('Update request status error:', error.message)
    return res.status(500).json({
      message: 'Could not update request status.',
    })
  }
})

async function startServer() {
  try {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI

    if (!mongoUri) {
      throw new Error('MONGO_URI is not defined in .env')
    }

    await mongoose.connect(mongoUri)
    console.log('Connected to MongoDB')

    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('Failed to start server:', error.message)
    process.exit(1)
  }
}

startServer()