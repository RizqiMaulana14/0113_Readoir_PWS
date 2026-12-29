const path = require("path");
const express = require("express");
const cors = require("cors");
const connectDatabase = require("./config/db");
const { sequelize } = require("./models");
const { notFoundHandler, errorHandler } = require("./middleware/errorMiddleware");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  if (req.body === undefined) {
    req.body = {};
  }
  return next();
});

app.use(require("./docs/swagger"));
app.get("/chat", (req, res) => {
  return res.sendFile(path.join(__dirname, "public", "chat", "index.html"));
});
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  return res.json({
    success: true,
    message: "Readoir REST API is running",
    docs: "/api-docs",
    openapi: "/openapi.json",
    chat: "/chat"
  });
});

let databaseReady = false;
let databasePromise = null;

app.use(async (req, res, next) => {
  try {
    if (!databaseReady) {
      if (!databasePromise) {
        databasePromise = connectDatabase();
      }
      await databasePromise;
      databaseReady = true;
    }
    return next();
  } catch (error) {
    console.error("Database initialization failed:", error.message);
    databasePromise = null;
    return res.status(500).json({
      success: false,
      message: "Database initialization failed."
    });
  }
});

app.get("/api/health", async (req, res) => {
  try {
    await sequelize.authenticate();
    return res.json({
      success: true,
      status: "ok",
      database: "connected"
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      status: "error",
      database: "disconnected",
      message: err.message
    });
  }
});

app.use("/api", require("./routes/api"));

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module && !process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    console.log(`Swagger UI: http://localhost:${port}/api-docs`);
  });
}

module.exports = app;
