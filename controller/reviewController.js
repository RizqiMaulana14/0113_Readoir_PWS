const { Op } = require("sequelize");
const { Review, Book } = require("../models");
const {
  parsePositiveInt,
  trimOrNull,
  isValidDateString,
  getTodayLocalString
} = require("../utils/validation");

const BOOK_SUMMARY_ATTRIBUTES = [
  "id_book",
  "judul",
  "penulis",
  "cover_url",
  "status_baca",
  "jumlah_halaman",
  "halaman_terakhir"
];

const fetchReviewByIdForUser = async (idReview, idUser) => {
  return Review.findOne({
    where: { id_review: idReview },
    include: [
      {
        model: Book,
        as: "book",
        where: { id_user: idUser },
        required: true,
        attributes: BOOK_SUMMARY_ATTRIBUTES
      }
    ]
  });
};

const getReviews = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const ratingFilter =
      req.query.rating !== undefined && req.query.rating !== ""
        ? Number(req.query.rating)
        : null;

    if (
      ratingFilter !== null &&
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

    if (search) {
      reviewWhere[Op.or] = [
        { "$book.judul$": { [Op.iLike]: `%${search}%` } },
        { ulasan: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const reviews = await Review.findAll({
      where: reviewWhere,
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          required: true,
          attributes: BOOK_SUMMARY_ATTRIBUTES
        }
      ],
      order: [
        ["tanggal_ulasan", "DESC"],
        ["id_review", "DESC"]
      ]
    });

    return res.status(200).json({
      success: true,
      data: reviews.map((r) => r.toJSON())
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

    const review = await fetchReviewByIdForUser(idReview, req.user.id_user);
    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Ulasan tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      data: review.toJSON()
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
  if (ulasan && ulasan.length > 5000) {
    return { error: "Teks ulasan maksimal 5.000 karakter" };
  }

  const tanggalUlasan =
    typeof body.tanggal_ulasan === "string" && body.tanggal_ulasan.trim()
      ? body.tanggal_ulasan.trim()
      : getTodayLocalString();

  if (!isValidDateString(tanggalUlasan)) {
    return { error: "Format tanggal_ulasan harus YYYY-MM-DD yang valid" };
  }
  if (tanggalUlasan > getTodayLocalString()) {
    return { error: "Tanggal ulasan tidak boleh melebihi hari ini" };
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

    const validation = validateReviewBody(req.body);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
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

    const existingReview = await Review.findOne({
      where: { id_book: idBook },
      attributes: ["id_review"]
    });
    if (existingReview) {
      return res.status(409).json({
        success: false,
        message: "Buku ini sudah memiliki ulasan. Gunakan endpoint PUT untuk mengubahnya."
      });
    }

    const created = await Review.create({
      ...validation.data,
      id_book: idBook
    });

    const fullReview = await fetchReviewByIdForUser(
      created.id_review,
      req.user.id_user
    );

    return res.status(201).json({
      success: true,
      message: "Ulasan buku berhasil ditambahkan",
      data: fullReview.toJSON()
    });
  } catch (err) {
    if (
      err.name === "SequelizeUniqueConstraintError" ||
      (err.parent && err.parent.code === "23505")
    ) {
      return res.status(409).json({
        success: false,
        message: "Buku ini sudah memiliki ulasan. Gunakan endpoint PUT untuk mengubahnya."
      });
    }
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

    const validation = validateReviewBody(req.body);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    const existing = await fetchReviewByIdForUser(idReview, req.user.id_user);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Ulasan tidak ditemukan"
      });
    }

    await existing.update({
      rating: validation.data.rating,
      ulasan: validation.data.ulasan,
      tanggal_ulasan:
        typeof req.body.tanggal_ulasan === "string" && req.body.tanggal_ulasan.trim()
          ? validation.data.tanggal_ulasan
          : existing.tanggal_ulasan
    });

    const updated = await fetchReviewByIdForUser(idReview, req.user.id_user);

    return res.status(200).json({
      success: true,
      message: "Ulasan buku berhasil diperbarui",
      data: updated.toJSON()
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

    const existing = await fetchReviewByIdForUser(idReview, req.user.id_user);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Ulasan tidak ditemukan"
      });
    }

    const deletedData = {
      id_review: existing.id_review,
      id_book: existing.id_book
    };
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
