module.exports = (sequelize, DataTypes) => {
  const Category = sequelize.define(
    "Category",
    {
      id_category: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      nama_kategori: {
        type: DataTypes.STRING(100),
        allowNull: false
      },
      id_user: {
        type: DataTypes.INTEGER,
        allowNull: false
      }
    },
    {
      tableName: "categories",
      timestamps: false,
      indexes: [
        {
          unique: true,
          fields: ["nama_kategori", "id_user"]
        }
      ]
    }
  );

  Category.associate = (models) => {
    Category.belongsTo(models.User, {
      foreignKey: "id_user",
      as: "user",
      onDelete: "CASCADE"
    });
    Category.belongsToMany(models.Book, {
      through: models.BookCategory,
      foreignKey: "id_category",
      otherKey: "id_book",
      as: "books"
    });
  };

  return Category;
};
