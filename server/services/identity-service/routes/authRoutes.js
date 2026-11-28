import { Router } from 'express';
import * as authCtrl from '../controllers/authController.js';
import { authenticate, optionalAuthenticate } from '../middleware/index.js';
import { validateRequest } from '../middleware/index.js';
import {
  loginSchema,
  refreshSchema,
  updateProfileSchema,
  changePasswordSchema,
} from '../validators/authValidator.js';

const router = Router();

const populateRefreshCookie = (req, res, next) => {
  if (!req.body) req.body = {};
  if (!req.body.refreshToken) {
    req.body.refreshToken = req.cookies?.ugs_refresh_token || req.cookies?.refreshToken;
  }
  next();
};

// Login attempts are rate limited per IP by nginx (api-gateway/nginx.conf, zone login_per_ip)
router.post('/login', validateRequest(loginSchema), authCtrl.login);
router.post('/refresh', populateRefreshCookie, validateRequest(refreshSchema), authCtrl.refresh);
router.post('/logout', optionalAuthenticate, authCtrl.logout);
router.get('/me', authenticate, authCtrl.getMe);
router.put('/profile', authenticate, validateRequest(updateProfileSchema), authCtrl.updateProfile);
router.put('/password', authenticate, validateRequest(changePasswordSchema), authCtrl.changePassword);

export default router;
