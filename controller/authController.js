const bcrypt = require("bcrypt");
const { User } = require("../models");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken
} = require("../utils/jwt");
const { HAS_LETTER_REGEX } = require("../utils/validation");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 10;

const register = async (req, res, next) => {
  try {
    const nama = typeof req.body.nama === "string" ? req.body.nama.trim() : "";
    const email =
      typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password =
      typeof req.body.password === "string" ? req.body.password : "";

    if (!nama || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Nama, email, dan password wajib diisi"
      });
    }

    if (nama.length < 2 || !HAS_LETTER_REGEX.test(nama)) {
      return res.status(400).json({
        success: false,
        message: "Nama lengkap minimal 2 karakter dan harus mengandung huruf"
      });
    }

    if (nama.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Nama maksimal 100 karakter"
      });
    }

    if (!EMAIL_REGEX.test(email) || email.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Format alamat email tidak valid atau melebihi 100 karakter"
      });
    }

    if (!password.trim()) {
      return res.status(400).json({
        success: false,
        message: "Password tidak boleh hanya berisi spasi"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password minimal 6 karakter"
      });
    }

    if (password.length > 72) {
      return res.status(400).json({
        success: false,
        message: "Password maksimal 72 karakter"
      });
    }

    const existing = await User.findOne({
      where: { email },
      attributes: ["id_user"]
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Email sudah terdaftar, silakan gunakan email lain"
      });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const created = await User.create({
      nama,
      email,
      password: hashedPassword,
      role: "user"
    });

    return res.status(201).json({
      success: true,
      message: "Registrasi akun berhasil",
      data: {
        id_user: created.id_user,
        nama: created.nama,
        email: created.email,
        role: created.role
      }
    });
  } catch (err) {
    if (
      err.name === "SequelizeUniqueConstraintError" ||
      (err.parent && err.parent.code === "23505")
    ) {
      return res.status(409).json({
        success: false,
        message: "Email sudah terdaftar, silakan gunakan email lain"
      });
    }
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const email =
      typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password =
      typeof req.body.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email dan password wajib diisi"
      });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Format alamat email tidak valid"
      });
    }

    const userRow = await User.findOne({
      where: { email },
      attributes: ["id_user", "nama", "email", "password", "role"]
    });
    if (!userRow) {
      return res.status(401).json({
        success: false,
        message: "Email atau password salah"
      });
    }

    const isPasswordMatch = await bcrypt.compare(password, userRow.password);
    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: "Email atau password salah"
      });
    }

    const user = {
      id_user: userRow.id_user,
      nama: userRow.nama,
      email: userRow.email,
      role: userRow.role
    };

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    return res.status(200).json({
      success: true,
      message: "Login berhasil",
      data: {
        user,
        accessToken,
        refreshToken
      }
    });
  } catch (err) {
    return next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const refreshToken =
      typeof req.body.refreshToken === "string" ? req.body.refreshToken.trim() : "";

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: "Refresh token wajib disertakan"
      });
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: "Refresh token tidak valid atau telah kedaluwarsa"
      });
    }

    const userRow = await User.findByPk(decoded.id_user, {
      attributes: ["id_user", "nama", "email", "role"]
    });

    if (!userRow) {
      return res.status(401).json({
        success: false,
        message: "Pengguna tidak ditemukan"
      });
    }

    const user = userRow.toJSON();
    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);

    return res.status(200).json({
      success: true,
      message: "Token berhasil diperbarui",
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      }
    });
  } catch (err) {
    return next(err);
  }
};

const logout = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Logout berhasil. Silakan hapus token sesi dari perangkat."
  });
};

const getProfile = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id_user, {
      attributes: ["id_user", "nama", "email", "role"]
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Pengguna tidak ditemukan"
      });
    }

    return res.status(200).json({
      success: true,
      data: user.toJSON()
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  getProfile
};
