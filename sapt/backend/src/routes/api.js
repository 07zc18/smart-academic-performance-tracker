import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';
import { calculateGpa, calculateTarget } from '../services/academic.js';
const router = Router();
const DEFAULT_SCALE = [['A',4],['A-',3.67],['B+',3.33],['B',3],['B-',2.67],['C+',2.33],['C',2],['D',1],['F',0]];
// Academic Calendar validation helpers
const EVENT_TYPES = [
  'Assignment',
  'Project',
  'Quiz',
  'Examination',
  'Presentation',
  'Other'
];

const EVENT_PRIORITIES = [
  'High',
  'Medium',
  'Low'
];

const EVENT_STATUSES = [
  'Pending',
  'Completed'
];

function isValidEventDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function validateEventBody(body) {
  const title = typeof body.title === 'string'
    ? body.title.trim()
    : '';

  const description = typeof body.description === 'string'
    ? body.description.trim()
    : '';

  const semesterId = Number(body.semester_id);

  const subjectId =
    body.subject_id === null ||
    body.subject_id === undefined ||
    body.subject_id === ''
      ? null
      : Number(body.subject_id);

  const eventType = body.event_type || 'Other';
  const priority = body.priority || 'Medium';
  const status = body.status || 'Pending';

  if (!title || title.length > 150) {
    return {
      error: 'Title is required and must not exceed 150 characters.'
    };
  }

  if (!Number.isInteger(semesterId) || semesterId <= 0) {
    return {
      error: 'Please select a valid semester.'
    };
  }

  if (
    subjectId !== null &&
    (!Number.isInteger(subjectId) || subjectId <= 0)
  ) {
    return {
      error: 'Please select a valid subject.'
    };
  }

  if (!isValidEventDate(body.due_date)) {
    return {
      error: 'Please provide a valid due date in YYYY-MM-DD format.'
    };
  }

  if (!EVENT_TYPES.includes(eventType)) {
    return {
      error: 'Invalid event category.'
    };
  }

  if (!EVENT_PRIORITIES.includes(priority)) {
    return {
      error: 'Invalid event priority.'
    };
  }

  if (!EVENT_STATUSES.includes(status)) {
    return {
      error: 'Invalid event status.'
    };
  }

  return {
    data: {
      title,
      description: description || null,
      semester_id: semesterId,
      subject_id: subjectId,
      event_type: eventType,
      due_date: body.due_date,
      priority,
      status
    }
  };
}

async function validateEventRelations(
  db,
  userId,
  semesterId,
  subjectId
) {
  const [semesters] = await db.execute(
    `SELECT semester_id
     FROM semesters
     WHERE semester_id = ? AND user_id = ?`,
    [semesterId, userId]
  );

  if (!semesters.length) {
    return 'Semester not found.';
  }

  if (subjectId !== null) {
    const [subjects] = await db.execute(
      `SELECT subject_id
       FROM subjects
       WHERE subject_id = ? AND semester_id = ?`,
      [subjectId, semesterId]
    );

    if (!subjects.length) {
      return 'The selected subject does not belong to this semester.';
    }
  }

  return null;
}
async function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('hex');

  const tokenHash = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  const expiresAt =
    Math.floor(Date.now() / 1000) + (30 * 24 * 60 * 60);

  await db.execute(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES (?, ?, ?)`,
    [userId, tokenHash, expiresAt]
  );

  return token;
}

router.post('/auth/register', async (req, res, next) => {
  let connection;

  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password || password.length < 8) {
      return res.status(400).json({
        message: 'Name, valid email and password (at least 8 characters) are required.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const hash = await bcrypt.hash(password, 12);

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [userResult] = await connection.execute(
      'INSERT INTO users(name, email, password_hash) VALUES(?, ?, ?)',
      [name.trim(), normalizedEmail, hash]
    );

    await connection.execute(
      'INSERT INTO student_profiles(user_id) VALUES(?)',
      [userResult.insertId]
    );

    const [scaleResult] = await connection.execute(
      'INSERT INTO grading_scales(user_id, scale_name, is_default) VALUES(?, ?, 1)',
      [userResult.insertId, 'Default 4.0 Scale']
    );

    for (const [grade, point] of DEFAULT_SCALE) {
      await connection.execute(
        'INSERT INTO grade_scale_items(scale_id, grade, grade_point) VALUES(?, ?, ?)',
        [scaleResult.insertId, grade, point]
      );
    }

    const token = await createSession(
      connection,
      userResult.insertId
    );

    await connection.commit();

    return res.status(201).json({
      token,
      user: {
        user_id: userResult.insertId,
        name: name.trim(),
        email: normalizedEmail
      }
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'This email is already registered.'
      });
    }

    next(error);

  } finally {
    if (connection) {
      connection.release();
    }
  }
});

router.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const normalizedEmail = String(email || '')
      .trim()
      .toLowerCase();

    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE email = ?',
      [normalizedEmail]
    );

    if (
      !rows.length ||
      !await bcrypt.compare(password || '', rows[0].password_hash)
    ) {
      return res.status(401).json({
        message: 'Incorrect email or password.'
      });
    }

    const user = rows[0];
    const token = await createSession(pool, user.user_id);

    return res.json({
      token,
      user: {
        user_id: user.user_id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    next(error);
  }
});

router.get('/auth/me', auth, async (req, res, next) => {
  try {
    const [[user]] = await pool.execute(
      'SELECT user_id, name, email FROM users WHERE user_id = ?',
      [req.user.userId]
    );

    return res.json({ user });

  } catch (error) {
    next(error);
  }
});

router.post('/auth/logout', auth, async (req, res, next) => {
  try {
    await pool.execute(
      'DELETE FROM sessions WHERE token_hash = ?',
      [req.sessionTokenHash]
    );

    return res.json({
      message: 'Logged out successfully.'
    });

  } catch (error) {
    next(error);
  }
});
router.get('/profile',auth,async(req,res,next)=>{try{const [[u]]=await pool.execute('SELECT u.name,u.email,p.university,p.course FROM users u LEFT JOIN student_profiles p ON p.user_id=u.user_id WHERE u.user_id=?',[req.user.userId]);res.json(u);}catch(e){next(e);}});
router.put('/profile',auth,async(req,res,next)=>{try{const {name,university,course}=req.body;await pool.execute('UPDATE users SET name=? WHERE user_id=?',[name,req.user.userId]);await pool.execute('UPDATE student_profiles SET university=?,course=? WHERE user_id=?',[university||null,course||null,req.user.userId]);res.json({message:'Profile updated.'});}catch(e){next(e);}});
router.get('/grading-scales',auth,async(req,res,next)=>{try{const [scales]=await pool.execute('SELECT * FROM grading_scales WHERE user_id=? ORDER BY is_default DESC,scale_id',[req.user.userId]);for(const s of scales){const [items]=await pool.execute('SELECT item_id,grade,grade_point FROM grade_scale_items WHERE scale_id=? ORDER BY grade_point DESC',[s.scale_id]);s.items=items;}res.json(scales);}catch(e){next(e);}});
router.put('/grading-scales/:id/default', auth, async (req, res, next) => {
  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Check whether the selected scale belongs to this user
    const [scales] = await connection.execute(
      `SELECT scale_id
       FROM grading_scales
       WHERE scale_id = ? AND user_id = ?
       `,
      [req.params.id, req.user.userId]
    );

    if (scales.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        message: 'Grading scale not found.'
      });
    }

    // Remove the current default status
    await connection.execute(
      `UPDATE grading_scales
       SET is_default = 0
       WHERE user_id = ?`,
      [req.user.userId]
    );

    // Set the selected scale as the new default
    await connection.execute(
      `UPDATE grading_scales
       SET is_default = 1
       WHERE scale_id = ? AND user_id = ?`,
      [req.params.id, req.user.userId]
    );

    await connection.commit();

    res.json({
      message: 'Default grading scale changed successfully.'
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    next(error);

  } finally {
    if (connection) {
      connection.release();
    }
  }
});
router.post('/grading-scales', auth, async (req, res, next) => {
  let connection;
  let transactionStarted = false;

  try {
    const { scale_name, items } = req.body;

    // Validate scale name and grade entries
    if (
      typeof scale_name !== 'string' ||
      !scale_name.trim() ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        message: 'Scale name and at least one grade entry are required.'
      });
    }

    // Convert No Points to null
    const cleanItems = items.map(item => ({
      grade: typeof item.grade === 'string' ? item.grade.trim() : '',
      grade_point:
        item.grade_point === null || item.grade_point === ''
          ? null
          : Number(item.grade_point)
    }));

    // Validate grades and points
    if (cleanItems.some(item =>
      !item.grade ||
      (
        item.grade_point !== null &&
        (
          !Number.isFinite(item.grade_point) ||
          item.grade_point < 0 ||
          item.grade_point > 4
        )
      )
    )) {
      return res.status(400).json({
        message: 'Each grade must have a valid grade point between 0 and 4, or No Points.'
      });
    }

    // Prevent duplicate grades
    const uniqueGrades = cleanItems.map(
      item => item.grade.toUpperCase()
    );

    if (new Set(uniqueGrades).size !== uniqueGrades.length) {
      return res.status(400).json({
        message: 'Duplicate grades are not allowed.'
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    // Create grading scale
    const [result] = await connection.execute(
      'INSERT INTO grading_scales (user_id, scale_name) VALUES (?, ?)',
      [req.user.userId, scale_name.trim()]
    );

    // Insert grade entries
    for (const item of cleanItems) {
      await connection.execute(
        `INSERT INTO grade_scale_items
         (scale_id, grade, grade_point)
         VALUES (?, ?, ?)`,
        [result.insertId, item.grade, item.grade_point]
      );
    }

    await connection.commit();
    transactionStarted = false;

    res.status(201).json({
      scale_id: result.insertId,
      message: 'Grading scale created.'
    });

  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    next(error);

  } finally {
    if (connection) {
      connection.release();
    }
  }
});
router.put('/grading-scales/:id', auth, async (req, res, next) => {
  let connection;
  let transactionStarted = false;

  try {
    const { scale_name, items } = req.body;

    // Validate scale name and grade entries
    if (
      typeof scale_name !== 'string' ||
      !scale_name.trim() ||
      scale_name.trim().length > 100 ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        message: 'Scale name and at least one grade entry are required.'
      });
    }

    // Clean grade entries
    const cleanItems = items.map(item => ({
      grade: typeof item.grade === 'string'
        ? item.grade.trim()
        : '',
      grade_point:
        item.grade_point === null || item.grade_point === ''
          ? null
          : Number(item.grade_point)
    }));

    // Validate grade entries
    if (cleanItems.some(item =>
      !item.grade ||
      item.grade.length > 8 ||
      (
        item.grade_point !== null &&
        (
          !Number.isFinite(item.grade_point) ||
          item.grade_point < 0 ||
          item.grade_point > 4
        )
      )
    )) {
      return res.status(400).json({
        message: 'Each grade must have a valid grade point between 0 and 4, or No Points.'
      });
    }

    // Prevent duplicate grades
    const uniqueGrades = cleanItems.map(
      item => item.grade.toUpperCase()
    );

    if (new Set(uniqueGrades).size !== uniqueGrades.length) {
      return res.status(400).json({
        message: 'Duplicate grades are not allowed.'
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    // Check that the grading scale belongs to this user
    const [scales] = await connection.execute(
      `SELECT scale_id
       FROM grading_scales
       WHERE scale_id = ? AND user_id = ?
       `,
      [req.params.id, req.user.userId]
    );

    if (scales.length === 0) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(404).json({
        message: 'Grading scale not found.'
      });
    }

    // Update scale name
    await connection.execute(
      `UPDATE grading_scales
       SET scale_name = ?
       WHERE scale_id = ? AND user_id = ?`,
      [scale_name.trim(), req.params.id, req.user.userId]
    );

    // Replace existing grade entries
    await connection.execute(
      'DELETE FROM grade_scale_items WHERE scale_id = ?',
      [req.params.id]
    );

    for (const item of cleanItems) {
      await connection.execute(
        `INSERT INTO grade_scale_items
         (scale_id, grade, grade_point)
         VALUES (?, ?, ?)`,
        [req.params.id, item.grade, item.grade_point]
      );
    }

    await connection.commit();
    transactionStarted = false;

    res.json({
      message: 'Grading scale updated successfully.'
    });

  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    next(error);

  } finally {
    if (connection) {
      connection.release();
    }
  }
});
router.delete('/grading-scales/:id', auth, async (req, res, next) => {
  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Find the grading scale belonging to the logged-in user
    const [scales] = await connection.execute(
      `SELECT scale_id, is_default
       FROM grading_scales
       WHERE scale_id = ? AND user_id = ?
       `,
      [req.params.id, req.user.userId]
    );

    if (scales.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        message: 'Grading scale not found.'
      });
    }

    const scale = scales[0];

    // Prevent deletion of the default grading scale
    if (Number(scale.is_default) === 1) {
      await connection.rollback();
      return res.status(400).json({
        message: 'The default grading scale cannot be deleted.'
      });
    }

    // Check whether a semester is using this grading scale
    const [semesters] = await connection.execute(
      `SELECT semester_id
       FROM semesters
       WHERE scale_id = ? AND user_id = ?
       LIMIT 1`,
      [req.params.id, req.user.userId]
    );

    if (semesters.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        message: 'This grading scale is being used by a semester and cannot be deleted.'
      });
    }

    // Delete the grading scale's grade entries first
    await connection.execute(
      'DELETE FROM grade_scale_items WHERE scale_id = ?',
      [req.params.id]
    );

    // Delete the grading scale
    await connection.execute(
      'DELETE FROM grading_scales WHERE scale_id = ? AND user_id = ?',
      [req.params.id, req.user.userId]
    );

    await connection.commit();

    res.json({
      message: 'Grading scale deleted successfully.'
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    next(error);

  } finally {
    if (connection) {
      connection.release();
    }
  }
});
router.get('/semesters',auth,async(req,res,next)=>{try{const [rows]=await pool.execute('SELECT s.*,g.scale_name FROM semesters s JOIN grading_scales g ON g.scale_id=s.scale_id WHERE s.user_id=? ORDER BY s.semester_id',[req.user.userId]);for(const s of rows){const [subs]=await pool.execute('SELECT * FROM subjects WHERE semester_id=? ORDER BY subject_id',[s.semester_id]);const [scaleItems]=await pool.execute('SELECT grade,grade_point FROM grade_scale_items WHERE scale_id=? ORDER BY grade_point DESC',[s.scale_id]);s.subjects=subs;s.scale_items=scaleItems;Object.assign(s,calculateGpa(subs));}res.json(rows);}catch(e){next(e);}});
router.put('/semesters/:id', auth, async (req, res, next) => {
  try {
    const { semester_name, academic_year } = req.body;

    if (!semester_name?.trim() || !academic_year) {
      return res.status(400).json({
        message: 'Semester name and academic year are required.'
      });
    }

    const [result] = await pool.query(
      `UPDATE semesters
       SET semester_name = ?, academic_year = ?
       WHERE semester_id = ? AND user_id = ?`,
      [
        semester_name.trim(),
        academic_year,
        req.params.id,
        req.user.userId
      ]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: 'Semester not found.'
      });
    }

    res.json({ message: 'Semester updated successfully.' });
  } catch (err) {
    next(err);
  }
});
router.delete('/semesters/:id',auth,async(req,res,next)=>{try{const [r]=await pool.execute('DELETE FROM semesters WHERE semester_id=? AND user_id=?',[req.params.id,req.user.userId]);if(!r.affectedRows)return res.status(404).json({message:'Semester not found.'});res.json({message:'Semester deleted.'});}catch(e){next(e);}});
router.post('/semesters', auth, async (req, res, next) => {
  try {
    const { semester_name, academic_year, scale_id } = req.body;

    const [sc] = await pool.execute(
      'SELECT scale_id FROM grading_scales WHERE scale_id=? AND user_id=?',
      [scale_id, req.user.userId]
    );

    if (!sc.length) {
      return res.status(400).json({
        message: 'Choose one of your grading scales.'
      });
    }

    const [r] = await pool.execute(
      'INSERT INTO semesters(user_id,scale_id,semester_name,academic_year) VALUES(?,?,?,?)',
      [req.user.userId, scale_id, semester_name, academic_year]
    );

    res.status(201).json({ semester_id: r.insertId });

  } catch (e) {
    next(e);
  }
});
router.post('/semesters/:id/subjects', auth, async (req, res, next) => {
  try {
    const {
      subject_code,
      subject_name,
      credit_hours,
      grade
    } = req.body;

    // Validate subject information
    if (
      !subject_name ||
      !subject_name.trim() ||
      !Number.isFinite(Number(credit_hours)) ||
      Number(credit_hours) <= 0
    ) {
      return res.status(400).json({
        message: 'Subject name and valid credit hours are required.'
      });
    }

    // Check that the semester belongs to the logged-in user
    const [[semester]] = await pool.execute(
      `SELECT semester_id, scale_id
       FROM semesters
       WHERE semester_id = ? AND user_id = ?`,
      [req.params.id, req.user.userId]
    );

    if (!semester) {
      return res.status(404).json({
        message: 'Semester not found.'
      });
    }

    // Get grade point from this semester's grading scale
    let gradePoint = null;

    if (grade) {
      const [[item]] = await pool.execute(
        `SELECT grade_point
         FROM grade_scale_items
         WHERE scale_id = ? AND grade = ?`,
        [semester.scale_id, grade]
      );

      if (!item) {
        return res.status(400).json({
          message: 'Grade is not available in this semester grading scale.'
        });
      }

      gradePoint = item.grade_point;
    }

    // Insert subject into the selected semester
    const [result] = await pool.execute(
      `INSERT INTO subjects
       (semester_id, subject_code, subject_name, credit_hours, grade, grade_point)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        semester.semester_id,
        subject_code?.trim() || null,
        subject_name.trim(),
        Number(credit_hours),
        grade || null,
        gradePoint
      ]
    );

    res.status(201).json({
      message: 'Subject added successfully.',
      subject_id: result.insertId
    });

  } catch (error) {
    next(error);
  }
});
router.delete('/subjects/:id',auth,async(req,res,next)=>{try{const [r]=await pool.execute('DELETE FROM subjects WHERE subject_id=? AND semester_id IN (SELECT semester_id FROM semesters WHERE user_id=?)',[req.params.id,req.user.userId]);if(!r.affectedRows)return res.status(404).json({message:'Subject not found.'});res.json({message:'Subject deleted.'});}catch(e){next(e);}});
router.post('/simulator/gpa',auth,async(req,res,next)=>{try{const {semester_id,grades}=req.body;const [[sem]]=await pool.execute('SELECT scale_id FROM semesters WHERE semester_id=? AND user_id=?',[semester_id,req.user.userId]);if(!sem)return res.status(404).json({message:'Semester not found.'});const [subjects]=await pool.execute('SELECT subject_id,credit_hours,grade_point FROM subjects WHERE semester_id=?',[semester_id]);const map=new Map((grades||[]).map(x=>[Number(x.subject_id),x.grade]));for(const sub of subjects){if(map.has(sub.subject_id)){const [[g]]=await pool.execute('SELECT grade_point FROM grade_scale_items WHERE scale_id=? AND grade=?',[sem.scale_id,map.get(sub.subject_id)]);if(!g)return res.status(400).json({message:'Invalid simulated grade.'});sub.grade_point=g.grade_point;}}res.json(calculateGpa(subjects));}catch(e){next(e);}});
router.post('/simulator/target-cgpa',auth,async(req,res,next)=>{try{const {target_cgpa,remaining_credits}=req.body;const [semesters]=await pool.execute('SELECT semester_id FROM semesters WHERE user_id=?',[req.user.userId]);let points=0,credits=0;for(const s of semesters){const [subs]=await pool.execute('SELECT credit_hours,grade_point FROM subjects WHERE semester_id=? AND grade_point IS NOT NULL',[s.semester_id]);const calc=calculateGpa(subs);points+=calc.weightedPoints;credits+=calc.credits;}const [[maxRow]]=await pool.execute('SELECT MAX(i.grade_point) AS max_point FROM grading_scales g JOIN grade_scale_items i ON i.scale_id=g.scale_id WHERE g.user_id=?',[req.user.userId]);const maxPoint=Number(maxRow.max_point||4);const result=calculateTarget(points,credits,Number(target_cgpa),Number(remaining_credits));result.currentCgpa=credits?Number((points/credits).toFixed(2)):null;result.completedCredits=credits;result.maxGradePoint=maxPoint;result.maximumPossibleCgpa=credits+Number(remaining_credits)>0?Number(((points+maxPoint*Number(remaining_credits))/(credits+Number(remaining_credits))).toFixed(2)):null;result.achievable=result.requiredGpa<=maxPoint&&result.requiredGpa>=0;res.json(result);}catch(e){res.status(400).json({message:e.message});}});
router.get('/analytics',auth,async(req,res,next)=>{try{const [sems]=await pool.execute('SELECT semester_id,semester_name,academic_year FROM semesters WHERE user_id=? ORDER BY semester_id',[req.user.userId]);const result=[];let points=0,credits=0;for(const s of sems){const [subs]=await pool.execute('SELECT credit_hours,grade_point FROM subjects WHERE semester_id=?',[s.semester_id]);const g=calculateGpa(subs);points+=g.weightedPoints;credits+=g.credits;result.push({...s,gpa:g.gpa,credits:g.credits,cgpa:credits?Number((points/credits).toFixed(2)):null});}res.json({semesters:result,cgpa:credits?Number((points/credits).toFixed(2)):null,totalCredits:credits});}catch(e){next(e);}});
// ======================================================
// ACADEMIC CALENDAR & DEADLINE TRACKER
// ======================================================


// GET: Retrieve academic events with optional filters
router.get('/academic-events', auth, async (req, res, next) => {
  try {
    const {
      semester_id,
      subject_id,
      event_type,
      status,
      month,
      from,
      to
    } = req.query;

    const conditions = ['e.user_id = ?'];
    const params = [req.user.userId];

    if (semester_id) {
      const id = Number(semester_id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          message: 'Invalid semester filter.'
        });
      }

      conditions.push('e.semester_id = ?');
      params.push(id);
    }

    if (subject_id) {
      const id = Number(subject_id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          message: 'Invalid subject filter.'
        });
      }

      conditions.push('e.subject_id = ?');
      params.push(id);
    }

    if (event_type) {
      if (!EVENT_TYPES.includes(event_type)) {
        return res.status(400).json({
          message: 'Invalid event category filter.'
        });
      }

      conditions.push('e.event_type = ?');
      params.push(event_type);
    }

    if (status) {
      if (!['Pending', 'Completed', 'Overdue'].includes(status)) {
        return res.status(400).json({
          message: 'Invalid event status filter.'
        });
      }

      if (status === 'Overdue') {
        conditions.push(
          "e.status = 'Pending' AND e.due_date < date('now')"
        );
      } else if (status === 'Pending') {
        conditions.push(
          "e.status = 'Pending' AND e.due_date >= date('now')"
        );
      } else {
        conditions.push("e.status = 'Completed'");
      }
    }

    if (month) {
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({
          message: 'Month must use YYYY-MM format.'
        });
      }

      const [year, monthNumber] = month.split('-').map(Number);

      if (monthNumber < 1 || monthNumber > 12) {
        return res.status(400).json({
          message: 'Invalid month.'
        });
      }

      const lastDay = new Date(
        Date.UTC(year, monthNumber, 0)
      ).getUTCDate();

      const startDate = `${month}-01`;
      const endDate = `${month}-${String(lastDay).padStart(2, '0')}`;

      conditions.push('e.due_date BETWEEN ? AND ?');
      params.push(startDate, endDate);
    }

    if (from || to) {
      if (
        (from && !isValidEventDate(from)) ||
        (to && !isValidEventDate(to))
      ) {
        return res.status(400).json({
          message: 'Invalid date range.'
        });
      }

      if (from && to && from > to) {
        return res.status(400).json({
          message: 'Start date cannot be after end date.'
        });
      }

      if (from) {
        conditions.push('e.due_date >= ?');
        params.push(from);
      }

      if (to) {
        conditions.push('e.due_date <= ?');
        params.push(to);
      }
    }

    const sql = `
      SELECT
        e.event_id,
        e.user_id,
        e.semester_id,
        e.subject_id,
        e.title,
        e.description,
        e.event_type,
        e.due_date,
        e.priority,

        CASE
          WHEN e.status = 'Pending'
            AND e.due_date < date('now')
          THEN 'Overdue'
          ELSE e.status
        END AS status,

        e.status AS completion_status,

        e.created_at,
        e.updated_at,

        s.semester_name,
        s.academic_year,

        sub.subject_name,
        sub.subject_code

      FROM academic_events e

      INNER JOIN semesters s
        ON s.semester_id = e.semester_id

      LEFT JOIN subjects sub
        ON sub.subject_id = e.subject_id

      WHERE ${conditions.join(' AND ')}

      ORDER BY
        e.due_date ASC,
        FIELD(e.priority, 'High', 'Medium', 'Low'),
        e.event_id DESC
    `;

    const [events] = await pool.execute(sql, params);

    res.json(events);

  } catch (error) {
    next(error);
  }
});


// POST: Create a new academic event
router.post('/academic-events', auth, async (req, res, next) => {
  try {
    const validation = validateEventBody(req.body);

    if (validation.error) {
      return res.status(400).json({
        message: validation.error
      });
    }

    const event = validation.data;

    const relationError = await validateEventRelations(
      pool,
      req.user.userId,
      event.semester_id,
      event.subject_id
    );

    if (relationError) {
      return res.status(400).json({
        message: relationError
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO academic_events (
        user_id,
        semester_id,
        subject_id,
        title,
        description,
        event_type,
        due_date,
        priority,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.userId,
        event.semester_id,
        event.subject_id,
        event.title,
        event.description,
        event.event_type,
        event.due_date,
        event.priority,
        event.status
      ]
    );

    res.status(201).json({
      message: 'Academic event created successfully.',
      event_id: result.insertId
    });

  } catch (error) {
    next(error);
  }
});


// PUT: Update an academic event
router.put('/academic-events/:id', auth, async (req, res, next) => {
  try {
    const eventId = Number(req.params.id);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({
        message: 'Invalid event ID.'
      });
    }

    const validation = validateEventBody(req.body);

    if (validation.error) {
      return res.status(400).json({
        message: validation.error
      });
    }

    const event = validation.data;

    const relationError = await validateEventRelations(
      pool,
      req.user.userId,
      event.semester_id,
      event.subject_id
    );

    if (relationError) {
      return res.status(400).json({
        message: relationError
      });
    }

    const [result] = await pool.execute(
      `UPDATE academic_events
       SET
         semester_id = ?,
         subject_id = ?,
         title = ?,
         description = ?,
         event_type = ?,
         due_date = ?,
         priority = ?,
         status = ?
       WHERE event_id = ? AND user_id = ?`,
      [
        event.semester_id,
        event.subject_id,
        event.title,
        event.description,
        event.event_type,
        event.due_date,
        event.priority,
        event.status,
        eventId,
        req.user.userId
      ]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: 'Academic event not found.'
      });
    }

    res.json({
      message: 'Academic event updated successfully.'
    });

  } catch (error) {
    next(error);
  }
});


// DELETE: Delete an academic event
router.delete('/academic-events/:id', auth, async (req, res, next) => {
  try {
    const eventId = Number(req.params.id);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({
        message: 'Invalid event ID.'
      });
    }

    const [result] = await pool.execute(
      `DELETE FROM academic_events
       WHERE event_id = ? AND user_id = ?`,
      [eventId, req.user.userId]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: 'Academic event not found.'
      });
    }

    res.json({
      message: 'Academic event deleted successfully.'
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// FORGOT PASSWORD - SEND RESET EMAIL VIA RESEND
// ==========================================
router.post('/auth/forgot-password', async (req, res, next) => {
  let tokenHash;

  try {
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!email) {
      return res.status(400).json({
        message: 'Please enter your email address.'
      });
    }

    const genericMessage =
      'If an account with that email exists, a password reset link has been sent.';

    const [users] = await pool.execute(
      'SELECT user_id, email FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    // Do not reveal whether an email is registered.
    if (!users.length) {
      return res.json({ message: genericMessage });
    }

    // Resend configuration.
    const requiredSettings = ['RESEND_API_KEY', 'APP_URL'];

    if (requiredSettings.some(key => !process.env[key])) {
      throw new Error('Resend email configuration is incomplete.');
    }

    const user = users[0];

    // 60-second cooldown. Preserve the existing reset link during cooldown.
    const [recentRequests] = await pool.execute(
      `SELECT token_id
       FROM password_reset_tokens
       WHERE user_id = ?
         AND created_at >= datetime('now', '-60 seconds')
       LIMIT 1`,
      [user.user_id]
    );

    if (recentRequests.length) {
      return res.json({ message: genericMessage });
    }

    // Generate a secure token. Store only its SHA-256 hash.
    const rawToken = crypto.randomBytes(32).toString('hex');

    tokenHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');

    // Remove previous unused tokens.
    await pool.execute(
      `DELETE FROM password_reset_tokens
       WHERE user_id = ? AND used_at IS NULL`,
      [user.user_id]
    );

    // Token expires after 15 minutes.
    await pool.execute(
      `INSERT INTO password_reset_tokens
       (user_id, token_hash, expires_at)
       VALUES (?, ?, datetime('now', '+15 minutes'))`,
      [user.user_id, tokenHash]
    );

    const appUrl = process.env.APP_URL.replace(/\/+$/, '');
    const resetUrl =
      `${appUrl}/?resetToken=${encodeURIComponent(rawToken)}`;

    const from =
      process.env.RESEND_FROM || 'SAPT <onboarding@resend.dev>';

    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: [user.email],
        subject: 'Reset your SAPT password',
        text:
          'We received a request to reset your SAPT password.\n\n' +
          `Open this link to choose a new password:\n${resetUrl}\n\n` +
          'This link expires in 15 minutes. If you did not request this, ignore this email.',
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:25px;color:#30374b">
            <div style="font-size:13px;font-weight:bold;letter-spacing:1px;color:#6675e5">SAPT</div>
            <h2 style="color:#142B50">Reset your SAPT password</h2>
            <p>We received a request to reset your SAPT password.</p>
            <p>Click the button below to choose a new password.</p>
            <p style="margin:28px 0">
              <a href="${resetUrl}"
                 style="background:#142B50;color:white;text-decoration:none;padding:13px 22px;border-radius:8px;display:inline-block">
                Reset Password
              </a>
            </p>
            <p>This link expires in 15 minutes.</p>
            <p>If you did not request a password reset, you can ignore this email.</p>
          </div>
        `
      })
    });

    const emailResult = await emailResponse.json().catch(() => ({}));

    if (!emailResponse.ok) {
      console.error('Resend email request failed:', emailResult);
      throw new Error('Could not send the password reset email.');
    }

    console.log(
      'SAPT password reset email accepted by Resend:',
      emailResult.id
    );

    return res.json({ message: genericMessage });

  } catch (error) {
    // Remove the unused token if sending the email failed.
    if (tokenHash) {
      try {
        await pool.execute(
          'DELETE FROM password_reset_tokens WHERE token_hash = ?',
          [tokenHash]
        );
      } catch (cleanupError) {
        console.error('Could not clean up reset token:', cleanupError);
      }
    }

    next(error);
  }
});// ==========================================
// RESET PASSWORD - VERIFY TOKEN AND UPDATE
// ==========================================
router.post('/auth/reset-password', async (req, res, next) => {
  const { token, password } = req.body;

  if (
    typeof token !== 'string' ||
    !token ||
    typeof password !== 'string' ||
    password.length < 8 ||
    password.length > 72
  ) {
    return res.status(400).json({
      message: 'Please provide a valid reset link and a password between 8 and 72 characters.'
    });
  }

  const tokenHash = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT token_id, user_id
       FROM password_reset_tokens
       WHERE token_hash = ?
         AND used_at IS NULL
         AND datetime(expires_at) > datetime('now')
       LIMIT 1
       `,
      [tokenHash]
    );

    if (!rows.length) {
      await connection.rollback();

      return res.status(400).json({
        message: 'This password reset link is invalid or has expired. Please request a new one.'
      });
    }

    const resetRecord = rows[0];
    const passwordHash = await bcrypt.hash(password, 12);

    await connection.execute(
      'UPDATE users SET password_hash = ? WHERE user_id = ?',
      [passwordHash, resetRecord.user_id]
    );

    await connection.execute(
      `UPDATE password_reset_tokens
       SET used_at = datetime('now')
       WHERE token_id = ?`,
      [resetRecord.token_id]
    );

   // Invalidate any other outstanding reset links.
    await connection.execute(
      `DELETE FROM password_reset_tokens
      WHERE user_id = ?
        AND token_id <> ?
        AND used_at IS NULL`,
      [resetRecord.user_id, resetRecord.token_id]
    );

    // Revoke all active login sessions after password reset.
    await connection.execute(
      'DELETE FROM sessions WHERE user_id = ?',
      [resetRecord.user_id]
    );

    await connection.commit();

    await connection.commit();

    return res.json({
      message: 'Your password has been reset successfully. Please sign in with your new password.'
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    next(error);

  } finally {
    if (connection) {
      connection.release();
    }
  }
});

export default router;
