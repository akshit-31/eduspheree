const prisma = require('../config/database');
const { uploadToCloudinary, deleteFromCloudinary } = require('../config/cloudinary');
const { createUploader } = require('../utils/fileUpload');
const path = require('path');
const fs = require('fs');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../config/logger');

// Configure uploader for temporary storage before Cloudinary upload
const upload = createUploader({
    folder: 'temp',
    type: 'all',
    maxSizeBytes: 10 * 1024 * 1024, // 10MB
}).single('file');

/**
 * Upload a student document
 * POST /api/students/:id/documents
 */
const uploadDocument = asyncHandler(async (req, res) => {
    return new Promise((resolve, reject) => {
        upload(req, res, async (err) => {
            if (err) return res.status(400).json({ 
                success: false,
                message: err.message 
            });
            
            try {
                if (!req.file) return res.status(400).json({ 
                    success: false,
                    message: 'No file uploaded' 
                });

                const { id: studentId } = req.params;
                const { documentType, documentName } = req.body;

                if (!documentType || !documentName) {
                    // Clean up temp file
                    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
                    return res.status(400).json({ 
                        success: false,
                        message: 'documentType and documentName are required' 
                    });
                }

                // Verify student exists and requester has permission
                const studentService = require('../services/studentService');
                let student;
                try {
                    student = await studentService.getStudentById(studentId, req.user);
                } catch (error) {
                    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
                    return res.status(error.statusCode || 404).json({ 
                        success: false,
                        message: error.message || 'Student not found' 
                    });
                }

                // Upload to Cloudinary
                const folder = `edusphere/students/${studentId}/documents`;
                const result = await uploadToCloudinary(req.file.path, folder);

                // Save metadata to database
                const document = await prisma.studentDocument.create({
                    data: {
                        studentId,
                        documentType,
                        documentName,
                        fileUrl: result.secure_url,
                        fileSize: req.file.size,
                        mimeType: req.file.mimetype,
                        uploadedBy: req.user.id,
                    },
                });

                // Clean up temp file
                if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

                res.status(201).json({
                    success: true,
                    message: 'Document uploaded successfully',
                    document,
                });
                resolve();
            } catch (error) {
                logger.error('Upload document error:', error);
                if (req.file && fs.existsSync(req.file.path)) {
                    fs.unlinkSync(req.file.path);
                }
                res.status(500).json({ 
                    success: false,
                    message: 'Internal server error' 
                });
                resolve(); // Resolve because we handled the error manually to ensure file cleanup
            }
        });
    });
});

/**
 * Get all documents for a student
 * GET /api/students/:id/documents
 */
const getStudentDocuments = asyncHandler(async (req, res) => {
    const { id: studentId } = req.params;

    // Check permissions: Student can see own, Parent can see linked student
    const userRole = req.user.role;
    const userRoles = req.user.roles || [userRole];

    if (userRoles.includes('STUDENT') || userRoles.includes('PARENT')) {
        let isAuthorized = false;

        if (userRoles.includes('STUDENT')) {
            const student = await prisma.student.findFirst({ 
                where: { userId: req.user.id } 
            });
            if (student && student.id === studentId) {
                isAuthorized = true;
            }
        }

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
                message: 'Access denied' 
            });
        }
    }

    // Teacher check: Only class teacher can view documents
    if (req.user.role === 'TEACHER') {
        const teacher = await prisma.teacher.findUnique({ 
            where: { userId: req.user.id },
            include: { assignedClass: true }
        });
        const student = await prisma.student.findUnique({ where: { id: studentId } });
        
        if (!teacher || !student || teacher.assignedClass?.id !== student.currentClassId) {
            return res.status(403).json({ 
                success: false,
                message: 'Access denied: You are only allowed to view documents for your assigned class.' 
            });
        }
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const [documents, total] = await Promise.all([
        prisma.studentDocument.findMany({
            where: { studentId },
            orderBy: { uploadedAt: 'desc' },
            skip,
            take: limit
        }),
        prisma.studentDocument.count({ where: { studentId } })
    ]);

    res.status(200).json({ 
        success: true,
        documents,
        pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        }
    });
});

/**
 * Delete a student document
 * DELETE /api/students/documents/:documentId
 */
const deleteDocument = asyncHandler(async (req, res) => {
    const { documentId } = req.params;

    const document = await prisma.studentDocument.findUnique({
        where: { id: documentId },
        include: { student: true },
    });

    if (!document) {
        return res.status(404).json({ 
            success: false,
            message: 'Document not found' 
        });
    }

    // Permissions: Only owner (if student) or Admin can delete
    if (req.user.role === 'STUDENT') {
        if (document.student.userId !== req.user.id) {
            return res.status(403).json({ 
                success: false,
                message: 'Access denied' 
            });
        }
    } else if (req.user.role !== 'SUPER_ADMIN' && req.user.role !== 'ADMIN') {
        return res.status(403).json({ 
            success: false,
            message: 'Access denied' 
        });
    }

    // Extract public ID from Cloudinary URL correctly by removing only the last extension
    const parts = document.fileUrl.split('/');
    const fileNameWithExt = parts[parts.length - 1];
    const fileNameWithoutExt = fileNameWithExt.substring(0, fileNameWithExt.lastIndexOf('.'));
    const publicId = `edusphere/students/${document.studentId}/documents/${fileNameWithoutExt}`;

    // Delete from Cloudinary
    await deleteFromCloudinary(publicId);

    // Delete from database
    await prisma.studentDocument.delete({ where: { id: documentId } });

    res.status(200).json({ 
        success: true,
        message: 'Document deleted successfully' 
    });
});

module.exports = {
    uploadDocument,
    getStudentDocuments,
    deleteDocument,
};
