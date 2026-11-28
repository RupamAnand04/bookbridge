import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'

const API_URL =
  import.meta.env.VITE_API_URL || 'https://bookbridge-backend-4w8m.onrender.com/api'

function getAuthToken() {
  return (
    localStorage.getItem('bookbridge_token') ||
    localStorage.getItem('bookbridge-token') ||
    ''
  )
}

function getCurrentUserId(userProp) {
  if (userProp?._id || userProp?.id) {
    return String(userProp._id || userProp.id)
  }

  try {
    const savedUser = JSON.parse(localStorage.getItem('bookbridge_user') || 'null')
    return String(savedUser?._id || savedUser?.id || '')
  } catch {
    return ''
  }
}

function normalizeRequestsPayload(data, currentUserId) {
  const payload = data?.data || data || {}

  const directSent =
    payload.sentRequests ||
    payload.sent ||
    payload.outgoingRequests ||
    payload.outgoing

  const directReceived =
    payload.receivedRequests ||
    payload.received ||
    payload.incomingRequests ||
    payload.incoming

  if (Array.isArray(directSent) || Array.isArray(directReceived)) {
    return {
      sent: Array.isArray(directSent) ? directSent : [],
      received: Array.isArray(directReceived) ? directReceived : [],
    }
  }

  const allItems = Array.isArray(payload.requests)
    ? payload.requests
    : Array.isArray(payload)
      ? payload
      : []

  if (!currentUserId || allItems.length === 0) {
    return { sent: [], received: [] }
  }

  const sent = allItems.filter((item) => {
    const requesterId = String(
      item.requesterId?._id ||
        item.requesterId ||
        item.senderId?._id ||
        item.senderId ||
        item.userId?._id ||
        item.userId ||
        ''
    )
    return requesterId === currentUserId
  })

  const received = allItems.filter((item) => {
    const ownerId = String(
      item.ownerId?._id ||
        item.ownerId ||
        item.bookOwnerId?._id ||
        item.bookOwnerId ||
        item.bookId?.ownerId?._id ||
        item.bookId?.ownerId ||
        ''
    )
    return ownerId === currentUserId
  })

  return { sent, received }
}

function getTypeBadgeClass(type) {
  const normalized = String(type || '').toLowerCase()
  if (normalized === 'exchange') return 'req-type-badge req-type-badge--exchange'
  if (normalized === 'borrow') return 'req-type-badge req-type-badge--borrow'
  return 'req-type-badge req-type-badge--buy'
}

function RequestsPanel({ user, onBookUpdated }) {
  const [sentRequests, setSentRequests] = useState([])
  const [receivedRequests, setReceivedRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [actionLoadingId, setActionLoadingId] = useState('')
  const [feedback, setFeedback] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const loadRequests = useCallback(
    async (silent = false) => {
      const token = getAuthToken()
      if (!token) {
        setLoading(false)
        return
      }

      try {
        if (!silent) {
          setLoading(true)
        }
        setErrorMsg('')

        const res = await axios.get(`${API_URL}/requests/my`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        const currentUserId = getCurrentUserId(user)
        const { sent, received } = normalizeRequestsPayload(res.data, currentUserId)

        setSentRequests(sent)
        setReceivedRequests(received)
      } catch (err) {
        console.error('Error loading requests:', err)
        setErrorMsg(
          err.response?.data?.message ||
            `Could not load requests (${err.response?.status || 'Network Error'}).`
        )
      } finally {
        if (!silent) {
          setLoading(false)
        }
      }
    },
    [user]
  )

  useEffect(() => {
    loadRequests(false)
  }, [loadRequests])

  async function handleStatusUpdate(requestId, status) {
    const token = getAuthToken()
    if (!token) {
      setErrorMsg('Session expired. Please login again.')
      return
    }

    if (!requestId) {
      setErrorMsg('Request ID missing. Please refresh the page.')
      return
    }

    const headers = { Authorization: `Bearer ${token}` }

    try {
      setActionLoadingId(requestId)
      setFeedback('')
      setErrorMsg('')

      let res
      try {
        res = await axios.patch(
          `${API_URL}/requests/${requestId}/status`,
          { status },
          { headers }
        )
      } catch (statusRouteErr) {
        if (
          statusRouteErr.response?.status === 404 ||
          statusRouteErr.response?.status === 405
        ) {
          res = await axios.patch(
            `${API_URL}/requests/${requestId}`,
            { status },
            { headers }
          )
        } else {
          throw statusRouteErr
        }
      }

      setFeedback(res.data?.message || `Request updated to ${status}`)
      await loadRequests(true)

      if (typeof onBookUpdated === 'function') {
        await onBookUpdated()
      }
    } catch (err) {
      console.error('Error updating request status:', err)
      setErrorMsg(
        err.response?.data?.message ||
          `Could not update request (${err.response?.status || 'Network Error'}).`
      )
    } finally {
      setActionLoadingId('')
    }
  }

  if (loading) {
    return <p className="loading-message">Loading book requests...</p>
  }

  return (
    <section className="requests-dashboard">
      {feedback && (
        <p className="request-alert request-alert--success">{feedback}</p>
      )}
      {errorMsg && (
        <p className="request-alert request-alert--warning">{errorMsg}</p>
      )}

      <div className="requests-grid">
        <div className="requests-column">
          <div className="requests-column-header">
            <h3>Incoming Requests</h3>
            <span className="requests-count-pill">{receivedRequests.length}</span>
          </div>

          {receivedRequests.length === 0 ? (
            <p className="no-reviews">No incoming requests yet.</p>
          ) : (
            <div className="requests-list">
              {receivedRequests.map((reqItem) => {
                const reqId = reqItem._id || reqItem.id
                const isBusy = actionLoadingId === reqId
                const statusLower = String(reqItem.status || '').toLowerCase()

                return (
                  <article
                    key={reqId}
                    className={`request-item-card request-item-card--${statusLower}`}
                  >
                    <div className="request-item-top">
                      <div className="request-book-title-wrap">
                        <strong className="request-book-title">
                          {reqItem.bookId?.title || 'Book'}
                        </strong>
                        <span className={getTypeBadgeClass(reqItem.type)}>
                          {reqItem.type}
                        </span>
                      </div>
                      <span className={`req-badge req-badge--${statusLower}`}>
                        {reqItem.status}
                      </span>
                    </div>

                    <div className="request-meta-list">
                      <p className="request-item-meta">
                        <span>From:</span>{' '}
                        <strong>{reqItem.requesterId?.name || 'Student'}</strong>
                      </p>
                      {reqItem.type === 'EXCHANGE' && reqItem.offeredBookId && (
                        <p className="request-item-meta">
                          <span>Offered Book:</span>{' '}
                          <strong>{reqItem.offeredBookId.title}</strong>
                        </p>
                      )}
                    </div>

                    {reqItem.note && (
                      <p className="request-item-note">“{reqItem.note}”</p>
                    )}

                    {reqItem.status === 'PENDING' && (
                      <div className="request-item-actions">
                        <button
                          type="button"
                          className="primary-btn"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(reqId, 'ACCEPTED')}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="delete-btn"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(reqId, 'REJECTED')}
                        >
                          Reject
                        </button>
                      </div>
                    )}

                    {reqItem.status === 'ACCEPTED' && (
                      <div className="request-item-actions">
                        <button
                          type="button"
                          className="primary-btn"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(reqId, 'COMPLETED')}
                        >
                          Mark Completed
                        </button>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </div>

        <div className="requests-column">
          <div className="requests-column-header">
            <h3>Sent Requests</h3>
            <span className="requests-count-pill">{sentRequests.length}</span>
          </div>

          {sentRequests.length === 0 ? (
            <p className="no-reviews">You haven’t sent any requests yet.</p>
          ) : (
            <div className="requests-list">
              {sentRequests.map((reqItem) => {
                const reqId = reqItem._id || reqItem.id
                const statusLower = String(reqItem.status || '').toLowerCase()

                return (
                  <article
                    key={reqId}
                    className={`request-item-card request-item-card--${statusLower}`}
                  >
                    <div className="request-item-top">
                      <div className="request-book-title-wrap">
                        <strong className="request-book-title">
                          {reqItem.bookId?.title || 'Book'}
                        </strong>
                        <span className={getTypeBadgeClass(reqItem.type)}>
                          {reqItem.type}
                        </span>
                      </div>
                      <span className={`req-badge req-badge--${statusLower}`}>
                        {reqItem.status}
                      </span>
                    </div>

                    {reqItem.type === 'EXCHANGE' && reqItem.offeredBookId && (
                      <div className="request-meta-list">
                        <p className="request-item-meta">
                          <span>You Offered:</span>{' '}
                          <strong>{reqItem.offeredBookId.title}</strong>
                        </p>
                      </div>
                    )}

                    {reqItem.note && (
                      <p className="request-item-note">“{reqItem.note}”</p>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default RequestsPanel