
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
require("dotenv").config();

const authRoutes = require("./routes/auth");
console.log("ArthFlow Auth Routes Loaded:", typeof authRoutes);
const transactionRoutes = require("./routes/transactions");
const goalsRoutes = require("./routes/goals");
const recurringRoutes = require("./routes/recurring");
const settingsRoutes = require("./routes/settings");
console.log(
  "Loaded Auth Routes:",
  authRoutes.stack.map((route) => ({
    path: route.route?.path,
    methods: route.route?.methods,
  }))
);

const app = express();

app.use(cors());
app.use(express.json());

// MySQL connection
const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === "true"
    ? { rejectUnauthorized: true }
    : undefined,
  waitForConnections: true,
  connectionLimit: 10,
});


// Database middleware
app.use((req, res, next) => {
  req.db = db;
  next();
});

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/goals", goalsRoutes);
app.use("/api/recurring", recurringRoutes);
app.use("/api/settings", settingsRoutes);

// Health check API
app.get("/api/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({
      message: "ArthFlow backend is running!",
      database: "Connected successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: "Database connection failed",
      error: error.message,
    });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`ArthFlow server running on port ${PORT}`);
});
