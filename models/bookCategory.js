module.exports = (sequelize, DataTypes) => {
  const BookCategory = sequelize.define(
    "BookCategory",
    {
      id_book_category: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      id_book: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      id_category: {
        type: DataTypes.INTEGER,
        allowNull: false
      }
    },
    {
      tableName: "book_categories",
      timestamps: false,
      indexes: [
        {
          unique: true,
          fields: ["id_book", "id_category"]
        }
      ]
    }
  );

  BookCategory.associate = (models) => {
    BookCategory.belongsTo(models.Book, {
      foreignKey: "id_book",
      onDelete: "CASCADE"
    });
    BookCategory.belongsTo(models.Category, {
      foreignKey: "id_category",
      onDelete: "CASCADE"
    });
  };

  return BookCategory;
};
