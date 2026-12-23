const Student = require('../models/Student');

// @desc    Add a student
// @route   POST /api/students
// @access  Private/Admin
const createStudent = async (req, res, next) => {
  try {
    const { name, email, age, marks, city, department } = req.body;

    if (!name || !email || age === undefined || marks === undefined || !city || !department) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, age, marks, city and department are all required',
      });
    }

    const student = await Student.create({ name, email, age, marks, city, department });

    res.status(201).json({
      success: true,
      message: 'Student added successfully',
      data: student,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all students, with optional search / filtering / sorting
// @route   GET /api/students
// @access  Private (admin + student)
//
// Query examples:
//   /api/students?city=Delhi
//   /api/students?department=Computer Science
//   /api/students?minMarks=80              -> marks greater than 80
//   /api/students?minAge=18&maxAge=22      -> age within the range
//   /api/students?sort=marks:desc          -> highest marks first
//   /api/students?sort=marks:asc           -> lowest marks first
//   Filters combine: ?city=Delhi&minMarks=75&sort=marks:desc
const getStudents = async (req, res, next) => {
  try {
    const { city, department, minMarks, minAge, maxAge, sort, search } = req.query;
    const filter = {};

    if (city) filter.city = { $regex: `^${city}$`, $options: 'i' };
    if (department) filter.department = { $regex: `^${department}$`, $options: 'i' };
    if (search) filter.name = { $regex: search, $options: 'i' };

    // Marks greater than the specified value
    if (minMarks !== undefined) {
      filter.marks = { $gt: Number(minMarks) };
    }

    // Age within a range (either bound may be given alone)
    if (minAge !== undefined || maxAge !== undefined) {
      filter.age = {};
      if (minAge !== undefined) filter.age.$gte = Number(minAge);
      if (maxAge !== undefined) filter.age.$lte = Number(maxAge);
    }

    // Sorting: only marks sorting is required by the assignment.
    // Default: newest first.
    let sortOption = { createdAt: -1 };
    if (sort === 'marks:asc') sortOption = { marks: 1 };
    if (sort === 'marks:desc') sortOption = { marks: -1 };

    const students = await Student.find(filter).sort(sortOption);

    res.status(200).json({
      success: true,
      count: students.length,
      data: students,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a single student by ID
// @route   GET /api/students/:id
// @access  Private (admin + student)
const getStudentById = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res
        .status(404)
        .json({ success: false, message: 'Student not found' });
    }

    res.status(200).json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a student
// @route   PUT /api/students/:id
// @access  Private/Admin
const updateStudent = async (req, res, next) => {
  try {
    const { name, email, age, marks, city, department } = req.body;

    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { name, email, age, marks, city, department },
      { new: true, runValidators: true }
    );

    if (!student) {
      return res
        .status(404)
        .json({ success: false, message: 'Student not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Student updated successfully',
      data: student,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a student
// @route   DELETE /api/students/:id
// @access  Private/Admin
const deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);

    if (!student) {
      return res
        .status(404)
        .json({ success: false, message: 'Student not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Student deleted successfully',
      data: student,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
};
