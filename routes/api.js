const express = require("express");
const authController = require("../controller/authController");
const categoryController = require("../controller/categoryController");
const bookController = require("../controller/bookController");
const readingSessionController = require("../controller/readingSessionController");
const journalController = require("../controller/journalController");
const reviewController = require("../controller/reviewController");
const chatbotController = require("../controller/chatbotController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.post("/auth/register", authController.register);
router.post("/auth/login", authController.login);
router.post("/auth/refresh", authController.refresh);
router.post("/auth/logout", authMiddleware, authorizeRoles("user"), authController.logout);
router.get("/auth/me", authMiddleware, authorizeRoles("user"), authController.getProfile);

router.get("/categories", authMiddleware, authorizeRoles("user"), categoryController.getCategories);
router.get("/categories/:id", authMiddleware, authorizeRoles("user"), categoryController.getCategoryById);
router.post("/categories", authMiddleware, authorizeRoles("user"), categoryController.createCategory);
router.put("/categories/:id", authMiddleware, authorizeRoles("user"), categoryController.updateCategory);
router.delete("/categories/:id", authMiddleware, authorizeRoles("user"), categoryController.deleteCategory);

router.get("/books/search-external", authMiddleware, authorizeRoles("user"), bookController.searchGoogleBooks);
router.get("/books", authMiddleware, authorizeRoles("user"), bookController.getBooks);
router.get("/books/:id", authMiddleware, authorizeRoles("user"), bookController.getBookById);
router.post("/books", authMiddleware, authorizeRoles("user"), bookController.createBook);
router.put("/books/:id", authMiddleware, authorizeRoles("user"), bookController.updateBook);
router.delete("/books/:id", authMiddleware, authorizeRoles("user"), bookController.deleteBook);

router.get("/reading-sessions", authMiddleware, authorizeRoles("user"), readingSessionController.getReadingSessions);
router.get("/reading-sessions/:id", authMiddleware, authorizeRoles("user"), readingSessionController.getReadingSessionById);
router.post("/reading-sessions", authMiddleware, authorizeRoles("user"), readingSessionController.createReadingSession);
router.put("/reading-sessions/:id", authMiddleware, authorizeRoles("user"), readingSessionController.updateReadingSession);
router.delete("/reading-sessions/:id", authMiddleware, authorizeRoles("user"), readingSessionController.deleteReadingSession);

router.get("/journals", authMiddleware, authorizeRoles("user"), journalController.getJournals);
router.get("/journals/:id", authMiddleware, authorizeRoles("user"), journalController.getJournalById);
router.post("/journals", authMiddleware, authorizeRoles("user"), journalController.createJournal);
router.put("/journals/:id", authMiddleware, authorizeRoles("user"), journalController.updateJournal);
router.delete("/journals/:id", authMiddleware, authorizeRoles("user"), journalController.deleteJournal);

router.get("/reviews", authMiddleware, authorizeRoles("user"), reviewController.getReviews);
router.get("/reviews/:id", authMiddleware, authorizeRoles("user"), reviewController.getReviewById);
router.post("/reviews", authMiddleware, authorizeRoles("user"), reviewController.createReview);
router.put("/reviews/:id", authMiddleware, authorizeRoles("user"), reviewController.updateReview);
router.delete("/reviews/:id", authMiddleware, authorizeRoles("user"), reviewController.deleteReview);

router.post("/chatbot", authMiddleware, authorizeRoles("user"), chatbotController.chat);

module.exports = router;
