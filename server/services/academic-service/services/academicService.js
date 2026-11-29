import * as deptRepo from '../repositories/departmentRepository.js';
import * as progRepo from '../repositories/programRepository.js';
import * as courseRepo from '../repositories/courseRepository.js';
import * as calRepo from '../repositories/calendarRepository.js';
import { query } from '@ugs/shared/config/database.js';
import { newId } from '@ugs/shared/utils/idGenerator.js';
import { ConflictError, NotFoundError, ValidationError, ForbiddenError } from '@ugs/shared/utils/errors.js';
import { logAudit } from '@ugs/shared/utils/auditLogger.js';
import { cached, invalidate } from '@ugs/shared/cache/index.js';

// ----------------- Departments -----------------

export async function listDepartments(search) {
  return await deptRepo.listDepartments(search);
}

export async function getDepartmentById(id) {
  const dept = await deptRepo.findById(id);
  if (!dept) throw new NotFoundError('Department');
  return dept;
}


async function createDepartmentUncached(data, _user) {
  if (!data.name?.trim()) throw new ValidationError('Department name is required.', { name: 'Name is required.' });
  let code = data.code?.trim().toUpperCase();
  if (!code) {
    code = data.name.trim().split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 6);
  }

  const existingCode = await deptRepo.findByCode(code);
  if (existingCode) throw new ValidationError('Department code is already in use.', { code: 'Code is already in use.' });

  const id = `dep_${code.toLowerCase()}`;
  const dept = await deptRepo.createDepartment({
    id,
    code,
    name: data.name.trim(),
    description: data.description,
    headTeacherId: data.headTeacherId,
  });

  return dept;
}

async function updateDepartmentUncached(id, data, _user) {
  const existing = await deptRepo.findById(id);
  if (!existing) throw new NotFoundError('Department');

  const dept = await deptRepo.updateDepartment(id, {
    code: data.code?.trim().toUpperCase(),
    name: data.name?.trim(),
    description: data.description,
    headTeacherId: data.headTeacherId,
  });

  return dept;
}

async function deleteDepartmentUncached(id, _user) {
  const existing = await deptRepo.findById(id);
  if (!existing) throw new NotFoundError('Department');

  const hasDeps = await deptRepo.hasDependencies(id);
  if (hasDeps) {
    throw new ConflictError('Cannot delete department with associated courses, teachers, or students.');
  }

  await deptRepo.deleteDepartment(id);
  return { ok: true };
}

// ----------------- Programs -----------------

export async function listPrograms({ departmentId } = {}) {
  return await progRepo.listPrograms({ departmentId });
}

export async function getProgramById(id, user = null) {
  const prog = await progRepo.findById(id);
  if (!prog) throw new NotFoundError('Program');
  if (user?.roleId === 'dept_head' && prog.department_id !== user.departmentId) {
    throw new ForbiddenError('You can only view programs in your department.');
  }
  return prog;
}


async function createProgramUncached(data, _user) {
  if (!data.name?.trim()) throw new ValidationError('Program name is required.', { name: 'Name is required.' });
  if (!data.code?.trim()) throw new ValidationError('Program code is required.', { code: 'Code is required.' });
  if (!data.departmentId) throw new ValidationError('Department is required.', { departmentId: 'Department is required.' });

  const id = newId('prg');
  const prog = await progRepo.createProgram({
    id,
    departmentId: data.departmentId,
    code: data.code.trim().toUpperCase(),
    name: data.name.trim(),
    durationYears: data.durationYears || 4,
    requiredCredits: data.requiredCredits || 140,
  });

  return prog;
}

async function updateProgramUncached(id, data, _user) {
  const prog = await progRepo.updateProgram(id, data);
  if (!prog) throw new NotFoundError('Program');

  return prog;
}

async function deleteProgramUncached(id, _user) {
  const hasStudents = await progRepo.hasStudents(id);
  if (hasStudents) {
    throw new ConflictError('Cannot delete program with registered students.');
  }
  await progRepo.deleteProgram(id);
  return { ok: true };
}

export async function getProgramCurriculum(programId) {
  return await progRepo.getCurriculum(programId);
}

export async function updateProgramCurriculum(programId, coursesList, _user) {
  await progRepo.updateCurriculum(programId, coursesList);
  return await progRepo.getCurriculum(programId);
}

// ----------------- Courses -----------------

export async function listCourses(filters = {}, user) {
  const queryFilters = { ...filters };
  if (user?.roleId === 'dept_head') {
    queryFilters.departmentId = user.departmentId;
  } else if (queryFilters.departmentId === 'all') {
    delete queryFilters.departmentId;
  }
  return await courseRepo.listCourses(queryFilters);
}

export async function getCourseById(id) {
  const course = await courseRepo.findById(id);
  if (!course) throw new NotFoundError('Course');
  return course;
}


export async function createCourse(data, user) {
  if (user?.roleId === 'dept_head') {
    if (!user.departmentId && user.id) {
      const tRes = await query(`SELECT department_id FROM teachers WHERE user_id = $1 LIMIT 1`, [user.id]);
      if (tRes.rows.length > 0 && tRes.rows[0].department_id) {
        user.departmentId = tRes.rows[0].department_id;
      }
    }
    if (!user.departmentId) {
      throw new ForbiddenError('Department head does not have an assigned department.');
    }
    data.departmentId = user.departmentId;
  }

  const errors = {};
  const code = data.code?.trim().toUpperCase();
  if (!code) {
    errors.code = 'Course code is required.';
  } else if (!/^[A-Z0-9\s_-]{1,10}$/i.test(code)) {
    errors.code = 'Course code accepts letters and numbers (up to 10 characters).';
  }
  if (!data.title?.trim()) errors.title = 'Course title is required.';
  if (!data.departmentId) errors.departmentId = 'Department is required.';
  const creditHours = parseInt(data.creditHours, 10);
  if (Number.isNaN(creditHours) || creditHours < 1 || creditHours > 6) {
    errors.creditHours = 'Credit hours must be between 1 and 6.';
  }

  if (Object.keys(errors).length > 0) throw new ValidationError('Invalid course input.', errors);

  const existing = await courseRepo.findByCode(code);
  if (existing) throw new ValidationError('Course code already exists.', { code: 'Course code already exists.' });

  let id = `crs_${code.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
  const idExists = await courseRepo.findById(id);
  if (idExists) {
    id = `${id}_${Date.now().toString(36)}`;
  }
  const course = await courseRepo.createCourse({
    id,
    code,
    title: data.title.trim(),
    departmentId: data.departmentId,
    creditHours,
    level: data.level || 100,
    description: data.description,
  });

  await logAudit({
    actor: user,
    action: 'create',
    entityType: 'course',
    entityId: course.id,
    entityName: `${course.code} - ${course.title}`,
    departmentId: course.departmentId || course.department_id || data.departmentId,
    description: `Created course ${course.code} - ${course.title}`,
    details: { after: course },
  });

  return course;
}

export async function updateCourse(id, data, user) {
  const existing = await courseRepo.findById(id);
  if (!existing) throw new NotFoundError('Course');

  if (user?.roleId === 'dept_head') {
    if (existing.department_id && user.departmentId && existing.department_id !== user.departmentId) {
      throw new ForbiddenError('You can only update courses in your department.');
    }
    data.departmentId = user.departmentId || existing.department_id;
  }

  // If credit hours changed, check if published grades exist
  if (data.creditHours && parseInt(data.creditHours, 10) !== existing.credit_hours) {
    const hasPub = await courseRepo.hasPublishedGrades(id);
    if (hasPub) {
      throw new ConflictError('Cannot change credit hours after grades have been published for this course.');
    }
  }

  // If code is being changed, verify it's unique
  if (data.code && data.code.trim().toUpperCase() !== existing.code.toUpperCase()) {
    const codeExists = await courseRepo.findByCode(data.code.trim().toUpperCase());
    if (codeExists && codeExists.id !== id) {
      throw new ValidationError('Course code already exists.', { code: 'Course code already exists.' });
    }
  }

  await courseRepo.updateCourse(id, {
    code: data.code?.trim().toUpperCase(),
    title: data.title?.trim(),
    departmentId: data.departmentId,
    creditHours: data.creditHours ? parseInt(data.creditHours, 10) : undefined,
    level: data.level ? parseInt(data.level, 10) : undefined,
    description: data.description,
    status: data.status,
  });

  const updated = await courseRepo.findById(id);

  await logAudit({
    actor: user,
    action: 'update',
    entityType: 'course',
    entityId: id,
    entityName: `${updated.code} - ${updated.title}`,
    departmentId: updated.department_id || user.departmentId,
    description: `Updated course details for ${updated.code} - ${updated.title}`,
    details: { before: existing, after: updated },
  });

  return updated;
}

export async function deleteCourse(id, user) {
  const existing = await courseRepo.findById(id);
  if (!existing) throw new NotFoundError('Course');

  if (user?.roleId === 'dept_head') {
    if (existing.department_id && user.departmentId && existing.department_id !== user.departmentId) {
      throw new ForbiddenError('You can only delete courses in your department.');
    }
  }

  const hasOff = await courseRepo.hasOfferings(id);
  if (hasOff) {
    throw new ConflictError('Cannot delete a course that was ever offered. Archive it instead.');
  }

  await courseRepo.deleteCourse(id);

  await logAudit({
    actor: user,
    action: 'delete',
    entityType: 'course',
    entityId: id,
    entityName: `${existing.code} - ${existing.title}`,
    departmentId: existing.department_id || user.departmentId,
    description: `Deleted course ${existing.code} - ${existing.title}`,
    details: { before: existing },
  });

  return { ok: true };
}

// ----------------- Calendar -----------------

export async function listAcademicCalendar() {
  return await calRepo.listAcademicCalendar();
}

async function createAcademicYearUncached(data, _user) {
  if (!data.name?.trim()) throw new ValidationError('Academic year name is required.', { name: 'Name is required.' });
  if (!data.startDate || !data.endDate) throw new ValidationError('Dates are required.');
  if (data.endDate <= data.startDate) throw new ValidationError('End date must be after start date.');

  const id = `ay_${data.name.trim().replace('/', '_')}`;
  const year = await calRepo.createAcademicYear({
    id,
    name: data.name.trim(),
    startDate: data.startDate,
    endDate: data.endDate,
  });

  return year;
}

async function updateAcademicYearUncached(id, data, _user) {
  const year = await calRepo.updateAcademicYear(id, data);
  if (!year) throw new NotFoundError('Academic year');

  return year;
}

async function createSemesterUncached(data, _user) {
  if (!data.academicYearId) throw new ValidationError('Academic year is required.', { academicYearId: 'Required' });
  if (!data.term) throw new ValidationError('Term is required.', { term: 'Required' });
  if (!data.startDate || !data.endDate) throw new ValidationError('Dates are required.');

  const id = `sem_${Date.now()}`;
  const termLabels = { first: 'First Semester', second: 'Second Semester', summer: 'Summer Semester' };
  const year = await calRepo.getAcademicYearById(data.academicYearId);
  const yearPrefix = year?.name?.split('/')[0] || new Date(data.startDate).getFullYear();
  const name = data.name || `${yearPrefix} ${termLabels[data.term] || data.term}`;

  const sem = await calRepo.createSemester({
    id,
    academicYearId: data.academicYearId,
    term: data.term,
    name,
    startDate: data.startDate,
    endDate: data.endDate,
    gradeSubmissionDeadline: data.gradeSubmissionDeadline || data.endDate,
    withdrawalDeadline: data.withdrawalDeadline || null,
  });

  return sem;
}

async function updateSemesterUncached(id, data, _user) {
  const sem = await calRepo.updateSemester(id, data);
  if (!sem) throw new NotFoundError('Semester');

  return sem;
}

async function setCurrentSemesterUncached(id, _user) {
  const target = await calRepo.setCurrentSemester(id);
  if (!target) throw new NotFoundError('Semester');

  return target;
}

async function deleteSemesterUncached(id, _user) {
  const sem = await calRepo.getSemesterById(id);
  if (!sem) throw new NotFoundError('Semester');
  if (sem.is_current) throw new ConflictError('Cannot delete the current active semester.');

  const hasOff = await calRepo.hasOfferings(id);
  if (hasOff) throw new ConflictError('Cannot delete semester that has course offerings assigned.');

  await calRepo.deleteSemester(id);
  return { ok: true };
}

// ---- Cache invalidation: departments, programs or the calendar changed ----

export async function createDepartment(...args) {
  const result = await createDepartmentUncached(...args);
  await invalidate('academic');
  return result;
}

export async function updateDepartment(...args) {
  const result = await updateDepartmentUncached(...args);
  await invalidate('academic');
  return result;
}

export async function deleteDepartment(...args) {
  const result = await deleteDepartmentUncached(...args);
  await invalidate('academic');
  return result;
}

export async function createProgram(...args) {
  const result = await createProgramUncached(...args);
  await invalidate('academic');
  return result;
}

export async function updateProgram(...args) {
  const result = await updateProgramUncached(...args);
  await invalidate('academic');
  return result;
}

export async function deleteProgram(...args) {
  const result = await deleteProgramUncached(...args);
  await invalidate('academic');
  return result;
}

export async function createAcademicYear(...args) {
  const result = await createAcademicYearUncached(...args);
  await invalidate('academic');
  return result;
}

export async function updateAcademicYear(...args) {
  const result = await updateAcademicYearUncached(...args);
  await invalidate('academic');
  return result;
}

export async function createSemester(...args) {
  const result = await createSemesterUncached(...args);
  await invalidate('academic');
  return result;
}

export async function updateSemester(...args) {
  const result = await updateSemesterUncached(...args);
  await invalidate('academic');
  return result;
}

export async function setCurrentSemester(...args) {
  const result = await setCurrentSemesterUncached(...args);
  await invalidate('academic');
  return result;
}

export async function deleteSemester(...args) {
  const result = await deleteSemesterUncached(...args);
  await invalidate('academic');
  return result;
}
