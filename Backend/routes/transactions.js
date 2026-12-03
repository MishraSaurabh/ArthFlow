
const express = require("express");
const crypto = require("crypto");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// GET all transactions for logged-in user
router.get("/", authMiddleware, async (req, res) => {
  try {
    const [rows] = await req.db.query(
      `SELECT
        t.id,
        t.type,
        t.amount,
        c.name AS category,
        t.note,
        DATE_FORMAT(t.transaction_date, '%Y-%m-%d') AS date,
        t.recurring_id AS recurringId
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = ?
      ORDER BY t.transaction_date DESC, t.created_at DESC`,
      [req.userId]
    );

    res.json(rows);
  } catch (error) {
    console.error("Get transactions error:", error);
    res.status(500).json({ message: "Failed to fetch transactions." });
  }
});

// ADD transaction for logged-in user

router.post("/", authMiddleware, async (req, res) => {
  try {
    const { type, amount, category, note, date, recurringId } = req.body;

    if (
      !["expense", "income"].includes(type) ||
      !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0 ||
      !category ||
      !date
    ) {
      return res.status(400).json({
        message: "Please provide valid transaction details.",
      });
    }

    const [categories] = await req.db.query(
      "SELECT id FROM categories WHERE name = ? AND type = ?",
      [category, type]
    );

    if (categories.length === 0) {
      return res.status(400).json({ message: "Invalid category." });
    }

    // Prevent duplicate recurring transactions for the same date
    if (recurringId) {
      const [existing] = await req.db.query(
        `SELECT
          t.id,
          t.type,
          t.amount,
          c.name AS category,
          t.note,
          DATE_FORMAT(t.transaction_date, '%Y-%m-%d') AS date,
          t.recurring_id AS recurringId
        FROM transactions t
        JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = ?
          AND t.recurring_id = ?
          AND t.transaction_date = ?`,
        [req.userId, recurringId, date]
      );

      if (existing.length > 0) {
        return res.status(200).json({
          message: "Recurring transaction already exists.",
          transaction: existing[0],
        });
      }
    }

    const id = crypto.randomUUID();

    await req.db.query(
      `INSERT INTO transactions
        (id, user_id, type, amount, category_id, note, transaction_date, recurring_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.userId,
        type,
        Number(amount),
        categories[0].id,
        note || "",
        date,
        recurringId || null,
      ]
    );

    res.status(201).json({
      message: "Transaction added successfully.",
      transaction: {
        id,
        type,
        amount: Number(amount),
        category,
        note: note || "",
        date,
        recurringId: recurringId || null,
      },
    });
  } catch (error) {
    console.error("Add transaction error:", error);
    res.status(500).json({ message: "Failed to add transaction." });
  }
});



// UPDATE transaction
router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    const { amount, category, note, date } = req.body;
    const { id } = req.params;

    if (
      !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0 ||
      !category ||
      !date
    ) {
      return res.status(400).json({
        message: "Please provide valid transaction details.",
      });
    }

    // Find transaction belonging to logged-in user
    const [existing] = await req.db.query(
      "SELECT type FROM transactions WHERE id = ? AND user_id = ?",
      [id, req.userId]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        message: "Transaction not found.",
      });
    }

    // Find category matching the transaction type
    const [categories] = await req.db.query(
      "SELECT id FROM categories WHERE name = ? AND type = ?",
      [category, existing[0].type]
    );

    if (categories.length === 0) {
      return res.status(400).json({
        message: "Invalid category.",
      });
    }

    await req.db.query(
      `UPDATE transactions
       SET amount = ?, category_id = ?, note = ?, transaction_date = ?
       WHERE id = ? AND user_id = ?`,
      [
        Number(amount),
        categories[0].id,
        note || "",
        date,
        id,
        req.userId,
      ]
    );

    res.json({ message: "Transaction updated successfully." });
  } catch (error) {
    console.error("Update transaction error:", error);
    res.status(500).json({
      message: "Failed to update transaction.",
    });
  }
});

// DELETE transaction
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const [result] = await req.db.query(
      "DELETE FROM transactions WHERE id = ? AND user_id = ?",
      [req.params.id, req.userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Transaction not found.",
      });
    }

    res.json({ message: "Transaction deleted successfully." });
  } catch (error) {
    console.error("Delete transaction error:", error);
    res.status(500).json({
      message: "Failed to delete transaction.",
    });
  }
});


module.exports = router;
