const express = require('express');
const {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
} = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Every student route needs a logged-in user.
// Reading is allowed for both roles; creating, updating and deleting
// are admin-only (enforced by the authorize middleware).
router.use(protect);

router
  .route('/')
  .post(authorize('admin'), createStudent)
  .get(getStudents);

router
  .route('/:id')
  .get(getStudentById)
  .put(authorize('admin'), updateStudent)
  .delete(authorize('admin'), deleteStudent);

module.exports = router;
