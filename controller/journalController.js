const { Op } = require("sequelize");
const { JournalEntry, Book } = require("../models");
const {
  parsePositiveInt,
  parseOptionalInt,
  trimOrNull,
  isValidDateString
} = require("../utils/validation");

const getJournals = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const idBook = req.query.id_book ? parsePositiveInt(req.query.id_book) : null;

    if (req.query.id_book && !idBook) {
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
          attributes: ["id_book", "judul", "penulis"]
        }
      ],
      order: [
        ["tanggal_dibuat", "DESC"],
        ["id_journal", "DESC"]
      ]
    });

    return res.status(200).json({
      success: true,
      data: journals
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

    const journal = await JournalEntry.findOne({
      where: { id_journal: idJournal },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          attributes: ["id_book", "judul", "penulis"]
        }
      ]
    });

    if (!journal) {
      return res.status(404).json({
        success: false,
        message: "Jurnal tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      data: journal
    });
  } catch (err) {
    return next(err);
  }
};

const validateJournalBody = (body, book) => {
  const judulJurnal = trimOrNull(body.judul_jurnal);
  const isiCatatan = trimOrNull(body.isi_catatan);
  const kutipan = trimOrNull(body.kutipan);

  if (!judulJurnal) {
    return { error: "Judul jurnal wajib diisi" };
  }
  if (judulJurnal.length > 200) {
    return { error: "Judul jurnal maksimal 200 karakter" };
  }
  if (!isiCatatan) {
    return { error: "Isi catatan wajib diisi" };
  }

  const halamanKutipan = parseOptionalInt(body.halaman_kutipan);
  if (Number.isNaN(halamanKutipan)) {
    return { error: "halaman_kutipan harus berupa bilangan bulat" };
  }
  if (halamanKutipan !== null && halamanKutipan <= 0) {
    return { error: "halaman_kutipan harus lebih dari 0" };
  }
  if (halamanKutipan !== null && halamanKutipan > book.jumlah_halaman) {
    return {
      error: "halaman_kutipan tidak boleh melebihi jumlah halaman buku"
    };
  }

  const tanggalDibuat =
    typeof body.tanggal_dibuat === "string" && body.tanggal_dibuat.trim()
      ? body.tanggal_dibuat.trim()
      : new Date().toISOString().slice(0, 10);

  if (!isValidDateString(tanggalDibuat)) {
    return { error: "Format tanggal_dibuat harus YYYY-MM-DD" };
  }

  return {
    data: {
      judul_jurnal: judulJurnal,
      isi_catatan: isiCatatan,
      kutipan,
      halaman_kutipan: halamanKutipan,
      tanggal_dibuat: tanggalDibuat
    }
  };
};

const createJournal = async (req, res, next) => {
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

    const validation = validateJournalBody(req.body, book);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    const journal = await JournalEntry.create({
      ...validation.data,
      id_book: idBook
    });

    return res.status(201).json({
      success: true,
      message: "Catatan jurnal berhasil ditambahkan",
      data: journal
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

    const existing = await JournalEntry.findOne({
      where: { id_journal: idJournal },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user }
        }
      ]
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Jurnal tidak ditemukan"
      });
    }

    const validation = validateJournalBody(req.body, existing.book);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    await existing.update(validation.data);

    return res.status(200).json({
      success: true,
      message: "Catatan jurnal berhasil diperbarui",
      data: existing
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
