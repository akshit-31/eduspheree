const ExamService = require('../services/ExamService');
const { emitEvent } = require('../services/socketService');
const asyncHandler = require('../utils/asyncHandler');
const prisma = require('../config/database');

/**
 * Controller for Exam related routes
 */

// Get all exams
const getExams = asyncHandler(async (req, res) => {
  const result = await ExamService.getExams(req.query);
  res.status(200).json({ 
    success: true,
    ...result 
  });
});

// Get teacher's assigned exam tasks
const getTeacherExams = asyncHandler(async (req, res) => {
  const userId = req.user.userId || req.user.id;
  const result = await ExamService.getTeacherExams(userId);
  res.status(200).json({ 
    success: true,
    ...result 
  });
});

// Get single exam
const getExam = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await ExamService.getExam(id);
  res.status(200).json({ 
    success: true,
    ...result 
  });
});

// Create exam
const createExam = asyncHandler(async (req, res) => {
  const exam = await ExamService.createExam(req.body);
  res.status(201).json({
    success: true,
    message: 'Exam created successfully',
    exam,
  });
});

// Update exam
const updateExam = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updatedExam = await ExamService.updateExam(id, req.body);
  
  res.status(200).json({
    success: true,
    message: 'Exam updated successfully',
    exam: updatedExam,
  });

  if (updatedExam.status === 'COMPLETED' || updatedExam.status === 'PUBLISHED') {
    emitEvent('EXAM_RESULT_PUBLISHED', { examId: id, classId: updatedExam.classId });
  }
});

// Delete exam
const deleteExam = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await ExamService.deleteExam(id);
  res.status(200).json({ 
    success: true,
    message: 'Exam deleted successfully' 
  });
});

// Add subject to exam
const addSubjectToExam = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const examSubject = await ExamService.addSubjectToExam(id, req.body);
  res.status(201).json({
    success: true,
    message: 'Subject added to exam successfully',
    examSubject,
  });
});

// Marks entry
const enterMarks = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const userId = req.user.userId || req.user.id;
  const userRole = req.user.role;
  
  const result = await ExamService.enterMarks(examId, req.body, userId, userRole);
  res.status(200).json({
    success: true,
    message: `Marks saved for ${result.saved} students`,
    saved: result.saved,
  });
});

// Consolidated marks
const getConsolidatedMarks = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const result = await ExamService.getConsolidatedMarks(examId);
  res.status(200).json({ 
    success: true,
    ...result 
  });
});

// Freeze exam
const freezeExam = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const userId = req.user?.userId || null;
  
  const updated = await ExamService.freezeExam(examId, userId);
  res.status(200).json({ 
    success: true,
    message: 'Exam results frozen', 
    exam: updated 
  });

  emitEvent('EXAM_RESULT_PUBLISHED', { examId: examId, classId: updated.classId });
});

// Unfreeze exam
const unfreezeExam = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const updated = await ExamService.unfreezeExam(examId);
  res.status(200).json({ 
    success: true,
    message: 'Exam results unfrozen', 
    exam: updated 
  });
});

// Legacy submit exam results — routes to enterMarks service for backward compatibility
const submitExamResults = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const userId = req.user.userId || req.user.id;
  const userRole = req.user.role;

  const result = await ExamService.enterMarks(examId, req.body, userId, userRole);
  res.status(201).json({
    success: true,
    message: `Exam results submitted for ${result.saved} students`,
    saved: result.saved,
  });
});

// Get student exam results
const getStudentExamResults = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const userId = req.user.userId || req.user.id;
  const userRole = req.user.role;
  const userRoles = req.user.roles || [userRole];

  // 1. Authorized roles who can view ANY student's results:
  // SUPER_ADMIN, ADMIN, TEACHER, PRINCIPAL, HOD
  const allowedRoles = ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'PRINCIPAL', 'HOD'];
  const hasGlobalAccess = userRoles.some(role => allowedRoles.includes(role));

  if (!hasGlobalAccess) {
    let isAuthorized = false;

    // Check student ownership (if logged in as student or via shared parent account)
    if (userRoles.includes('STUDENT')) {
      const student = await prisma.student.findFirst({ where: { userId } });
      if (student && student.id === studentId) {
        isAuthorized = true;
      }
    }

    // Check parent link by email/phone (if logged in as separate parent user)
    if (!isAuthorized && userRoles.includes('PARENT')) {
      const conditions = [];
      if (req.user.email) conditions.push({ email: req.user.email });
      if (req.user.phone) conditions.push({ phone: req.user.phone });

      if (conditions.length > 0) {
        const parent = await prisma.parent.findFirst({
          where: { OR: conditions }
        });
        if (parent) {
          const studentParent = await prisma.studentParent.findFirst({
            where: {
              studentId: studentId,
              parentId: parent.id
            }
          });
          if (studentParent) {
            isAuthorized = true;
          }
        }
      }
    }

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have permission to view these exam results'
      });
    }
  }

  const result = await ExamService.getStudentExamResults(studentId, req.query);
  res.status(200).json({ 
    success: true,
    ...result 
  });
});

// Get exam results report
const getExamResultsReport = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const result = await ExamService.getExamResultsReport(examId, req.query);
  res.status(200).json({ 
    success: true,
    ...result 
  });
});

module.exports = {
  getExams,
  getExam,
  createExam,
  updateExam,
  deleteExam,
  addSubjectToExam,
  enterMarks,
  getConsolidatedMarks,
  freezeExam,
  unfreezeExam,
  submitExamResults,
  getStudentExamResults,
  getExamResultsReport,
  getTeacherExams,
};
