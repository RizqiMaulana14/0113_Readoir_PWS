module.exports = (sequelize, DataTypes) => {
  const ReadingSession = sequelize.define(
    "ReadingSession",
    {
      id_session: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      tanggal_membaca: {
        type: DataTypes.DATEONLY,
        allowNull: false
      },
      halaman_awal: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          min: 0
        }
      },
      halaman_akhir: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          min: 0
        }
      },
      jumlah_halaman_dibaca: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          min: 0
        }
      },
      durasi_menit: {
        type: DataTypes.INTEGER,
        allowNull: true,
        validate: {
          min: 0
        }
      },
      id_book: {
        type: DataTypes.INTEGER,
        allowNull: false
      }
    },
    {
      tableName: "reading_sessions",
      timestamps: false
    }
  );

  ReadingSession.associate = (models) => {
    ReadingSession.belongsTo(models.Book, {
      foreignKey: "id_book",
      as: "book",
      onDelete: "CASCADE"
    });
  };

  return ReadingSession;
};
