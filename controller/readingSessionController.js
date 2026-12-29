const { Op } = require("sequelize");
const { ReadingSession, Book, sequelize } = require("../models");
const {
  parsePositiveInt,
  isValidDateString,
  getTodayLocalString
} = require("../utils/validation");

const BOOK_SUMMARY_ATTRIBUTES = [
  "id_book",
  "judul",
  "penulis",
  "jumlah_halaman",
  "cover_url",
  "status_baca",
  "halaman_terakhir",
  "tanggal_selesai"
];

const validateSessionInput = (body, requireBookId = true) => {
  let idBook = null;
  if (body.id_book !== undefined || requireBookId) {
    idBook = parsePositiveInt(body.id_book);
    if (!idBook) {
      return { error: "id_book wajib diisi dan harus berupa angka valid" };
    }
  }

  const tanggalRaw =
    typeof body.tanggal_membaca === "string" && body.tanggal_membaca.trim()
      ? body.tanggal_membaca.trim()
      : getTodayLocalString();

  if (!isValidDateString(tanggalRaw)) {
    return { error: "Format tanggal_membaca harus YYYY-MM-DD yang valid" };
  }
  if (tanggalRaw > getTodayLocalString()) {
    return { error: "Tanggal membaca tidak boleh melebihi hari ini" };
  }

  const halamanAwal = Number(body.halaman_awal);
  const halamanAkhir = Number(body.halaman_akhir);

  if (!Number.isInteger(halamanAwal) || halamanAwal < 0) {
    return { error: "halaman_awal harus berupa bilangan bulat >= 0" };
  }
  if (!Number.isInteger(halamanAkhir) || halamanAkhir < 0) {
    return { error: "halaman_akhir harus berupa bilangan bulat >= 0" };
  }
  if (halamanAkhir < halamanAwal) {
    return { error: "halaman_akhir tidak boleh lebih kecil daripada halaman_awal" };
  }

  let durasiMenit = null;
  if (
    body.durasi_menit !== undefined &&
    body.durasi_menit !== null &&
    body.durasi_menit !== ""
  ) {
    const parsedDurasi = Number(body.durasi_menit);
    if (!Number.isInteger(parsedDurasi) || parsedDurasi < 1 || parsedDurasi > 1440) {
      return {
        error: "durasi_menit harus antara 1 hingga 1440 menit (maksimal 24 jam)"
      };
    }
    durasiMenit = parsedDurasi;
  }

  return {
    data: {
      id_book: idBook,
      tanggal_membaca: tanggalRaw,
      halaman_awal: halamanAwal,
      halaman_akhir: halamanAkhir,
      jumlah_halaman_dibaca: halamanAkhir - halamanAwal,
      durasi_menit: durasiMenit
    }
  };
};

const checkSessionChronology = (
  existingSessions,
  tanggalMembaca,
  halamanAwal,
  halamanAkhir
) => {
  for (const other of existingSessions) {
    const otherDate = String(other.tanggal_membaca);
    const otherStart = Number(other.halaman_awal);
    const otherEnd = Number(other.halaman_akhir);

    const isLaterInBook =
      (halamanAkhir > otherEnd && halamanAwal >= otherStart) ||
      (halamanAwal >= otherEnd && halamanAkhir > otherStart);

    if (isLaterInBook && tanggalMembaca < otherDate) {
      return `Tanggal membaca tidak boleh lebih awal dari sesi halaman sebelumnya (${otherStart}–${otherEnd} pada ${otherDate})`;
    }

    const isEarlierInBook =
      (halamanAkhir < otherEnd && halamanAwal <= otherStart) ||
      (halamanAkhir <= otherStart && halamanAwal < otherEnd);

    if (isEarlierInBook && tanggalMembaca > otherDate) {
      return `Tanggal membaca tidak boleh lebih baru dari sesi halaman selanjutnya (${otherStart}–${otherEnd} pada ${otherDate})`;
    }
  }
  return null;
};

const validateSessionChronology = async (
  idBook,
  tanggalMembaca,
  halamanAwal,
  halamanAkhir,
  excludeSessionId,
  transaction
) => {
  const where = { id_book: idBook };
  if (excludeSessionId) {
    where.id_session = { [Op.ne]: excludeSessionId };
  }

  const existingSessions = await ReadingSession.findAll({
    where,
    attributes: ["id_session", "tanggal_membaca", "halaman_awal", "halaman_akhir"],
    order: [
      ["tanggal_membaca", "ASC"],
      ["halaman_awal", "ASC"]
    ],
    transaction
  });

  return checkSessionChronology(
    existingSessions,
    tanggalMembaca,
    halamanAwal,
    halamanAkhir
  );
};

const recalculateBookProgress = async (bookInstance, transaction) => {
  const sessions = await ReadingSession.findAll({
    where: { id_book: bookInstance.id_book },
    attributes: ["halaman_akhir", "tanggal_membaca"],
    order: [
      ["halaman_akhir", "DESC"],
      ["tanggal_membaca", "DESC"]
    ],
    transaction
  });

  if (sessions.length === 0) {
    const nextStatus =
      bookInstance.status_baca === "DNF" ? "DNF" : "Want to Read";
    await bookInstance.update(
      {
        halaman_terakhir: 0,
        status_baca: nextStatus,
        tanggal_selesai: null
      },
      { transaction }
    );
    return;
  }

  const maxPage = Math.min(
    sessions[0].halaman_akhir,
    bookInstance.jumlah_halaman
  );

  let nextStatus = bookInstance.status_baca;
  let nextTanggalSelesai = bookInstance.tanggal_selesai;

  if (maxPage >= bookInstance.jumlah_halaman) {
    nextStatus = "Completed";
    nextTanggalSelesai =
      bookInstance.tanggal_selesai || sessions[0].tanggal_membaca;
  } else {
    if (
      bookInstance.status_baca === "Want to Read" ||
      bookInstance.status_baca === "Completed"
    ) {
      nextStatus = "Currently Reading";
    }
    nextTanggalSelesai = null;
  }

  await bookInstance.update(
    {
      halaman_terakhir: maxPage,
      status_baca: nextStatus,
      tanggal_selesai: nextTanggalSelesai
    },
    { transaction }
  );
};

const fetchSessionByIdForUser = async (idSession, idUser) => {
  return ReadingSession.findOne({
    where: { id_session: idSession },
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

const getReadingSessions = async (req, res, next) => {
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

    const where = {};
    if (idBook) {
      where.id_book = idBook;
    }

    if (search) {
      where[Op.or] = [
        { "$book.judul$": { [Op.iLike]: `%${search}%` } },
        { "$book.penulis$": { [Op.iLike]: `%${search}%` } },
        sequelize.where(
          sequelize.cast(sequelize.col("ReadingSession.tanggal_membaca"), "TEXT"),
          { [Op.iLike]: `%${search}%` }
        )
      ];
    }

    const sessions = await ReadingSession.findAll({
      where,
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
        ["tanggal_membaca", "DESC"],
        ["id_session", "DESC"]
      ]
    });

    return res.status(200).json({
      success: true,
      data: sessions.map((s) => s.toJSON())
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

    const session = await fetchSessionByIdForUser(idSession, req.user.id_user);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sesi membaca tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      data: session.toJSON()
    });
  } catch (err) {
    return next(err);
  }
};

const createReadingSession = async (req, res, next) => {
  const validation = validateSessionInput(req.body, true);
  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error
    });
  }

  const input = validation.data;
  const transaction = await sequelize.transaction();

  try {
    const book = await Book.findOne({
      where: { id_book: input.id_book, id_user: req.user.id_user },
      transaction
    });

    if (!book) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Buku tidak ditemukan"
      });
    }

    if (input.halaman_akhir > book.jumlah_halaman) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `halaman_akhir tidak boleh melebihi jumlah halaman buku (${book.jumlah_halaman})`
      });
    }

    const chronologyError = await validateSessionChronology(
      input.id_book,
      input.tanggal_membaca,
      input.halaman_awal,
      input.halaman_akhir,
      null,
      transaction
    );
    if (chronologyError) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: chronologyError
      });
    }

    const created = await ReadingSession.create(
      {
        tanggal_membaca: input.tanggal_membaca,
        halaman_awal: input.halaman_awal,
        halaman_akhir: input.halaman_akhir,
        jumlah_halaman_dibaca: input.jumlah_halaman_dibaca,
        durasi_menit: input.durasi_menit,
        id_book: input.id_book
      },
      { transaction }
    );

    await recalculateBookProgress(book, transaction);
    await transaction.commit();

    const fullSession = await fetchSessionByIdForUser(
      created.id_session,
      req.user.id_user
    );

    return res.status(201).json({
      success: true,
      message: "Sesi membaca berhasil dicatat",
      data: fullSession.toJSON()
    });
  } catch (err) {
    await transaction.rollback();
    return next(err);
  }
};

const updateReadingSession = async (req, res, next) => {
  const idSession = parsePositiveInt(req.params.id);
  if (!idSession) {
    return res.status(400).json({
      success: false,
      message: "ID sesi membaca tidak valid"
    });
  }

  const validation = validateSessionInput(req.body, false);
  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error
    });
  }

  const input = validation.data;
  const transaction = await sequelize.transaction();

  try {
    const existing = await ReadingSession.findOne({
      where: { id_session: idSession },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          required: true
        }
      ],
      transaction
    });

    if (!existing) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Sesi membaca tidak ditemukan"
      });
    }

    const oldBook = existing.book;
    const targetBookId = input.id_book || oldBook.id_book;
    const targetBook =
      targetBookId === oldBook.id_book
        ? oldBook
        : await Book.findOne({
            where: { id_book: targetBookId, id_user: req.user.id_user },
            transaction
          });

    if (!targetBook) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Buku tujuan tidak ditemukan"
      });
    }

    if (input.halaman_akhir > targetBook.jumlah_halaman) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `halaman_akhir tidak boleh melebihi jumlah halaman buku (${targetBook.jumlah_halaman})`
      });
    }

    const chronologyError = await validateSessionChronology(
      targetBookId,
      input.tanggal_membaca,
      input.halaman_awal,
      input.halaman_akhir,
      idSession,
      transaction
    );
    if (chronologyError) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: chronologyError
      });
    }

    await existing.update(
      {
        tanggal_membaca: input.tanggal_membaca,
        halaman_awal: input.halaman_awal,
        halaman_akhir: input.halaman_akhir,
        jumlah_halaman_dibaca: input.jumlah_halaman_dibaca,
        durasi_menit: input.durasi_menit,
        id_book: targetBookId
      },
      { transaction }
    );

    if (oldBook.id_book !== targetBook.id_book) {
      await recalculateBookProgress(oldBook, transaction);
    }
    await recalculateBookProgress(targetBook, transaction);

    await transaction.commit();

    const updated = await fetchSessionByIdForUser(idSession, req.user.id_user);

    return res.status(200).json({
      success: true,
      message: "Sesi membaca berhasil diperbarui",
      data: updated.toJSON()
    });
  } catch (err) {
    await transaction.rollback();
    return next(err);
  }
};

const deleteReadingSession = async (req, res, next) => {
  const idSession = parsePositiveInt(req.params.id);
  if (!idSession) {
    return res.status(400).json({
      success: false,
      message: "ID sesi membaca tidak valid"
    });
  }

  const transaction = await sequelize.transaction();
  try {
    const existing = await ReadingSession.findOne({
      where: { id_session: idSession },
      include: [
        {
          model: Book,
          as: "book",
          where: { id_user: req.user.id_user },
          required: true
        }
      ],
      transaction
    });

    if (!existing) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Sesi membaca tidak ditemukan"
      });
    }

    const book = existing.book;
    await existing.destroy({ transaction });
    await recalculateBookProgress(book, transaction);
    await transaction.commit();

    return res.status(200).json({
      success: true,
      message: "Sesi membaca berhasil dihapus",
      data: { id_session: idSession, id_book: book.id_book }
    });
  } catch (err) {
    await transaction.rollback();
    return next(err);
  }
};

module.exports = {
  getReadingSessions,
  getReadingSessionById,
  createReadingSession,
  updateReadingSession,
  deleteReadingSession,
  checkSessionChronology
};
