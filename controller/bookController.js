const { Op } = require("sequelize");
const {
  Book,
  Category,
  Review,
  JournalEntry,
  ReadingSession,
  sequelize
} = require("../models");
const {
  HAS_LETTER_REGEX,
  HAS_ALNUM_REGEX,
  parsePositiveInt,
  parseOptionalInt,
  trimOrNull,
  isValidHttpUrl
} = require("../utils/validation");

const MAX_BOOK_PAGES = 50000;
const VALID_STATUSES = [
  "Want to Read",
  "Currently Reading",
  "Completed",
  "DNF"
];

const normalizeCoverUrl = (url) => {
  if (!url) return null;
  return url.replace(/^http:\/\//i, "https://");
};

const parseCategoryIds = (raw) => {
  if (!Array.isArray(raw)) return null;
  const parsed = raw.map((item) => parsePositiveInt(item));
  if (parsed.some((id) => id === null)) {
    return NaN;
  }
  return [...new Set(parsed)];
};

const formatBookResponse = (bookInstance) => {
  const book = bookInstance.toJSON();
  const totalPages = book.jumlah_halaman || 0;
  const lastPage = book.halaman_terakhir || 0;
  const persentaseProgres =
    totalPages > 0 ? Math.min(100, Math.round((lastPage / totalPages) * 100)) : 0;

  const categories = Array.isArray(book.categories)
    ? [...book.categories].sort((a, b) =>
        a.nama_kategori.localeCompare(b.nama_kategori)
      )
    : [];

  return {
    ...book,
    persentase_progres: persentaseProgres,
    categories
  };
};

const validateBookInput = (body, defaultStatus = "Want to Read") => {
  const judul = trimOrNull(body.judul);
  const penulis = trimOrNull(body.penulis);
  const penerbit = trimOrNull(body.penerbit);
  const bahasa = trimOrNull(body.bahasa);
  const rawCoverUrl = trimOrNull(body.cover_url);

  if (rawCoverUrl && !isValidHttpUrl(rawCoverUrl)) {
    return {
      error: "URL sampul harus berupa tautan http:// atau https:// yang valid"
    };
  }
  const coverUrl = normalizeCoverUrl(rawCoverUrl);

  if (!judul) {
    return { error: "Judul buku wajib diisi" };
  }
  if (!HAS_ALNUM_REGEX.test(judul)) {
    return { error: "Judul buku harus mengandung huruf atau angka" };
  }
  if (judul.length > 255) {
    return { error: "Judul buku maksimal 255 karakter" };
  }
  if (!penulis) {
    return { error: "Nama penulis wajib diisi" };
  }
  if (penulis.length < 2 || !HAS_LETTER_REGEX.test(penulis)) {
    return { error: "Nama penulis minimal 2 karakter dan harus mengandung huruf" };
  }
  if (penulis.length > 150) {
    return { error: "Nama penulis maksimal 150 karakter" };
  }
  if (penerbit && (penerbit.length < 2 || !HAS_LETTER_REGEX.test(penerbit))) {
    return {
      error: "Nama penerbit minimal 2 karakter dan harus mengandung huruf"
    };
  }
  if (penerbit && penerbit.length > 100) {
    return { error: "Nama penerbit maksimal 100 karakter" };
  }
  if (bahasa && (bahasa.length < 2 || !HAS_LETTER_REGEX.test(bahasa))) {
    return { error: "Bahasa minimal 2 karakter dan harus mengandung huruf" };
  }
  if (bahasa && bahasa.length > 50) {
    return { error: "Bahasa maksimal 50 karakter" };
  }

  const maxAllowedYear = new Date().getFullYear() + 1;
  const tahunTerbit = parseOptionalInt(body.tahun_terbit);
  if (Number.isNaN(tahunTerbit)) {
    return { error: "Tahun terbit harus berupa angka" };
  }
  if (
    tahunTerbit !== null &&
    (tahunTerbit < 1000 || tahunTerbit > maxAllowedYear)
  ) {
    return {
      error: `Tahun terbit harus berada di antara 1000 hingga ${maxAllowedYear}`
    };
  }

  const jumlahHalaman = Number(body.jumlah_halaman);
  if (
    !Number.isInteger(jumlahHalaman) ||
    jumlahHalaman <= 0 ||
    jumlahHalaman > MAX_BOOK_PAGES
  ) {
    return {
      error: `Jumlah halaman wajib diisi (1 hingga ${MAX_BOOK_PAGES} halaman)`
    };
  }

  let statusBaca =
    typeof body.status_baca === "string" && body.status_baca.trim()
      ? body.status_baca.trim()
      : defaultStatus;
  if (!VALID_STATUSES.includes(statusBaca)) {
    return {
      error: `Status baca harus salah satu dari: ${VALID_STATUSES.join(", ")}`
    };
  }

  const hasExplicitLastPage =
    body.halaman_terakhir !== undefined &&
    body.halaman_terakhir !== null &&
    body.halaman_terakhir !== "";

  let halamanTerakhirRaw = hasExplicitLastPage
    ? Number(body.halaman_terakhir)
    : 0;

  if (!Number.isInteger(halamanTerakhirRaw) || halamanTerakhirRaw < 0) {
    return { error: "Halaman terakhir harus berupa bilangan bulat >= 0" };
  }
  if (halamanTerakhirRaw > jumlahHalaman) {
    return {
      error: "Halaman terakhir tidak boleh melebihi jumlah halaman buku"
    };
  }

  if (statusBaca !== "DNF") {
    if (halamanTerakhirRaw === jumlahHalaman) {
      statusBaca = "Completed";
    } else if (halamanTerakhirRaw > 0 && statusBaca === "Want to Read") {
      statusBaca = "Currently Reading";
    } else if (!hasExplicitLastPage && statusBaca === "Completed") {
      halamanTerakhirRaw = jumlahHalaman;
    }
  }

  let categoryIds = undefined;
  if (body.category_ids !== undefined) {
    const parsedIds = parseCategoryIds(body.category_ids);
    if (parsedIds === null || Number.isNaN(parsedIds)) {
      return { error: "category_ids harus berupa array ID kategori yang valid" };
    }
    categoryIds = parsedIds;
  }

  return {
    data: {
      judul,
      penulis,
      penerbit,
      tahun_terbit: tahunTerbit,
      jumlah_halaman: jumlahHalaman,
      bahasa,
      status_baca: statusBaca,
      cover_url: coverUrl,
      halaman_terakhir: halamanTerakhirRaw,
      category_ids: categoryIds
    }
  };
};

const fetchBookByIdWithRelations = async (
  idBook,
  idUser,
  includeReview = false
) => {
  const include = [
    {
      model: Category,
      as: "categories",
      attributes: ["id_category", "nama_kategori"],
      through: { attributes: [] }
    }
  ];

  if (includeReview) {
    include.push({
      model: Review,
      as: "review",
      attributes: ["id_review", "rating", "ulasan", "tanggal_ulasan", "id_book"]
    });
  }

  const book = await Book.findOne({
    where: { id_book: idBook, id_user: idUser },
    include
  });

  if (!book) return null;

  const formatted = formatBookResponse(book);
  if (includeReview) {
    formatted.review = formatted.review || null;
  }
  return formatted;
};

const syncBookCategories = async (bookInstance, idUser, categoryIds, transaction) => {
  if (categoryIds === undefined) return;
  if (categoryIds.length === 0) {
    await bookInstance.setCategories([], { transaction });
    return;
  }

  const ownedCategories = await Category.findAll({
    where: {
      id_user: idUser,
      id_category: { [Op.in]: categoryIds }
    },
    transaction
  });

  if (ownedCategories.length !== categoryIds.length) {
    const err = new Error(
      "Terdapat kategori yang tidak ditemukan atau bukan milik akun ini"
    );
    err.statusCode = 400;
    throw err;
  }

  await bookInstance.setCategories(ownedCategories, { transaction });
};

const searchGoogleBooks = async (req, res, next) => {
  try {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!query) {
      return res.status(400).json({
        success: false,
        message: "Kata kunci pencarian (q) wajib diisi"
      });
    }

    const url = new URL("https://www.googleapis.com/books/v1/volumes");
    url.searchParams.set("q", query);
    url.searchParams.set("maxResults", "15");
    if (process.env.GOOGLE_BOOKS_API_KEY) {
      url.searchParams.set("key", process.env.GOOGLE_BOOKS_API_KEY);
    }

    let response;
    try {
      response = await fetch(url.toString());
    } catch (fetchErr) {
      return res.status(502).json({
        success: false,
        message: "Gagal menghubungi layanan Google Books API"
      });
    }

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        message: `Google Books API mengembalikan status ${response.status}`
      });
    }

    const payload = await response.json();
    const items = Array.isArray(payload.items) ? payload.items : [];

    const books = items.map((item) => {
      const info = item.volumeInfo || {};
      const yearMatch =
        typeof info.publishedDate === "string"
          ? info.publishedDate.match(/\b(\d{4})\b/)
          : null;
      const tahunTerbit = yearMatch ? Number(yearMatch[1]) : null;
      const pageCount =
        Number.isInteger(info.pageCount) && info.pageCount > 0
          ? info.pageCount
          : null;
      const rawCover =
        (info.imageLinks &&
          (info.imageLinks.thumbnail || info.imageLinks.smallThumbnail)) ||
        null;

      return {
        google_book_id: item.id || null,
        judul: info.title || "",
        penulis:
          Array.isArray(info.authors) && info.authors.length > 0
            ? info.authors.join(", ")
            : "Tidak diketahui",
        penerbit: info.publisher || null,
        tahun_terbit: tahunTerbit,
        jumlah_halaman: pageCount,
        bahasa: info.language || null,
        cover_url: normalizeCoverUrl(rawCover)
      };
    });

    return res.status(200).json({
      success: true,
      data: books
    });
  } catch (err) {
    return next(err);
  }
};

const getBooks = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const status =
      typeof req.query.status === "string" ? req.query.status.trim() : "";

    const where = { id_user: req.user.id_user };

    if (status && status.toLowerCase() !== "all") {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Filter status harus salah satu dari: ${VALID_STATUSES.join(", ")}`
        });
      }
      where.status_baca = status;
    }

    if (search) {
      where[Op.or] = [
        { judul: { [Op.iLike]: `%${search}%` } },
        { penulis: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const books = await Book.findAll({
      where,
      include: [
        {
          model: Category,
          as: "categories",
          attributes: ["id_category", "nama_kategori"],
          through: { attributes: [] }
        }
      ],
      order: [["id_book", "DESC"]]
    });

    return res.status(200).json({
      success: true,
      data: books.map(formatBookResponse)
    });
  } catch (err) {
    return next(err);
  }
};

const getBookById = async (req, res, next) => {
  try {
    const idBook = parsePositiveInt(req.params.id);
    if (!idBook) {
      return res.status(400).json({
        success: false,
        message: "ID buku tidak valid"
      });
    }

    const book = await fetchBookByIdWithRelations(idBook, req.user.id_user, true);
    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Buku tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      data: book
    });
  } catch (err) {
    return next(err);
  }
};

const createBook = async (req, res, next) => {
  const validation = validateBookInput(req.body);
  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error
    });
  }

  const input = validation.data;
  const transaction = await sequelize.transaction();

  try {
    const createdBook = await Book.create(
      {
        judul: input.judul,
        penulis: input.penulis,
        penerbit: input.penerbit,
        tahun_terbit: input.tahun_terbit,
        jumlah_halaman: input.jumlah_halaman,
        bahasa: input.bahasa,
        status_baca: input.status_baca,
        cover_url: input.cover_url,
        tanggal_selesai:
          input.status_baca === "Completed"
            ? sequelize.literal("CURRENT_DATE")
            : null,
        halaman_terakhir: input.halaman_terakhir,
        id_user: req.user.id_user
      },
      { transaction }
    );

    await syncBookCategories(
      createdBook,
      req.user.id_user,
      input.category_ids,
      transaction
    );

    await transaction.commit();

    const fullBook = await fetchBookByIdWithRelations(
      createdBook.id_book,
      req.user.id_user
    );

    return res.status(201).json({
      success: true,
      message: "Buku berhasil ditambahkan",
      data: fullBook
    });
  } catch (err) {
    await transaction.rollback();
    return next(err);
  }
};

const updateBook = async (req, res, next) => {
  const idBook = parsePositiveInt(req.params.id);
  if (!idBook) {
    return res.status(400).json({
      success: false,
      message: "ID buku tidak valid"
    });
  }

  const validation = validateBookInput(req.body);
  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error
    });
  }

  const input = validation.data;
  const transaction = await sequelize.transaction();

  try {
    const existingBook = await Book.findOne({
      where: { id_book: idBook, id_user: req.user.id_user },
      transaction
    });

    if (!existingBook) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Buku tidak ditemukan"
      });
    }

    if (input.jumlah_halaman < existingBook.jumlah_halaman) {
      const [maxSessionPage, maxQuotePage] = await Promise.all([
        ReadingSession.max("halaman_akhir", {
          where: { id_book: idBook },
          transaction
        }),
        JournalEntry.max("halaman_kutipan", {
          where: { id_book: idBook },
          transaction
        })
      ]);

      if (Number.isFinite(maxSessionPage) && input.jumlah_halaman < maxSessionPage) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `Jumlah halaman tidak boleh lebih kecil dari halaman akhir sesi membaca tercatat (${maxSessionPage})`
        });
      }

      if (Number.isFinite(maxQuotePage) && input.jumlah_halaman < maxQuotePage) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `Jumlah halaman tidak boleh lebih kecil dari halaman kutipan jurnal tercatat (${maxQuotePage})`
        });
      }
    }

    let tanggalSelesai = null;
    if (input.status_baca === "Completed") {
      tanggalSelesai =
        existingBook.status_baca === "Completed" && existingBook.tanggal_selesai
          ? existingBook.tanggal_selesai
          : sequelize.literal("CURRENT_DATE");
    }

    await existingBook.update(
      {
        judul: input.judul,
        penulis: input.penulis,
        penerbit: input.penerbit,
        tahun_terbit: input.tahun_terbit,
        jumlah_halaman: input.jumlah_halaman,
        bahasa: input.bahasa,
        status_baca: input.status_baca,
        cover_url: input.cover_url,
        tanggal_selesai: tanggalSelesai,
        halaman_terakhir: input.halaman_terakhir
      },
      { transaction }
    );

    await syncBookCategories(
      existingBook,
      req.user.id_user,
      input.category_ids,
      transaction
    );

    await transaction.commit();

    const updatedBook = await fetchBookByIdWithRelations(idBook, req.user.id_user);

    return res.status(200).json({
      success: true,
      message: "Data buku berhasil diperbarui",
      data: updatedBook
    });
  } catch (err) {
    await transaction.rollback();
    return next(err);
  }
};

const deleteBook = async (req, res, next) => {
  try {
    const idBook = parsePositiveInt(req.params.id);
    if (!idBook) {
      return res.status(400).json({
        success: false,
        message: "ID buku tidak valid"
      });
    }

    const existingBook = await Book.findOne({
      where: { id_book: idBook, id_user: req.user.id_user }
    });

    if (!existingBook) {
      return res.status(404).json({
        success: false,
        message: "Buku tidak ditemukan"
      });
    }

    const deletedData = {
      id_book: existingBook.id_book,
      judul: existingBook.judul
    };

    await existingBook.destroy();

    return res.status(200).json({
      success: true,
      message: "Buku berhasil dihapus",
      data: deletedData
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  searchGoogleBooks,
  getBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook
};
