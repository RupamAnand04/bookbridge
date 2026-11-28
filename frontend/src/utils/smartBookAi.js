export function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractBudget(query = '') {
  const lower = String(query).toLowerCase()
  const match =
    lower.match(/(?:under|below|max|upto|up to|within|rs\.?|₹)\s*(\d+)/i) ||
    lower.match(/\b(\d{2,5})\b/)
  return match ? Number(match[1]) : null
}

export function wantsExchange(query = '') {
  return /\b(exchange|swap|trade)\b/i.test(String(query || ''))
}

export function rankSmartCampusBooks(books = [], query = '') {
  const cleanQuery = String(query || '').trim()
  if (!cleanQuery) return []

  const maxPrice = extractBudget(cleanQuery)
  const exchangeMode = wantsExchange(cleanQuery)
  const tokens = normalizeText(cleanQuery)
    .split(/\s+/)
    .filter(
      (word) =>
        word.length > 1 &&
        ![
          'under',
          'below',
          'max',
          'upto',
          'within',
          'rs',
          'book',
          'books',
          'for',
          'the',
          'and',
          'exchange',
          'swap',
          'trade',
        ].includes(word) &&
        !/^\d+$/.test(word)
    )

  return (Array.isArray(books) ? books : [])
    .map((book) => {
      const titleNorm = normalizeText(book.title || '')
      const authorNorm = normalizeText(book.author || '')
      const categoryNorm = normalizeText(book.category || '')
      const conditionNorm = normalizeText(book.condition || '')
      const status = String(book.status || 'AVAILABLE').toUpperCase()
      const price = Number(book.price ?? 0)

      let score = 0
      const reasons = []

      if (maxPrice !== null) {
        if (price <= maxPrice) {
          score += 25
          reasons.push(`Within ₹${maxPrice}`)
        } else {
          return { ...book, score: 0, reasons: [] }
        }
      }

      if (exchangeMode && status === 'AVAILABLE') {
        score += 18
        reasons.push('Exchange ready')
      }

      for (const token of tokens) {
        if (titleNorm.includes(token)) {
          score += 22
          if (reasons.length < 3) reasons.push(`Title match: "${token}"`)
        } else if (authorNorm.includes(token)) {
          score += 16
          if (reasons.length < 3) reasons.push('Author match')
        } else if (categoryNorm.includes(token)) {
          score += 15
          if (reasons.length < 3) reasons.push(`${book.category}`)
        } else if (conditionNorm.includes(token)) {
          score += 12
          if (reasons.length < 3) reasons.push(`${book.condition}`)
        }
      }

      if (status === 'AVAILABLE') {
        score += 8
        if (reasons.length < 3) reasons.push('Available')
      }

      return {
        ...book,
        score,
        reasons: reasons.slice(0, 3),
      }
    })
    .filter((item) => item.score > 8)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
}