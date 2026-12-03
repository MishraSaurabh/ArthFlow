
const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");

// GET: Login user ke recurring rules
router.get("/", authMiddleware, async (req, res) => {
  try {
    const [rows] = await req.db.query(
      `SELECT
        r.id,
        r.name,
        r.type,
        r.amount,
        c.name AS category,
        r.frequency,
        DATE_FORMAT(r.start_date, '%Y-%m-%d') AS startDate,
        DATE_FORMAT(r.next_date, '%Y-%m-%d') AS nextDate,
        r.active
       FROM recurring_transactions r
       JOIN categories c ON r.category_id = c.id
       WHERE r.user_id = ?
       ORDER BY r.start_date DESC`,
      [req.userId]
    );

    res.json(rows);
  } catch (error) {
    console.error("Get recurring rules error:", error);
    res.status(500).json({ message: "Failed to fetch recurring rules." });
  }
});

// POST: New recurring rule
router.post("/", authMiddleware, async (req, res) => {
  try {
    const { name, type, amount, category, frequency, startDate } = req.body;

    const validFrequencies = [
      "daily", "weekly", "biweekly", "monthly", "yearly",
    ];

    if (
      !name?.trim() ||
      !["expense", "income"].includes(type) ||
      !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0 ||
      !category ||
      !validFrequencies.includes(frequency) ||
      !startDate
    ) {
      return res.status(400).json({
        message: "Please provide valid recurring rule details.",
      });
    }

    const [categoryRows] = await req.db.query(
      "SELECT id FROM categories WHERE name = ? AND type = ?",
      [category, type]
    );

    if (categoryRows.length === 0) {
      return res.status(400).json({ message: "Invalid category." });
    }

    const id = crypto.randomUUID();

    await req.db.query(
      `INSERT INTO recurring_transactions
       (id, user_id, name, type, amount, category_id, frequency, start_date, next_date, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        id,
        req.userId,
        name.trim(),
        type,
        Number(amount),
        categoryRows[0].id,
        frequency,
        startDate,
        startDate,
      ]
    );

    res.status(201).json({
      message: "Recurring rule created successfully.",
      recurring: {
        id,
        name: name.trim(),
        type,
        amount: Number(amount),
        category,
        frequency,
        startDate,
        nextDate: startDate,
        active: 1,
      },
    });
  } catch (error) {
    console.error("Create recurring rule error:", error);
    res.status(500).json({ message: "Failed to create recurring rule." });
  }
});

// PATCH: Pause / Resume or update next date
router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    const { active, nextDate } = req.body;
    const updates = [];
    const values = [];

    if (active !== undefined) {
      updates.push("active = ?");
      values.push(active ? 1 : 0);
    }

    if (nextDate !== undefined) {
      updates.push("next_date = ?");
      values.push(nextDate || null);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        message: "No valid fields provided for update.",
      });
    }

    values.push(req.params.id, req.userId);

    const [result] = await req.db.query(
      `UPDATE recurring_transactions
       SET ${updates.join(", ")}
       WHERE id = ? AND user_id = ?`,
      values
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Recurring rule not found." });
    }

    res.json({ message: "Recurring rule updated successfully." });
  } catch (error) {
    console.error("Update recurring rule error:", error);
    res.status(500).json({ message: "Failed to update recurring rule." });
  }
});

// DELETE: Remove recurring rule
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const [result] = await req.db.query(
      `DELETE FROM recurring_transactions
       WHERE id = ? AND user_id = ?`,
      [req.params.id, req.userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Recurring rule not found." });
    }

    res.json({ message: "Recurring rule deleted successfully." });
  } catch (error) {
    console.error("Delete recurring rule error:", error);
    res.status(500).json({ message: "Failed to delete recurring rule." });
  }
});

module.exports = router;
