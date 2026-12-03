
const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");

// GET: Login user ki settings
router.get("/", authMiddleware, async (req, res) => {
  try {
    await req.db.query(
      `INSERT IGNORE INTO user_settings (user_id)
       VALUES (?)`,
      [req.userId]
    );

    const [rows] = await req.db.query(
      `SELECT
        currency,
        alert_threshold AS alertThreshold
       FROM user_settings
       WHERE user_id = ?`,
      [req.userId]
    );

    res.json(rows[0]);
  } catch (error) {
    console.error("Get settings error:", error);
    res.status(500).json({ message: "Failed to fetch settings." });
  }
});

// PATCH: Login user ki settings update karna
router.patch("/", authMiddleware, async (req, res) => {
  try {
    const { currency, alertThreshold } = req.body;

    const allowedCurrencies = [
      "USD", "EUR", "GBP", "INR", "JPY",
      "CAD", "AUD", "CHF", "CNY", "BRL"
    ];

    if (
      currency !== undefined &&
      !allowedCurrencies.includes(currency)
    ) {
      return res.status(400).json({ message: "Invalid currency." });
    }

    if (
      alertThreshold !== undefined &&
      (
        !Number.isFinite(Number(alertThreshold)) ||
        Number(alertThreshold) < 0.5 ||
        Number(alertThreshold) > 1
      )
    ) {
      return res.status(400).json({ message: "Invalid alert threshold." });
    }

    const updates = [];
    const values = [];

    if (currency !== undefined) {
      updates.push("currency = ?");
      values.push(currency);
    }

    if (alertThreshold !== undefined) {
      updates.push("alert_threshold = ?");
      values.push(Number(alertThreshold));
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: "No settings provided." });
    }

    await req.db.query(
      `INSERT IGNORE INTO user_settings (user_id)
       VALUES (?)`,
      [req.userId]
    );

    values.push(req.userId);

    await req.db.query(
      `UPDATE user_settings
       SET ${updates.join(", ")}
       WHERE user_id = ?`,
      values
    );

    res.json({ message: "Settings updated successfully." });
  } catch (error) {
    console.error("Update settings error:", error);
    res.status(500).json({ message: "Failed to update settings." });
  }
});

module.exports = router;
