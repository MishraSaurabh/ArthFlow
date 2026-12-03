
const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");

// GET: Login user ke saare goals
router.get("/", authMiddleware, async (req, res) => {
  try {
    const [rows] = await req.db.query(
      `SELECT
        id,
        name,
        target,
        saved,
        emoji,
        DATE_FORMAT(deadline, '%Y-%m-%d') AS deadline,
        note,
        created_at AS createdAt
       FROM savings_goals
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.userId]
    );

    res.json(rows);
  } catch (error) {
    console.error("Get goals error:", error);
    res.status(500).json({ message: "Failed to fetch goals." });
  }
});

// POST: Naya goal create karna
router.post("/", authMiddleware, async (req, res) => {
  try {
    const { name, target, emoji, deadline, note } = req.body;

    if (!name || !Number.isFinite(Number(target)) || Number(target) <= 0) {
      return res.status(400).json({ message: "Valid goal name and target are required." });
    }

    const id = crypto.randomUUID();

    await req.db.query(
      `INSERT INTO savings_goals
       (id, user_id, name, target, saved, emoji, deadline, note)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?)`,
      [id, req.userId, name.trim(), Number(target), emoji || "🎯", deadline || null, note || ""]
    );

    res.status(201).json({
      message: "Goal created successfully.",
      goal: {
        id,
        name: name.trim(),
        target: Number(target),
        saved: 0,
        emoji: emoji || "🎯",
        deadline: deadline || null,
        note: note || "",
      },
    });
  } catch (error) {
    console.error("Create goal error:", error);
    res.status(500).json({ message: "Failed to create goal." });
  }
});

// PATCH: Goal update karna
router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    const { name, target, saved, emoji, deadline, note } = req.body;

    const allowedFields = {
      name,
      target,
      saved,
      emoji,
      deadline,
      note,
    };

    const updates = [];
    const values = [];

    for (const [field, value] of Object.entries(allowedFields)) {
      if (value !== undefined) {
        if (field === "target" && (!Number.isFinite(Number(value)) || Number(value) <= 0)) {
          return res.status(400).json({ message: "Target must be greater than zero." });
        }

        if (field === "saved" && (!Number.isFinite(Number(value)) || Number(value) < 0)) {
          return res.status(400).json({ message: "Saved amount cannot be negative." });
        }

        updates.push(`${field} = ?`);
        values.push(value === "" && field === "deadline" ? null : value);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: "No fields provided for update." });
    }

    values.push(req.params.id, req.userId);

    const [result] = await req.db.query(
      `UPDATE savings_goals
       SET ${updates.join(", ")}
       WHERE id = ? AND user_id = ?`,
      values
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Goal not found." });
    }

    res.json({ message: "Goal updated successfully." });
  } catch (error) {
    console.error("Update goal error:", error);
    res.status(500).json({ message: "Failed to update goal." });
  }
});

// DELETE: Goal delete karna
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const [result] = await req.db.query(
      "DELETE FROM savings_goals WHERE id = ? AND user_id = ?",
      [req.params.id, req.userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Goal not found." });
    }

    res.json({ message: "Goal deleted successfully." });
  } catch (error) {
    console.error("Delete goal error:", error);
    res.status(500).json({ message: "Failed to delete goal." });
  }
});

module.exports = router;
