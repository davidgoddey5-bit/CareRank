const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'db.json');

// Enable CORS and increase JSON payload limits for base64 file uploads
app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Serve static files from workspace
app.use(express.static(__dirname));

// Initialize Database File if it doesn't exist
function initDb() {
  if (!fs.existsSync(DB_FILE)) {
    const initialData = {
      users: [],
      symptoms: [],
      bookings: [],
      doctorProfiles: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf8');
  }
}

// Read database helper
function readDb() {
  initDb();
  try {
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading db file, resetting database", err);
    return { users: [], symptoms: [], bookings: [], doctorProfiles: [] };
  }
}

// Write database helper
function writeDb(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error("Error writing to db file", err);
  }
}

// Seed Vouched Laboratories
const LABS = [
  {
    id: "lab-1",
    name: "CareRank Apex Labs",
    location: "12 Joel Ogunnaike St, Ikeja GRA, Lagos",
    rating: 4.8,
    reviewsCount: 124,
    services: ["Complete Blood Count", "MRI Scan", "ECG / EKG", "Urinalysis"],
    rooms: [
      { name: "MRI Scanner Suite 1", type: "Imaging" },
      { name: "Blood Draw Booth A", type: "Phlebotomy" },
      { name: "Cardiology Suite", type: "Diagnostics" }
    ],
    image: "https://images.unsplash.com/photo-1579684389782-64d84b5e905d?auto=format&fit=crop&w=400&q=80"
  },
  {
    id: "lab-2",
    name: "Metro Diagnostics & Imaging",
    location: "45 Gana St, Maitama, Abuja",
    rating: 4.9,
    reviewsCount: 98,
    services: ["Ultrasound", "Digital X-Ray", "Hormonal Panel", "Pathology Lab"],
    rooms: [
      { name: "Ultrasound Room 2B", type: "Imaging" },
      { name: "X-Ray Vault 1", type: "Imaging" },
      { name: "Phlebotomy Station B", type: "Phlebotomy" }
    ],
    image: "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=400&q=80"
  },
  {
    id: "lab-3",
    name: "EchoScan Health Centre",
    location: "88 Olu Obasanjo Rd, Port Harcourt",
    rating: 4.7,
    reviewsCount: 76,
    services: ["CT Scan", "Mammography", "Biochemistry Analysis"],
    rooms: [
      { name: "CT Scan Room A", type: "Imaging" },
      { name: "Mammography Suite", type: "Specialized" },
      { name: "General Checkup Bay", type: "Diagnostics" }
    ],
    image: "https://images.unsplash.com/photo-1581594693702-fbdc51b2763b?auto=format&fit=crop&w=400&q=80"
  },
  {
    id: "lab-4",
    name: "Synlab Vouched Diagnostics",
    location: "21 Adeniran Ogunsanya St, Surulere, Lagos",
    rating: 4.9,
    reviewsCount: 240,
    services: ["Genomics & DNA", "Allergy Testing", "Endocrinology Profile", "PCR Test"],
    rooms: [
      { name: "Genomics Cleanroom", type: "Specialized" },
      { name: "Blood draw station C", type: "Phlebotomy" },
      { name: "Private Consultation Room", type: "Diagnostics" }
    ],
    image: "https://images.unsplash.com/photo-1530026405186-ed1ea0ac7a63?auto=format&fit=crop&w=400&q=80"
  }
];

// Server health check & active status
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date() });
});

// GET list of labs
app.get('/api/labs', (req, res) => {
  res.json(LABS);
});

// Authentication: Register
app.post('/api/auth/register', (req, res) => {
  const { email, firstName, lastName, phone, password, role, licenseNumber } = req.body;

  if (!email || !firstName || !lastName || !password || !role) {
    return res.status(400).json({ error: "Missing required registration parameters." });
  }

  const db = readDb();
  const existingUser = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existingUser) {
    return res.status(400).json({ error: "Email address already registered." });
  }

  const newUser = {
    id: 'u_' + Math.random().toString(36).substr(2, 9),
    email: email.toLowerCase(),
    firstName,
    lastName,
    phone: phone || '',
    password, // Stored plain text for prototype simplicity
    role,
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);

  // If registering as a doctor, create an empty onboarding doctor profile
  if (role === 'doctor') {
    const initialProfile = {
      email: email.toLowerCase(),
      licenseNumber: licenseNumber || '',
      bio: '',
      medicalSchool: '',
      graduationYear: '',
      clinicAddress: '',
      licenseFileUploaded: false,
      licenseFileName: '',
      certificateFileUploaded: false,
      certificateFileName: '',
      isVerified: false,
      completionPercentage: licenseNumber ? 25 : 0
    };
    db.doctorProfiles.push(initialProfile);
  }

  writeDb(db);
  res.status(201).json({
    message: "Registration successful",
    user: { email: newUser.email, firstName: newUser.firstName, lastName: newUser.lastName, role: newUser.role }
  });
});

// Authentication: Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const db = readDb();
  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);

  if (!user) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  res.json({
    message: "Login successful",
    user: {
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role
    }
  });
});

// Patient Symptoms Submit
app.post('/api/patient/symptoms', (req, res) => {
  const { email, symptoms, duration, severity, specialty } = req.body;

  if (!email || !symptoms || !duration || !severity || !specialty) {
    return res.status(400).json({ error: "Missing symptom request parameters." });
  }

  const db = readDb();
  const newSymptom = {
    id: 'symp_' + Math.random().toString(36).substr(2, 9),
    email: email.toLowerCase(),
    symptoms,
    duration,
    severity: parseInt(severity),
    specialty,
    status: 'Pending Review',
    submittedAt: new Date().toISOString()
  };

  db.symptoms.push(newSymptom);
  writeDb(db);

  res.status(201).json({ message: "Symptom form logged successfully", symptom: newSymptom });
});

// GET Patient Symptoms History
app.get('/api/patient/symptoms', (req, res) => {
  const email = req.query.email;
  if (!email) {
    return res.status(400).json({ error: "Email parameter is required." });
  }

  const db = readDb();
  const userSymptoms = db.symptoms
    .filter(s => s.email.toLowerCase() === email.toLowerCase())
    .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

  res.json(userSymptoms);
});

// Doctor Dashboard Profile & Uploads Onboarding
app.post('/api/doctor/onboard', (req, res) => {
  const { email, bio, medicalSchool, graduationYear, clinicAddress, licenseNumber, licenseFile, certificateFile } = req.body;

  if (!email) {
    return res.status(400).json({ error: "Doctor email is required." });
  }

  const db = readDb();
  let profile = db.doctorProfiles.find(p => p.email.toLowerCase() === email.toLowerCase());

  if (!profile) {
    // Fallback if profile doesn't exist for some reason
    profile = {
      email: email.toLowerCase(),
      licenseNumber: '',
      bio: '',
      medicalSchool: '',
      graduationYear: '',
      clinicAddress: '',
      licenseFileUploaded: false,
      licenseFileName: '',
      certificateFileUploaded: false,
      certificateFileName: '',
      isVerified: false,
      completionPercentage: 0
    };
    db.doctorProfiles.push(profile);
  }

  // Update text details if provided
  if (licenseNumber !== undefined) profile.licenseNumber = licenseNumber;
  if (bio !== undefined) profile.bio = bio;
  if (medicalSchool !== undefined) profile.medicalSchool = medicalSchool;
  if (graduationYear !== undefined) profile.graduationYear = graduationYear;
  if (clinicAddress !== undefined) profile.clinicAddress = clinicAddress;

  // Handle license file payload (base64 check or mock name)
  if (licenseFile) {
    profile.licenseFileUploaded = true;
    profile.licenseFileName = licenseFile.name || 'license_document.pdf';
  }

  // Handle certificate file payload (base64 check or mock name)
  if (certificateFile) {
    profile.certificateFileUploaded = true;
    profile.certificateFileName = certificateFile.name || 'school_certificate.pdf';
  }

  // Calculate accomplishment percentage
  let completedSteps = 0;
  // Step 1: Profile text inputs
  const profileFilled = (profile.bio && profile.medicalSchool && profile.graduationYear && profile.clinicAddress);
  if (profileFilled) completedSteps += 25;
  // Step 2: License number
  if (profile.licenseNumber) completedSteps += 25;
  // Step 3: License file
  if (profile.licenseFileUploaded) completedSteps += 25;
  // Step 4: Certificate file
  if (profile.certificateFileUploaded) completedSteps += 25;

  profile.completionPercentage = completedSteps;

  // If profile is fully completed, simulate verified status
  if (completedSteps === 100) {
    profile.isVerified = true;
  } else {
    profile.isVerified = false;
  }

  writeDb(db);
  res.json({ message: "Doctor profile updated successfully", profile });
});

// GET Doctor Profile Info
app.get('/api/doctor/profile', (req, res) => {
  const email = req.query.email;
  if (!email) {
    return res.status(400).json({ error: "Email parameter is required." });
  }

  const db = readDb();
  let profile = db.doctorProfiles.find(p => p.email.toLowerCase() === email.toLowerCase());

  if (!profile) {
    return res.status(404).json({ error: "Doctor profile not found." });
  }

  res.json(profile);
});

// Patient Lab Book Room
app.post('/api/labs/book', (req, res) => {
  const { email, labId, labName, roomName, bookingDate, bookingTime } = req.body;

  if (!email || !labId || !labName || !roomName || !bookingDate || !bookingTime) {
    return res.status(400).json({ error: "Missing required booking variables." });
  }

  const db = readDb();
  const newBooking = {
    id: 'bk_' + Math.random().toString(36).substr(2, 9),
    email: email.toLowerCase(),
    labId,
    labName,
    roomName,
    bookingDate,
    bookingTime,
    status: 'Confirmed',
    bookedAt: new Date().toISOString()
  };

  db.bookings.push(newBooking);
  writeDb(db);

  res.status(201).json({ message: "Lab booking created successfully", booking: newBooking });
});

// GET Patient Lab Bookings History
app.get('/api/labs/bookings', (req, res) => {
  const email = req.query.email;
  if (!email) {
    return res.status(400).json({ error: "Email parameter is required." });
  }

  const db = readDb();
  const userBookings = db.bookings
    .filter(b => b.email.toLowerCase() === email.toLowerCase())
    .sort((a, b) => new Date(b.bookedAt) - new Date(a.bookedAt));

  res.json(userBookings);
});

// Catch-all to serve index.html for undefined requests (acting as router fallback)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Start listening
app.listen(PORT, () => {
  console.log(`CareRank Express server is running on http://localhost:${PORT}`);
  console.log(`Database stored at ${DB_FILE}`);
});
