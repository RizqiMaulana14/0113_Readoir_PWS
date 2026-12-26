const { Op } = require("sequelize");
const { Review, Book } = require("../models");
const {
  parsePositiveInt,
  trimOrNull,
  isValidDateString
} = require("../utils/validation");

const getReviews = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const ratingFilter = req.query.rating ? Number(req.query.rating) : null;

    if (
      req.query.rating !== undefined &&
      (!Number.isInteger(ratingFilter) || ratingFilter < 1 || ratingFilter > 10)
    ) {
      return res.status(400).json({
        success: false,
        message: "Filter rating harus berupa bilangan bulat 1 sampai 10"
      });
    }

    const reviewWhere = {};
    if (ratingFilter !== null) {
      reviewWhere.rating = ratingFilter;
    }

    const bookWhere = { id_user: req.user.id_user };
    if (search) {
      reviewWhere[Op.or] = [{ ulasan: { [Op.iLike]: `%${search}%` } }];
    }

    const reviews = await Review.findAll({
      where: reviewWhere,
      include: [
        {
          model: Book,
          as: "book",
          where: bookWhere,
          attributes: ["id_book", "judul", "penulis", "cover_url"]
        }
      ],
      order: [
        ["tanggal_ulasan", "DESC"],
        ["id_review", "DESC"]
      ]
    });

    return res.status(200).json({
      success: true,
      data: reviews
    });
  } catch (err) {
    return next(err);
  }
};

const getReviewById = async (req, res, next) => {
  try {
    const idReview = parsePositiveInt(req.params.id);
    if (!idReview) {
      return res.status(400).json({
        success: false,
        message: "ID review tidak valid"
      });
    }

    const review = await Review.findOne({
      where: { id_review: idReview },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          attributes: ["id_book", "judul", "penulis", "cover_url"]
        }
      ]
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Ulasan tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      data: review
    });
  } catch (err) {
    return next(err);
  }
};

const validateReviewBody = (body) => {
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
    return { error: "Rating wajib diisi dan harus bernilai 1 sampai 10" };
  }

  const ulasan = trimOrNull(body.ulasan);
  const tanggalUlasan =
    typeof body.tanggal_ulasan === "string" && body.tanggal_ulasan.trim()
      ? body.tanggal_ulasan.trim()
      : new Date().toISOString().slice(0, 10);

  if (!isValidDateString(tanggalUlasan)) {
    return { error: "Format tanggal_ulasan harus YYYY-MM-DD" };
  }

  return {
    data: {
      rating,
      ulasan,
      tanggal_ulasan: tanggalUlasan
    }
  };
};

const createReview = async (req, res, next) => {
  try {
    const idBook = parsePositiveInt(req.body.id_book);
    if (!idBook) {
      return res.status(400).json({
        success: false,
        message: "id_book wajib diisi dan harus berupa angka valid"
      });
    }

    const book = await Book.findOne({
      where: { id_book: idBook, id_user: req.user.id_user }
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Buku tidak ditemukan"
      });
    }

    const existingReview = await Review.findOne({ where: { id_book: idBook } });
    if (existingReview) {
      return res.status(409).json({
        success: false,
        message: "Buku ini sudah memiliki ulasan. Gunakan endpoint PUT untuk mengubahnya."
      });
    }

    const validation = validateReviewBody(req.body);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    const review = await Review.create({
      ...validation.data,
      id_book: idBook
    });

    return res.status(201).json({
      success: true,
      message: "Ulasan buku berhasil ditambahkan",
      data: review
    });
  } catch (err) {
    return next(err);
  }
};

const updateReview = async (req, res, next) => {
  try {
    const idReview = parsePositiveInt(req.params.id);
    if (!idReview) {
      return res.status(400).json({
        success: false,
        message: "ID review tidak valid"
      });
    }

    const existing = await Review.findOne({
      where: { id_review: idReview },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          attributes: ["id_book"]
        }
      ]
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Ulasan tidak ditemukan"
      });
    }

    const validation = validateReviewBody(req.body);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    await existing.update(validation.data);

    return res.status(200).json({
      success: true,
      message: "Ulasan buku berhasil diperbarui",
      data: existing
    });
  } catch (err) {
    return next(err);
  }
};

const deleteReview = async (req, res, next) => {
  try {
    const idReview = parsePositiveInt(req.params.id);
    if (!idReview) {
      return res.status(400).json({
        success: false,
        message: "ID review tidak valid"
      });
    }

    const existing = await Review.findOne({
      where: { id_review: idReview },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          attributes: ["id_book"]
        }
      ]
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Ulasan tidak ditemukan"
      });
    }

    const deletedData = { id_review: existing.id_review };
    await existing.destroy();

    return res.status(200).json({
      success: true,
      message: "Ulasan buku berhasil dihapus",
      data: deletedData
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getReviews,
  getReviewById,
  createReview,
  updateReview,
  deleteReview
};
