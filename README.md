# BookBridge

BookBridge is a student-oriented book-sharing web application built with the MERN stack. It lets students browse available books, sign in, and list their own books with title, author, price (`₹`), category, condition, and live cover image previews.

## Live Demo

- **Frontend:** https://bookbridge-frontend-0giy.onrender.com
- **Backend API:** https://bookbridge-backend-4w8m.onrender.com

## Key Features

- Browse shared books with category and condition details
- User authentication with `localStorage` bearer token support
- Add new books with live cover image URL previews and form validation
- Separate `backend` and `frontend` project structure for clean deployment

## Tech Stack

- **Frontend:** React, Vite, `react-router-dom`, `axios`, CSS
- **Backend:** Node.js, Express, MongoDB
- **Deployment:** Render (Static Site for Frontend, Web Service for Backend)

## Project Structure

```text
bookbridge/
├── backend/
│   └── server.js
└── frontend/
    ├── public/
    └── src/
        ├── components/
        │   └── SmartBookAssistant.jsx
        ├── utils/
        ├── AddBook.jsx
        ├── App.jsx
        ├── AuthPage.jsx
        ├── BookDetails.jsx
        └── RequestsPanel.jsx
```
