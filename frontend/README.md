# BookBridge

BookBridge is a student-focused book-sharing, exchange, and discovery web application built with React (Vite), Node.js, Express, and MongoDB. It helps students list books, search within a budget in `₹`, find exchange-ready books, manage wishlists, send buy/borrow/exchange requests, and share ratings and reviews.

## Key Features

* **Smart Campus Match:** Ranks listed BookBridge books by topic, title, author, condition, availability status, exchange readiness, and budget limit in `₹` (`src/utils/smartBookAi.js` and `src/components/SmartBookAssistant.jsx`).
* **AI Reading Assistant & Catalogue Discovery:** Search books by keyword, subject, or budget, with automatic subject cover fallbacks when a book cover URL is missing.
* **Book Listings & Details:** Create, view, edit, and delete book listings with owner validation, availability status badges, condition guides, copy-link support, and community reviews (`src/BookDetails.jsx` and `src/AddBook.jsx`).
* **Wishlist & Request Management:** Save books to a wishlist, send `BUY`, `BORROW`, or `EXCHANGE` offers, and manage incoming/sent requests (`src/RequestsPanel.jsx`).

## Tech Stack

* **Frontend:** React, Vite, `react-router-dom`, `axios`
* **Backend:** Node.js, Express, MongoDB
* **Authentication:** Bearer token authentication stored on the client (`localStorage`)

## Project Structure

```text
frontend/
  src/
    components/
      SmartBookAssistant.jsx
    utils/
      smartBookAi.js
    App.jsx
    BookDetails.jsx
    AddBook.jsx
    AuthPage.jsx
    RequestsPanel.jsx
    App.css