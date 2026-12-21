module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    "User",
    {
      id_user: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      nama: {
        type: DataTypes.STRING(100),
        allowNull: false
      },
      email: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true
      },
      password: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      role: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "user",
        validate: {
          isIn: [["user"]]
        }
      }
    },
    {
      tableName: "users",
      timestamps: false
    }
  );

  User.associate = (models) => {
    User.hasMany(models.Book, {
      foreignKey: "id_user",
      as: "books",
      onDelete: "CASCADE"
    });
    User.hasMany(models.Category, {
      foreignKey: "id_user",
      as: "categories",
      onDelete: "CASCADE"
    });
  };

  return User;
};
