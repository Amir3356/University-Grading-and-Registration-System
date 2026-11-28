import * as userService from '../services/userService.js';
import { sendSuccess, sendCreated } from '@ugs/shared/utils/response.js';
import { broadcastEvent } from '@ugs/shared/events/eventBus.js';

export async function listUsers(req, res, next) {
  try {
    const result = await userService.listUsers(req.query, req.user);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getUserDetail(req, res, next) {
  try {
    const result = await userService.getUserDetail(req.params.id, req.user);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const result = await userService.createUser(req.body, req.user);
    broadcastEvent('USER_UPDATED', { userId: result?.user?.id });
    sendCreated(res, result);
  } catch (err) {
    next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const result = await userService.updateUser(req.params.id, req.body, req.user);
    const studentNumber = result?.profile?.student_number || result?.identifier || req.body?.identifier;
    const programType = result?.profile?.program_type || result?.programType || req.body?.programType;
    const yearOfStudy = result?.profile?.year_of_study ?? result?.profile?.yearOfStudy ?? result?.yearOfStudy ?? req.body?.yearOfStudy;

    broadcastEvent('STUDENT_UPDATED', {
      userId: req.params.id,
      studentId: result?.profile?.id,
      studentNumber,
      programType,
      yearOfStudy,
      user: result?.user || result,
      profile: result?.profile,
    });

    broadcastEvent('USER_UPDATED', {
      userId: req.params.id,
      user: result?.user || result,
      profile: result?.profile,
      studentNumber,
      programType,
      yearOfStudy,
    });

    if (result?.role_id === 'teacher' || result?.user?.role_id === 'teacher' || result?.profile?.employee_number) {
      broadcastEvent('TEACHER_UPDATED', {
        userId: req.params.id,
        teacherId: result?.profile?.id,
        departmentId: result?.profile?.department_id,
        user: result?.user || result,
        profile: result?.profile,
      });
    }

    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function setUserStatus(req, res, next) {
  try {
    const result = await userService.setUserStatus(req.params.id, req.body, req.user);
    broadcastEvent('USER_UPDATED', { userId: req.params.id, status: req.body?.status });
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const result = await userService.resetPassword(req.params.id);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const result = await userService.deleteUser(req.params.id, req.user);
    broadcastEvent('USER_DELETED', { userId: req.params.id });
    broadcastEvent('USER_UPDATED', { userId: req.params.id, deleted: true });
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function suggestEmail(req, res, next) {
  try {
    const result = await userService.suggestEmail(req.query.name);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function suggestIdentifier(req, res, next) {
  try {
    const { roleId } = req.query;
    let departmentId = req.query.departmentId;
    if (req.user?.roleId === 'dept_head' && req.user.departmentId) {
      departmentId = req.user.departmentId;
    }
    const result = await userService.suggestIdentifier(roleId, departmentId);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function listStudents(req, res, next) {
  try {
    const result = await userService.listStudents(req.query, req.user);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getStudentDetail(req, res, next) {
  try {
    const student = await userService.getStudentDetail(req.params.id, req.user);
    sendSuccess(res, student);
  } catch (err) {
    next(err);
  }
}

export async function listTeachers(req, res, next) {
  try {
    const result = await userService.listTeachers(req.query, req.user);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getTeacherDetail(req, res, next) {
  try {
    const teacher = await userService.getTeacherDetail(req.params.id, req.user);
    sendSuccess(res, teacher);
  } catch (err) {
    next(err);
  }
}
