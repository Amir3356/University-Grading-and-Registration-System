import * as asmRepo from '../repositories/assessmentRepository.js';
import { getOfferingById } from '../repositories/offeringRepository.js';
import { newId } from '@ugs/shared/utils/idGenerator.js';
import { ConflictError, NotFoundError, ValidationError, ForbiddenError } from '@ugs/shared/utils/errors.js';
import { query } from '@ugs/shared/config/database.js';
import { logAudit } from '@ugs/shared/utils/auditLogger.js';

export async function listTeacherAssessments(params = {}, caller) {
  const queryParams = { ...params };
  if (caller.roleId === 'teacher') {
    queryParams.teacherId = caller.teacherId;
  } else if (caller.roleId === 'dept_head' && caller.departmentId) {
    queryParams.departmentId = caller.departmentId;
  }
  return await asmRepo.listAssessmentsPaginated(queryParams);
}

export async function listAssessments(offeringId, caller) {
  const offering = await getOfferingById(offeringId);
  if (!offering) throw new NotFoundError('Course offering');

  if (caller.roleId === 'teacher' && offering.teacher_id !== caller.teacherId) {
    throw new ForbiddenError('You can only view assessments for offerings assigned to you.');
  }

  return await asmRepo.listAssessmentsByOffering(offeringId);
}

export async function createAssessment(offeringId, data, caller) {
  const offering = await getOfferingById(offeringId);
  if (!offering) throw new NotFoundError('Course offering');

  if (caller.roleId === 'teacher' && offering.teacher_id !== caller.teacherId) {
    throw new ForbiddenError('You can only create assessments for offerings assigned to you.');
  }

  if (['submitted', 'approved', 'published'].includes(offering.grade_status)) {
    throw new ConflictError('Cannot add assessments: grades are locked while under review, approved, or published.');
  }

  const errors = {};
  if (!data.name?.trim()) errors.name = 'Assessment name is required.';
  if (!data.type) errors.type = 'Assessment type is required.';

  const weight = parseFloat(data.weight);
  if (Number.isNaN(weight) || weight < 0.5 || weight > 100) {
    errors.weight = 'Weight must be between 0.5% and 100%.';
  }

  const maxMarks = data.maxMarks !== undefined && data.maxMarks !== null
    ? parseFloat(data.maxMarks)
    : weight;
  if (Number.isNaN(maxMarks) || maxMarks < 0.5 || maxMarks > 1000) {
    errors.maxMarks = 'Max marks must be between 0.5 and 1000.';
  }

  const dueDate = data.dueDate || new Date().toISOString().slice(0, 10);

  if (Object.keys(errors).length > 0) throw new ValidationError('Invalid assessment data.', errors);

  // Check unique name within offering
  const existingList = await asmRepo.listAssessmentsByOffering(offeringId);
  if (existingList.some((a) => a.name.toLowerCase() === data.name.trim().toLowerCase())) {
    throw new ValidationError('An assessment with this name already exists in this course.', {
      name: 'Assessment name must be unique.',
    });
  }

  // Weight check
  const currentWeightSum = await asmRepo.sumWeights(offeringId);
  if (currentWeightSum + weight > 100.001) {
    const remaining = Math.max(0, 100 - currentWeightSum);
    throw new ValidationError(`Total weights cannot exceed 100%. Remaining weight available: ${remaining}%.`, {
      weight: `Remaining weight available is ${remaining}%.`,
    });
  }

  const id = newId('asm');
  const asm = await asmRepo.createAssessment({
    id,
    offeringId,
    name: data.name.trim(),
    type: data.type,
    maxMarks,
    weight,
    dueDate,
    description: data.description || null,
  });

  await logAudit({
    actor: caller,
    action: 'create',
    entityType: 'assessment',
    entityId: asm.id,
    entityName: `${asm.name} (${offering.course?.code || ''})`,
    departmentId: offering.course?.departmentId || caller?.departmentId,
    description: `Created assessment "${asm.name}" (${asm.weight}%) for ${offering.course?.code || ''}`,
    details: { after: asm, offeringId },
  });

  return asm;
}

export async function updateAssessment(id, data, caller) {
  const existing = await asmRepo.findById(id);
  if (!existing) throw new NotFoundError('Assessment');

  const offering = await getOfferingById(existing.offering_id);
  if (!offering) throw new NotFoundError('Course offering');

  if (caller.roleId === 'teacher' && offering.teacher_id !== caller.teacherId) {
    throw new ForbiddenError('You can only update assessments for offerings assigned to you.');
  }

  if (['submitted', 'approved', 'published'].includes(offering.grade_status)) {
    throw new ConflictError('Cannot update assessments: grades are locked while under review, approved, or published.');
  }

  if (data.name?.trim()) {
    const existingList = await asmRepo.listAssessmentsByOffering(existing.offering_id);
    if (existingList.some((a) => a.id !== id && a.name.toLowerCase() === data.name.trim().toLowerCase())) {
      throw new ValidationError('An assessment with this name already exists in this course.', {
        name: 'Assessment name must be unique.',
      });
    }
  }

  if (data.weight) {
    const weight = parseFloat(data.weight);
    const otherWeightSum = await asmRepo.sumWeights(existing.offering_id, id);
    if (otherWeightSum + weight > 100.001) {
      const remaining = Math.max(0, 100 - otherWeightSum);
      throw new ValidationError(`Total weights cannot exceed 100%. Remaining weight available: ${remaining}%.`, {
        weight: `Remaining weight available is ${remaining}%.`,
      });
    }
    if (data.maxMarks === undefined || data.maxMarks === null) {
      data.maxMarks = weight;
    }
  }

  if (data.maxMarks !== undefined && data.maxMarks !== null) {
    const maxMarks = parseFloat(data.maxMarks);
    const highestMark = await asmRepo.highestEnteredScore(id);
    if (maxMarks < highestMark) {
      throw new ValidationError(`Max marks cannot be lower than the highest mark already entered (${highestMark}).`, {
        maxMarks: `Cannot be lower than highest mark (${highestMark}).`,
      });
    }
  }

  const asm = await asmRepo.updateAssessment(id, data);

  await logAudit({
    actor: caller,
    action: 'update',
    entityType: 'assessment',
    entityId: id,
    entityName: `${asm.name} (${offering.course?.code || ''})`,
    departmentId: offering.course?.departmentId || caller?.departmentId,
    description: `Updated assessment "${asm.name}" for ${offering.course?.code || ''}`,
    details: { before: existing, after: asm, offeringId: existing.offering_id },
  });

  return asm;
}

export async function deleteAssessment(id, caller) {
  const existing = await asmRepo.findById(id);
  if (!existing) throw new NotFoundError('Assessment');

  const offering = await getOfferingById(existing.offering_id);
  if (!offering) throw new NotFoundError('Course offering');

  if (caller.roleId === 'teacher' && offering.teacher_id !== caller.teacherId) {
    throw new ForbiddenError('You can only delete assessments for offerings assigned to you.');
  }

  if (['submitted', 'approved', 'published'].includes(offering.grade_status)) {
    throw new ConflictError('Cannot delete assessments: grades are locked while under review, approved, or published.');
  }

  await asmRepo.deleteAssessment(id);

  await logAudit({
    actor: caller,
    action: 'delete',
    entityType: 'assessment',
    entityId: id,
    entityName: `${existing.name} (${offering.course?.code || ''})`,
    departmentId: offering.course?.departmentId || caller?.departmentId,
    description: `Deleted assessment "${existing.name}" from ${offering.course?.code || ''}`,
    details: { before: existing, offeringId: existing.offering_id },
  });

  return { ok: true, offeringId: existing.offering_id };
}

export async function releaseAssessment(id, isReleased, caller) {
  const existing = await asmRepo.findById(id);
  if (!existing) throw new NotFoundError('Assessment');

  const offering = await getOfferingById(existing.offering_id);
  if (!offering) throw new NotFoundError('Course offering');

  if (caller.roleId === 'teacher' && offering.teacher_id !== caller.teacherId) {
    throw new ForbiddenError('You can only release assessments for offerings assigned to you.');
  }

  const updated = await asmRepo.setReleased(id, isReleased);

  if (isReleased) {
    // Notify all enrolled students
    const enrRes = await query(
      `SELECT s.user_id, c.code, c.title
       FROM course_enrollments ce
       JOIN students s ON s.id = ce.student_id
       JOIN course_offerings co ON co.id = ce.offering_id
       JOIN courses c ON c.id = co.course_id
       WHERE ce.offering_id = $1 AND ce.status != 'withdrawn'`,
      [existing.offering_id]
    );

    for (const e of enrRes.rows) {
      const notifId = newId('ntf');
      await query(
        `INSERT INTO notifications (id, user_id, title, message, type, link)
         VALUES ($1, $2, 'Marks Released', $3, 'marks_released', '/student/assessments')`,
        [
          notifId,
          e.user_id,
          `Marks for assessment "${existing.name}" in ${e.code} (${e.title}) have been released.`,
        ]
      );
    }
  }

  return updated;
}

export async function applyTemplate(offeringId) {
  const offering = await getOfferingById(offeringId);
  if (!offering) throw new NotFoundError('Course offering');

  const count = await asmRepo.applyTemplate(offeringId, offering.course.department.id);
  return { applied: count };
}
