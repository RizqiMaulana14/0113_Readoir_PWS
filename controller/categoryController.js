const { Op } = require("sequelize");
const { Category, Book, sequelize } = require("../models");
const { parsePositiveInt, trimOrNull } = require("../utils/validation");

const getCategories = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    const where = { id_user: req.user.id_user };
    if (search) {
      where.nama_kategori = { [Op.iLike]: `%${search}%` };
    }

    const categories = await Category.findAll({
      where,
      include: [
        {
          model: Book,
          as: "books",
          attributes: ["id_book"],
          through: { attributes: [] }
        }
      ],
      order: [[sequelize.fn("LOWER", sequelize.col("nama_kategori")), "ASC"]]
    });

    const data = categories.map((cat) => {
      const json = cat.toJSON();
      return {
        id_category: json.id_category,
        nama_kategori: json.nama_kategori,
        id_user: json.id_user,
        jumlah_buku: Array.isArray(json.books) ? json.books.length : 0
      };
    });

    return res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    return next(err);
  }
};

const getCategoryById = async (req, res, next) => {
  try {
    const idCategory = parsePositiveInt(req.params.id);
    if (!idCategory) {
      return res.status(400).json({
        success: false,
        message: "ID kategori tidak valid"
      });
    }

    const category = await Category.findOne({
      where: { id_category: idCategory, id_user: req.user.id_user },
      include: [
        {
          model: Book,
          as: "books",
          through: { attributes: [] }
        }
      ]
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Kategori tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      data: category
    });
  } catch (err) {
    return next(err);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const namaKategori = trimOrNull(req.body.nama_kategori);

    if (!namaKategori) {
      return res.status(400).json({
        success: false,
        message: "Nama kategori wajib diisi"
      });
    }

    if (namaKategori.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Nama kategori maksimal 100 karakter"
      });
    }

    const duplicate = await Category.findOne({
      where: {
        id_user: req.user.id_user,
        nama_kategori: { [Op.iLike]: namaKategori }
      }
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "Nama kategori sudah ada"
      });
    }

    const created = await Category.create({
      nama_kategori: namaKategori,
      id_user: req.user.id_user
    });

    return res.status(201).json({
      success: true,
      message: "Kategori berhasil ditambahkan",
      data: {
        id_category: created.id_category,
        nama_kategori: created.nama_kategori,
        id_user: created.id_user,
        jumlah_buku: 0
      }
    });
  } catch (err) {
    return next(err);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const idCategory = parsePositiveInt(req.params.id);
    if (!idCategory) {
      return res.status(400).json({
        success: false,
        message: "ID kategori tidak valid"
      });
    }

    const namaKategori = trimOrNull(req.body.nama_kategori);
    if (!namaKategori) {
      return res.status(400).json({
        success: false,
        message: "Nama kategori wajib diisi"
      });
    }

    if (namaKategori.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Nama kategori maksimal 100 karakter"
      });
    }

    const existing = await Category.findOne({
      where: { id_category: idCategory, id_user: req.user.id_user }
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Kategori tidak ditemukan"
      });
    }

    const duplicate = await Category.findOne({
      where: {
        id_user: req.user.id_user,
        nama_kategori: { [Op.iLike]: namaKategori },
        id_category: { [Op.ne]: idCategory }
      }
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "Nama kategori sudah ada"
      });
    }

    await existing.update({ nama_kategori: namaKategori });

    return res.status(200).json({
      success: true,
      message: "Kategori berhasil diperbarui",
      data: existing
    });
  } catch (err) {
    return next(err);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const idCategory = parsePositiveInt(req.params.id);
    if (!idCategory) {
      return res.status(400).json({
        success: false,
        message: "ID kategori tidak valid"
      });
    }

    const existing = await Category.findOne({
      where: { id_category: idCategory, id_user: req.user.id_user }
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Kategori tidak ditemukan"
      });
    }

    const deletedData = {
      id_category: existing.id_category,
      nama_kategori: existing.nama_kategori
    };

    await existing.destroy();

    return res.status(200).json({
      success: true,
      message: "Kategori berhasil dihapus",
      data: deletedData
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
};
