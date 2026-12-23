module.exports = (sequelize, DataTypes) => {
  const JournalEntry = sequelize.define(
    "JournalEntry",
    {
      id_journal: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      judul_jurnal: {
        type: DataTypes.STRING(200),
        allowNull: false
      },
      isi_catatan: {
        type: DataTypes.TEXT,
        allowNull: false
      },
      kutipan: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      halaman_kutipan: {
        type: DataTypes.INTEGER,
        allowNull: true,
        validate: {
          min: 1
        }
      },
      file_path: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      tanggal_dibuat: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        defaultValue: DataTypes.NOW
      },
      id_book: {
        type: DataTypes.INTEGER,
        allowNull: false
      }
    },
    {
      tableName: "journal_entries",
      timestamps: false
    }
  );

  JournalEntry.associate = (models) => {
    JournalEntry.belongsTo(models.Book, {
      foreignKey: "id_book",
      as: "book",
      onDelete: "CASCADE"
    });
  };

  return JournalEntry;
};
