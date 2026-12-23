module.exports = (sequelize, DataTypes) => {
  const Review = sequelize.define(
    "Review",
    {
      id_review: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      rating: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          min: 1,
          max: 10
        }
      },
      ulasan: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      tanggal_ulasan: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        defaultValue: DataTypes.NOW
      },
      id_book: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true
      }
    },
    {
      tableName: "reviews",
      timestamps: false
    }
  );

  Review.associate = (models) => {
    Review.belongsTo(models.Book, {
      foreignKey: "id_book",
      as: "book",
      onDelete: "CASCADE"
    });
  };

  return Review;
};
