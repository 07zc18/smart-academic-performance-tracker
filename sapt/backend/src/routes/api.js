import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';
import { calculateGpa, calculateTarget } from '../services/academic.js';
const router = Router();
const DEFAULT_SCALE = [['A',4],['A-',3.67],['B+',3.33],['B',3],['B-',2.67],['C+',2.33],['C',2],['D',1],['F',0]];
router.post('/auth/register', async (req,res,next) => { try {
  const {name,email,password}=req.body; if(!name||!email||!password||password.length<8) return res.status(400).json({message:'Name, valid email and password (at least 8 characters) are required.'});
  const hash=await bcrypt.hash(password,12); const [r]=await pool.execute('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)',[name.trim(),email.trim().toLowerCase(),hash]);
  await pool.execute('INSERT INTO student_profiles(user_id) VALUES(?)',[r.insertId]);
  const [s]=await pool.execute('INSERT INTO grading_scales(user_id,scale_name,is_default) VALUES(?,?,1)',[r.insertId,'Default 4.0 Scale']);
  for(const [grade,point] of DEFAULT_SCALE) await pool.execute('INSERT INTO grade_scale_items(scale_id,grade,grade_point) VALUES(?,?,?)',[s.insertId,grade,point]);
  const token=jwt.sign({userId:r.insertId,email:email.toLowerCase()},process.env.JWT_SECRET,{expiresIn:'7d'});
  res.status(201).json({token,user:{user_id:r.insertId,name,email:email.toLowerCase()}});
 } catch(e){ if(e.code==='ER_DUP_ENTRY') return res.status(409).json({message:'This email is already registered.'}); next(e); }});
router.post('/auth/login', async(req,res,next)=>{try{const {email,password}=req.body;const [rows]=await pool.execute('SELECT * FROM users WHERE email=?',[String(email||'').toLowerCase()]);if(!rows.length||!await bcrypt.compare(password||'',rows[0].password_hash))return res.status(401).json({message:'Incorrect email or password.'});const u=rows[0];const token=jwt.sign({userId:u.user_id,email:u.email},process.env.JWT_SECRET,{expiresIn:'7d'});res.json({token,user:{user_id:u.user_id,name:u.name,email:u.email}});}catch(e){next(e);}});
router.get('/auth/me',auth,async(req,res,next)=>{try{const [[u]]=await pool.execute('SELECT user_id,name,email FROM users WHERE user_id=?',[req.user.userId]);res.json({user:u});}catch(e){next(e);}});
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
       FOR UPDATE`,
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
       FOR UPDATE`,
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
router.delete('/subjects/:id',auth,async(req,res,next)=>{try{const [r]=await pool.execute('DELETE sub FROM subjects sub JOIN semesters s ON s.semester_id=sub.semester_id WHERE sub.subject_id=? AND s.user_id=?',[req.params.id,req.user.userId]);if(!r.affectedRows)return res.status(404).json({message:'Subject not found.'});res.json({message:'Subject deleted.'});}catch(e){next(e);}});
router.post('/simulator/gpa',auth,async(req,res,next)=>{try{const {semester_id,grades}=req.body;const [[sem]]=await pool.execute('SELECT scale_id FROM semesters WHERE semester_id=? AND user_id=?',[semester_id,req.user.userId]);if(!sem)return res.status(404).json({message:'Semester not found.'});const [subjects]=await pool.execute('SELECT subject_id,credit_hours,grade_point FROM subjects WHERE semester_id=?',[semester_id]);const map=new Map((grades||[]).map(x=>[Number(x.subject_id),x.grade]));for(const sub of subjects){if(map.has(sub.subject_id)){const [[g]]=await pool.execute('SELECT grade_point FROM grade_scale_items WHERE scale_id=? AND grade=?',[sem.scale_id,map.get(sub.subject_id)]);if(!g)return res.status(400).json({message:'Invalid simulated grade.'});sub.grade_point=g.grade_point;}}res.json(calculateGpa(subjects));}catch(e){next(e);}});
router.post('/simulator/target-cgpa',auth,async(req,res,next)=>{try{const {target_cgpa,remaining_credits}=req.body;const [semesters]=await pool.execute('SELECT semester_id FROM semesters WHERE user_id=?',[req.user.userId]);let points=0,credits=0;for(const s of semesters){const [subs]=await pool.execute('SELECT credit_hours,grade_point FROM subjects WHERE semester_id=? AND grade_point IS NOT NULL',[s.semester_id]);const calc=calculateGpa(subs);points+=calc.weightedPoints;credits+=calc.credits;}const [[maxRow]]=await pool.execute('SELECT MAX(i.grade_point) AS max_point FROM grading_scales g JOIN grade_scale_items i ON i.scale_id=g.scale_id WHERE g.user_id=?',[req.user.userId]);const maxPoint=Number(maxRow.max_point||4);const result=calculateTarget(points,credits,Number(target_cgpa),Number(remaining_credits));result.currentCgpa=credits?Number((points/credits).toFixed(2)):null;result.completedCredits=credits;result.maxGradePoint=maxPoint;result.maximumPossibleCgpa=credits+Number(remaining_credits)>0?Number(((points+maxPoint*Number(remaining_credits))/(credits+Number(remaining_credits))).toFixed(2)):null;result.achievable=result.requiredGpa<=maxPoint&&result.requiredGpa>=0;res.json(result);}catch(e){res.status(400).json({message:e.message});}});
router.get('/analytics',auth,async(req,res,next)=>{try{const [sems]=await pool.execute('SELECT semester_id,semester_name,academic_year FROM semesters WHERE user_id=? ORDER BY semester_id',[req.user.userId]);const result=[];let points=0,credits=0;for(const s of sems){const [subs]=await pool.execute('SELECT credit_hours,grade_point FROM subjects WHERE semester_id=?',[s.semester_id]);const g=calculateGpa(subs);points+=g.weightedPoints;credits+=g.credits;result.push({...s,gpa:g.gpa,credits:g.credits,cgpa:credits?Number((points/credits).toFixed(2)):null});}res.json({semesters:result,cgpa:credits?Number((points/credits).toFixed(2)):null,totalCredits:credits});}catch(e){next(e);}});
export default router;
