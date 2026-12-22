module.exports = (sequelize, DataTypes) => {
  const Book = sequelize.define(
    "Book",
    {
      id_book: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      judul: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      penulis: {
        type: DataTypes.STRING(150),
        allowNull: false
      },
      penerbit: {
        type: DataTypes.STRING(100),
        allowNull: true
      },
      tahun_terbit: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      jumlah_halaman: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          min: 1
        }
      },
      bahasa: {
        type: DataTypes.STRING(50),
        allowNull: true
      },
      status_baca: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "Want to Read",
        validate: {
          isIn: [["Want to Read", "Currently Reading", "Completed", "DNF"]]
        }
      },
      cover_url: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      tanggal_selesai: {
        type: DataTypes.DATEONLY,
        allowNull: true
      },
      halaman_terakhir: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        validate: {
          min: 0
        }
      },
      id_user: {
        type: DataTypes.INTEGER,
        allowNull: false
      }
    },
    {
      tableName: "books",
      timestamps: false
    }
  );

  Book.associate = (models) => {
    Book.belongsTo(models.User, {
      foreignKey: "id_user",
      as: "user",
      onDelete: "CASCADE"
    });
    Book.belongsToMany(models.Category, {
      through: models.BookCategory,
      foreignKey: "id_book",
      otherKey: "id_category",
      as: "categories"
    });
    Book.hasMany(models.ReadingSession, {
      foreignKey: "id_book",
      as: "reading_sessions",
      onDelete: "CASCADE"
    });
    Book.hasMany(models.JournalEntry, {
      foreignKey: "id_book",
      as: "journal_entries",
      onDelete: "CASCADE"
    });
    Book.hasOne(models.Review, {
      foreignKey: "id_book",
      as: "review",
      onDelete: "CASCADE"
    });
  };

  return Book;
};
