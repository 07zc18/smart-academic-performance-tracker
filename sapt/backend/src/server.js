import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import api from './routes/api.js';
import { pool } from './config/db.js';
dotenv.config();
const app=express();
const allowedOrigins = new Set([
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5175',
  'http://127.0.0.1:5175',
  'http://localhost:4173',
  'http://127.0.0.1:4173'
].filter(Boolean).map(origin => origin.replace(/\/+$/, '')));

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }

    return callback(null, false);
  }
}));

app.use(express.json({limit:'1mb'}));
app.get('/api/health',async(req,res)=>{try{await pool.query('SELECT 1');res.json({status:'ok',database:'connected',app:'SAPT API'});}catch{res.status(503).json({status:'error',database:'disconnected'});}});
app.use('/api',api);
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({message:'Server error. Check the backend terminal for details.'});});
const port=process.env.PORT||5000;app.listen(port,()=>console.log(`SAPT API running at http://localhost:${port}`));
