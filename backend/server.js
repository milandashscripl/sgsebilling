const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const path = require('path');

// Change this line to include your new Vercel frontend URL:

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();

const allowedOrigins = [
  'https://sgsebillings.netlify.app',
  'https://sgsebillings.vercel.app',
  'https://sgsebilling.vercel.app',
  'https://sgsebilling.onrender.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  ...String(process.env.ALLOWED_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean)
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS origin not allowed: ${origin}`));
  },
  credentials: true
}));
app.options('*', cors({ origin: allowedOrigins, credentials: true }));
const PORT = Number(process.env.PORT || 5001);
const mongoUri = process.env.MONGODB_URI || (process.env.MONGODB_USERNAME && process.env.MONGODB_PASSWORD
  ? `mongodb+srv://${encodeURIComponent(process.env.MONGODB_USERNAME)}:${encodeURIComponent(process.env.MONGODB_PASSWORD)}@cluster0.vfl7zua.mongodb.net`
  : undefined);
let isMongoConnected = false;
let mongoMode = 'none';

app.use(express.json());
app.use(morgan('dev'));

app.get('/health', (req, res) => {
  res.json({
    ok: true,
    message: 'SGSE billing API is running',
    database: isMongoConnected ? 'connected' : 'disconnected',
    mode: mongoMode
  });
});

const authRoutes = require('./routes/authRoutes');
const itemRoutes = require('./routes/itemRoutes');
const itemTypeRoutes = require('./routes/itemTypeRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const invoiceRoutes = require('./routes/invoiceRoutes');
const reportRoutes = require('./routes/reportRoutes');
const userRoutes = require('./routes/userRoutes');
const accountingRoutes = require('./routes/accountingRoutes');
const contactRoutes = require('./routes/contactRoutes');
const setupRoutes = require('./routes/setupRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const quotationRoutes = require('./routes/quotationRoutes');
const { authStore } = require('./utils/authStore');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/item-types', itemTypeRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/users', userRoutes);
app.use('/api/accounting', accountingRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/setups', setupRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/quotations', quotationRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true }));

const startServer = () => {
  const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Stop the existing process and try again.`);
      process.exit(1);
    }
    throw err;
  });
};

const connectToDatabase = async () => {
  mongoose.set('strictQuery', false);

  if (!mongoUri) {
    console.warn('No MongoDB URI configured. Starting in local mode without a database.');
    mongoMode = 'local';
    return;
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      autoIndex: true
    });
    isMongoConnected = true;
    mongoMode = 'atlas';
    console.log('MongoDB connected');
  } catch (err) {
    isMongoConnected = false;
    console.error('MongoDB connection error:', err.message);
    if (process.env.MONGODB_URI) {
      console.error('MongoDB URI is configured, but connection failed. Exiting so the service does not run in local-memory mode.');
      process.exit(1);
    }
    console.warn('No MongoDB connection available. Starting in local mode without a database.');
    mongoMode = 'local';
  }
};

(async () => {
  try {
    await connectToDatabase();
  } catch (err) {
    console.error('Database bootstrap failed:', err.message);
  }

  try {
    if (mongoose.connection.readyState === 1) {
      const adminEmail = process.env.ADMIN_EMAIL || 'suryagharsolarenergy@gmail.com';
      const adminPassword = process.env.ADMIN_PASSWORD || '123456';
      const existingAdmin = await User.findOne({ email: adminEmail });
      if (existingAdmin) {
        if (existingAdmin.role !== 'admin') {
          existingAdmin.role = 'admin';
          await existingAdmin.save();
        }
      } else {
        const hashed = await bcrypt.hash(adminPassword, 10);
        await User.create({
          name: process.env.ADMIN_NAME || 'Surya Ghar Solar Energy',
          email: adminEmail,
          password: hashed,
          role: 'admin'
        });
      }
      const callers = await User.find({ role: 'caller' });
      const callerPassword = process.env.CALLER_PASSWORD;
      if (callerPassword) {
        const callerPasswordHash = await bcrypt.hash(callerPassword, 10);
        for (const caller of callers) {
          const callerId = String(caller.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          if (callerId && !caller.email) caller.email = `${callerId}@gmail.com`;
          caller.password = callerPasswordHash;
          await caller.save();
        }
      }
    } else {
      await authStore.seedDefaultAdmin();
      await authStore.migrateCallers();
    }
  } catch (err) {
    console.error('Admin seed failed:', err.message);
  }

  startServer();
})();

mongoose.connection.on('connected', () => {
  isMongoConnected = true;
  console.log('MongoDB connection established');
});

mongoose.connection.on('error', (err) => {
  isMongoConnected = false;
  console.error('MongoDB connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  isMongoConnected = false;
  console.warn('MongoDB disconnected');
});
