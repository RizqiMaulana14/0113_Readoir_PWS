const { Op } = require("sequelize");
const { ReadingSession, Book } = require("../models");
const {
  parsePositiveInt,
  parseOptionalInt,
  isValidDateString
} = require("../utils/validation");

const getReadingSessions = async (req, res, next) => {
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

    const sessionWhere = {};
    if (idBook) {
      sessionWhere.id_book = idBook;
    }

    const bookWhere = { id_user: req.user.id_user };
    if (search) {
      bookWhere[Op.or] = [
        { judul: { [Op.iLike]: `%${search}%` } },
        { penulis: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const sessions = await ReadingSession.findAll({
      where: sessionWhere,
      include: [
        {
          model: Book,
          as: "book",
          where: bookWhere,
          attributes: ["id_book", "judul", "penulis", "jumlah_halaman"]
        }
      ],
      order: [
        ["tanggal_membaca", "DESC"],
        ["id_session", "DESC"]
      ]
    });

    return res.status(200).json({
      success: true,
      data: sessions
    });
  } catch (err) {
    return next(err);
  }
};

const getReadingSessionById = async (req, res, next) => {
  try {
    const idSession = parsePositiveInt(req.params.id);
    if (!idSession) {
      return res.status(400).json({
        success: false,
        message: "ID sesi membaca tidak valid"
      });
    }

    const session = await ReadingSession.findOne({
      where: { id_session: idSession },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          attributes: ["id_book", "judul", "penulis", "jumlah_halaman"]
        }
      ]
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sesi membaca tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      data: session
    });
  } catch (err) {
    return next(err);
  }
};

const validateSessionBody = (body, book) => {
  const tanggalMembaca =
    typeof body.tanggal_membaca === "string" && body.tanggal_membaca.trim()
      ? body.tanggal_membaca.trim()
      : new Date().toISOString().slice(0, 10);

  if (!isValidDateString(tanggalMembaca)) {
    return { error: "Format tanggal_membaca harus YYYY-MM-DD" };
  }

  const halamanAwal = Number(body.halaman_awal);
  const halamanAkhir = Number(body.halaman_akhir);

  if (!Number.isInteger(halamanAwal) || halamanAwal < 0) {
    return { error: "halaman_awal harus berupa bilangan bulat >= 0" };
  }

  if (!Number.isInteger(halamanAkhir) || halamanAkhir < halamanAwal) {
    return {
      error: "halaman_akhir harus berupa bilangan bulat >= halaman_awal"
    };
  }

  if (halamanAkhir > book.jumlah_halaman) {
    return {
      error: "halaman_akhir tidak boleh melebihi jumlah halaman buku"
    };
  }

  const durasiMenit = parseOptionalInt(body.durasi_menit);
  if (Number.isNaN(durasiMenit)) {
    return { error: "durasi_menit harus berupa bilangan bulat" };
  }
  if (durasiMenit !== null && durasiMenit < 0) {
    return { error: "durasi_menit harus >= 0" };
  }

  return {
    data: {
      tanggal_membaca: tanggalMembaca,
      halaman_awal: halamanAwal,
      halaman_akhir: halamanAkhir,
      jumlah_halaman_dibaca: halamanAkhir - halamanAwal,
      durasi_menit: durasiMenit
    }
  };
};

const createReadingSession = async (req, res, next) => {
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

    const validation = validateSessionBody(req.body, book);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    const session = await ReadingSession.create({
      ...validation.data,
      id_book: idBook
    });

    if (validation.data.halaman_akhir > book.halaman_terakhir) {
      const nextStatus =
        validation.data.halaman_akhir === book.jumlah_halaman
          ? "Completed"
          : book.status_baca === "Want to Read"
            ? "Currently Reading"
            : book.status_baca;

      await book.update({
        halaman_terakhir: validation.data.halaman_akhir,
        status_baca: nextStatus,
        tanggal_selesai:
          nextStatus === "Completed"
            ? book.tanggal_selesai || validation.data.tanggal_membaca
            : book.tanggal_selesai
      });
    }

    return res.status(201).json({
      success: true,
      message: "Sesi membaca berhasil dicatat",
      data: session
    });
  } catch (err) {
    return next(err);
  }
};

const updateReadingSession = async (req, res, next) => {
  try {
    const idSession = parsePositiveInt(req.params.id);
    if (!idSession) {
      return res.status(400).json({
        success: false,
        message: "ID sesi membaca tidak valid"
      });
    }

    const existing = await ReadingSession.findOne({
      where: { id_session: idSession },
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
        message: "Sesi membaca tidak ditemukan"
      });
    }

    const validation = validateSessionBody(req.body, existing.book);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    await existing.update(validation.data);

    return res.status(200).json({
      success: true,
      message: "Sesi membaca berhasil diperbarui",
      data: existing
    });
  } catch (err) {
    return next(err);
  }
};

const deleteReadingSession = async (req, res, next) => {
  try {
    const idSession = parsePositiveInt(req.params.id);
    if (!idSession) {
      return res.status(400).json({
        success: false,
        message: "ID sesi membaca tidak valid"
      });
    }

    const existing = await ReadingSession.findOne({
      where: { id_session: idSession },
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
        message: "Sesi membaca tidak ditemukan"
      });
    }

    const deletedData = { id_session: existing.id_session };
    await existing.destroy();

    return res.status(200).json({
      success: true,
      message: "Sesi membaca berhasil dihapus",
      data: deletedData
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getReadingSessions,
  getReadingSessionById,
  createReadingSession,
  updateReadingSession,
  deleteReadingSession
};
