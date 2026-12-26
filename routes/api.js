const express = require("express");
const authController = require("../controller/authController");
const categoryController = require("../controller/categoryController");
const bookController = require("../controller/bookController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// Auth & Authorization
router.post("/auth/register", authController.register);
router.post("/auth/login", authController.login);
router.post("/auth/refresh", authController.refresh);
router.post("/auth/logout", authMiddleware, authorizeRoles("user"), authController.logout);
router.get("/auth/me", authMiddleware, authorizeRoles("user"), authController.getProfile);

// 1. Category Management (CRUDS)
router.get("/categories", authMiddleware, authorizeRoles("user"), categoryController.getCategories);
router.get("/categories/:id", authMiddleware, authorizeRoles("user"), categoryController.getCategoryById);
router.post("/categories", authMiddleware, authorizeRoles("user"), categoryController.createCategory);
router.put("/categories/:id", authMiddleware, authorizeRoles("user"), categoryController.updateCategory);
router.delete("/categories/:id", authMiddleware, authorizeRoles("user"), categoryController.deleteCategory);

// 2. Digital Library / Books (CRUDS + External Search)
router.get("/books/search-external", authMiddleware, authorizeRoles("user"), bookController.searchGoogleBooks);
router.get("/books", authMiddleware, authorizeRoles("user"), bookController.getBooks);
router.get("/books/:id", authMiddleware, authorizeRoles("user"), bookController.getBookById);
router.post("/books", authMiddleware, authorizeRoles("user"), bookController.createBook);
router.put("/books/:id", authMiddleware, authorizeRoles("user"), bookController.updateBook);
router.delete("/books/:id", authMiddleware, authorizeRoles("user"), bookController.deleteBook);


module.exports = router;
