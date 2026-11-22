
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';

const router = Router();

const uploadDir = path.resolve('private_uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const allowedExtensions = new Set([
  '.pdf', '.doc', '.docx', '.ppt', '.pptx',
  '.xls', '.xlsx', '.txt', '.zip',
  '.png', '.jpg', '.jpeg'
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(ext)) {
      return cb(new Error('Unsupported file type.'));
    }
    cb(null, true);
  }
});

const categories = ['Assignment', 'Project', 'Notes', 'Presentation', 'Other'];
const statuses = ['In Progress', 'Completed'];

async function ownsSemester(userId, semesterId) {
  const [rows] = await pool.execute(
    'SELECT semester_id FROM semesters WHERE semester_id=? AND user_id=?',
    [semesterId, userId]
  );
  return rows.length > 0;
}

router.get('/', auth, async (req, res, next) => {
  try {
    const { semester_id, status, category } = req.query;

    let sql = `
      SELECT file_id, semester_id, title, description, category,
             status, file_name, mime_type, file_size, due_date,
             uploaded_at, updated_at
      FROM academic_files
      WHERE user_id=?
    `;
    const values = [req.user.userId];

    if (semester_id) {
      sql += ' AND semester_id=?';
      values.push(semester_id);
    }
    if (status) {
      sql += ' AND status=?';
      values.push(status);
    }
    if (category) {
      sql += ' AND category=?';
      values.push(category);
    }

    sql += ' ORDER BY due_date IS NULL, due_date ASC, uploaded_at DESC';

    const [files] = await pool.execute(sql, values);
    res.json(files);
  } catch (err) {
    next(err);
  }
});

router.post('/', auth, upload.single('file'), async (req, res, next) => {
  let uploadedPath;

  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select a file.' });
    }

    uploadedPath = req.file.path;

    const {
      semester_id, title, description, category, status, due_date
    } = req.body;

    if (!semester_id || !title?.trim()) {
      return res.status(400).json({
        message: 'Semester and title are required.'
      });
    }

    if (!await ownsSemester(req.user.userId, semester_id)) {
      return res.status(404).json({ message: 'Semester not found.' });
    }

    if (category && !categories.includes(category)) {
      return res.status(400).json({ message: 'Invalid category.' });
    }

    if (status && !statuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status.' });
    }

    const [result] = await pool.execute(
      `INSERT INTO academic_files
       (user_id, semester_id, title, description, category, status,
        file_name, storage_path, mime_type, file_size, due_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.userId,
        semester_id,
        title.trim(),
        description || null,
        category || 'Other',
        status || 'In Progress',
        req.file.originalname,
        req.file.filename,
        req.file.mimetype,
        req.file.size,
        due_date || null
      ]
    );

    res.status(201).json({
      message: 'Academic work uploaded successfully.',
      file_id: result.insertId
    });
  } catch (err) {
    if (uploadedPath) fs.unlink(uploadedPath, () => {});
    next(err);
  }
});

router.put('/:id', auth, async (req, res, next) => {
  try {
    const { title, description, category, status, due_date } = req.body;

    if (!title?.trim()) {
      return res.status(400).json({ message: 'Title is required.' });
    }

    if (category && !categories.includes(category)) {
      return res.status(400).json({ message: 'Invalid category.' });
    }

    if (status && !statuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status.' });
    }

    const [result] = await pool.execute(
      `UPDATE academic_files
       SET title=?, description=?, category=?, status=?, due_date=?
       WHERE file_id=? AND user_id=?`,
      [
        title.trim(),
        description || null,
        category || 'Other',
        status || 'In Progress',
        due_date || null,
        req.params.id,
        req.user.userId
      ]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Academic work not found.' });
    }

    res.json({ message: 'Academic work updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/download', auth, async (req, res, next) => {
  try {
    const [[file]] = await pool.execute(
      `SELECT file_name, storage_path
       FROM academic_files
       WHERE file_id=? AND user_id=?`,
      [req.params.id, req.user.userId]
    );

    if (!file) {
      return res.status(404).json({ message: 'File not found.' });
    }

    const fullPath = path.join(uploadDir, path.basename(file.storage_path));

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ message: 'Stored file is missing.' });
    }

    res.download(fullPath, file.file_name);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', auth, async (req, res, next) => {
  try {
    const [[file]] = await pool.execute(
      `SELECT storage_path FROM academic_files
       WHERE file_id=? AND user_id=?`,
      [req.params.id, req.user.userId]
    );

    if (!file) {
      return res.status(404).json({ message: 'Academic work not found.' });
    }

    await pool.execute(
      'DELETE FROM academic_files WHERE file_id=? AND user_id=?',
      [req.params.id, req.user.userId]
    );

    const fullPath = path.join(uploadDir, path.basename(file.storage_path));
    fs.unlink(fullPath, () => {});

    res.json({ message: 'Academic work deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
