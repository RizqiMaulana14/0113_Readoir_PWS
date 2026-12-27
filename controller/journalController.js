const { Op } = require("sequelize");
const { JournalEntry, Book } = require("../models");
const {
  HAS_ALNUM_REGEX,
  parsePositiveInt,
  trimOrNull,
  isValidDateString,
  getTodayLocalString
} = require("../utils/validation");

const BOOK_SUMMARY_ATTRIBUTES = [
  "id_book",
  "judul",
  "penulis",
  "jumlah_halaman",
  "cover_url",
  "status_baca"
];

const validateJournalInput = (body, requireBookId = true) => {
  let idBook = null;
  if (body.id_book !== undefined || requireBookId) {
    idBook = parsePositiveInt(body.id_book);
    if (!idBook) {
      return { error: "id_book wajib diisi dan harus berupa angka valid" };
    }
  }

  const judulJurnal = trimOrNull(body.judul_jurnal);
  if (!judulJurnal) {
    return { error: "Judul jurnal wajib diisi" };
  }
  if (judulJurnal.length < 2 || !HAS_ALNUM_REGEX.test(judulJurnal)) {
    return {
      error: "Judul jurnal minimal 2 karakter dan mengandung huruf atau angka"
    };
  }
  if (judulJurnal.length > 200) {
    return { error: "Judul jurnal maksimal 200 karakter" };
  }

  const isiCatatan = trimOrNull(body.isi_catatan);
  if (!isiCatatan) {
    return { error: "Isi catatan wajib diisi" };
  }
  if (isiCatatan.length < 2) {
    return { error: "Isi catatan minimal 2 karakter" };
  }
  if (isiCatatan.length > 10000) {
    return { error: "Isi catatan maksimal 10.000 karakter" };
  }

  const kutipan = trimOrNull(body.kutipan);

  let halamanKutipan = null;
  if (
    body.halaman_kutipan !== undefined &&
    body.halaman_kutipan !== null &&
    body.halaman_kutipan !== ""
  ) {
    if (!kutipan) {
      return {
        error: "Isi teks kutipan terlebih dahulu jika ingin menyertakan halaman_kutipan"
      };
    }
    const parsedPage = Number(body.halaman_kutipan);
    if (!Number.isInteger(parsedPage) || parsedPage <= 0) {
      return { error: "halaman_kutipan harus berupa bilangan bulat positif (> 0)" };
    }
    halamanKutipan = parsedPage;
  }

  let tanggalDibuat = undefined;
  if (typeof body.tanggal_dibuat === "string" && body.tanggal_dibuat.trim()) {
    const rawDate = body.tanggal_dibuat.trim();
    if (!isValidDateString(rawDate)) {
      return { error: "Format tanggal_dibuat harus YYYY-MM-DD yang valid" };
    }
    if (rawDate > getTodayLocalString()) {
      return { error: "Tanggal dibuat tidak boleh melebihi hari ini" };
    }
    tanggalDibuat = rawDate;
  }

  return {
    data: {
      id_book: idBook,
      judul_jurnal: judulJurnal,
      isi_catatan: isiCatatan,
      kutipan,
      halaman_kutipan: halamanKutipan,
      tanggal_dibuat: tanggalDibuat
    }
  };
};

const fetchJournalByIdForUser = async (idJournal, idUser) => {
  return JournalEntry.findOne({
    where: { id_journal: idJournal },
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

const getJournals = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const idBook =
      req.query.id_book !== undefined ? parsePositiveInt(req.query.id_book) : null;

    if (req.query.id_book !== undefined && !idBook) {
      return res.status(400).json({
        success: false,
        message: "Parameter id_book tidak valid"
      });
    }

    const journalWhere = {};
    if (idBook) {
      journalWhere.id_book = idBook;
    }
    if (search) {
      journalWhere[Op.or] = [
        { judul_jurnal: { [Op.iLike]: `%${search}%` } },
        { isi_catatan: { [Op.iLike]: `%${search}%` } },
        { kutipan: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const journals = await JournalEntry.findAll({
      where: journalWhere,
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
        ["tanggal_dibuat", "DESC"],
        ["id_journal", "DESC"]
      ]
    });

    return res.status(200).json({
      success: true,
      data: journals.map((j) => j.toJSON())
    });
  } catch (err) {
    return next(err);
  }
};

const getJournalById = async (req, res, next) => {
  try {
    const idJournal = parsePositiveInt(req.params.id);
    if (!idJournal) {
      return res.status(400).json({
        success: false,
        message: "ID jurnal tidak valid"
      });
    }

    const journal = await fetchJournalByIdForUser(idJournal, req.user.id_user);
    if (!journal) {
      return res.status(404).json({
        success: false,
        message: "Jurnal tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      data: journal.toJSON()
    });
  } catch (err) {
    return next(err);
  }
};

const createJournal = async (req, res, next) => {
  try {
    const validation = validateJournalInput(req.body, true);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    const input = validation.data;
    const book = await Book.findOne({
      where: { id_book: input.id_book, id_user: req.user.id_user }
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Buku tidak ditemukan"
      });
    }

    if (
      input.halaman_kutipan !== null &&
      input.halaman_kutipan > book.jumlah_halaman
    ) {
      return res.status(400).json({
        success: false,
        message: `halaman_kutipan tidak boleh melebihi jumlah halaman buku (${book.jumlah_halaman})`
      });
    }

    const created = await JournalEntry.create({
      judul_jurnal: input.judul_jurnal,
      isi_catatan: input.isi_catatan,
      kutipan: input.kutipan,
      halaman_kutipan: input.halaman_kutipan,
      tanggal_dibuat: input.tanggal_dibuat || getTodayLocalString(),
      id_book: input.id_book
    });

    const fullJournal = await fetchJournalByIdForUser(
      created.id_journal,
      req.user.id_user
    );

    return res.status(201).json({
      success: true,
      message: "Catatan jurnal berhasil ditambahkan",
      data: fullJournal.toJSON()
    });
  } catch (err) {
    return next(err);
  }
};

const updateJournal = async (req, res, next) => {
  try {
    const idJournal = parsePositiveInt(req.params.id);
    if (!idJournal) {
      return res.status(400).json({
        success: false,
        message: "ID jurnal tidak valid"
      });
    }

    const validation = validateJournalInput(req.body, false);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    const input = validation.data;
    const existing = await JournalEntry.findOne({
      where: { id_journal: idJournal },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          required: true
        }
      ]
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Jurnal tidak ditemukan"
      });
    }

    const targetBookId = input.id_book || existing.id_book;
    const targetBook =
      targetBookId === existing.book.id_book
        ? existing.book
        : await Book.findOne({
            where: { id_book: targetBookId, id_user: req.user.id_user }
          });

    if (!targetBook) {
      return res.status(404).json({
        success: false,
        message: "Buku tujuan tidak ditemukan"
      });
    }

    if (
      input.halaman_kutipan !== null &&
      input.halaman_kutipan > targetBook.jumlah_halaman
    ) {
      return res.status(400).json({
        success: false,
        message: `halaman_kutipan tidak boleh melebihi jumlah halaman buku (${targetBook.jumlah_halaman})`
      });
    }

    await existing.update({
      judul_jurnal: input.judul_jurnal,
      isi_catatan: input.isi_catatan,
      kutipan: input.kutipan,
      halaman_kutipan: input.halaman_kutipan,
      tanggal_dibuat: input.tanggal_dibuat || existing.tanggal_dibuat,
      id_book: targetBookId
    });

    const updated = await fetchJournalByIdForUser(idJournal, req.user.id_user);

    return res.status(200).json({
      success: true,
      message: "Catatan jurnal berhasil diperbarui",
      data: updated.toJSON()
    });
  } catch (err) {
    return next(err);
  }
};

const deleteJournal = async (req, res, next) => {
  try {
    const idJournal = parsePositiveInt(req.params.id);
    if (!idJournal) {
      return res.status(400).json({
        success: false,
        message: "ID jurnal tidak valid"
      });
    }

    const existing = await JournalEntry.findOne({
      where: { id_journal: idJournal },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          required: true,
          attributes: ["id_book"]
        }
      ]
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Jurnal tidak ditemukan"
      });
    }

    const deletedData = {
      id_journal: existing.id_journal,
      judul_jurnal: existing.judul_jurnal
    };
    await existing.destroy();

    return res.status(200).json({
      success: true,
      message: "Catatan jurnal berhasil dihapus",
      data: deletedData
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getJournals,
  getJournalById,
  createJournal,
  updateJournal,
  deleteJournal
};
