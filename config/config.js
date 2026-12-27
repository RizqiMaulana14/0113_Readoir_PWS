require("dotenv").config();

const useUrl = process.env.POSTGRES_URL
  ? "POSTGRES_URL"
  : process.env.DATABASE_URL
    ? "DATABASE_URL"
    : null;

const development = useUrl
  ? {
      use_env_variable: useUrl,
      dialect: "postgres",
      logging: false,
      dialectOptions: {
        ssl: {
          require: true,
          rejectUnauthorized: false
        }
      }
    }
  : {
      username: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_DATABASE,
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      dialect: process.env.DB_DIALECT,
      logging: false
    };

const production = {
  use_env_variable: useUrl,
  dialect: "postgres",
  logging: false,
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false
    }
  }
};

module.exports = {
  development,
  production
};
