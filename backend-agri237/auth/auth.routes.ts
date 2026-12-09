import { Router } from 'express';
import { requireAuth } from './auth.middlewares.js';
import {
  googleAuthCallback,
  googleAuthStart,
  login,
  me,
  register,
} from './auth.controllers.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', requireAuth, me);

// Google OAuth 2.0
router.get('/google', googleAuthStart);
router.get('/google/callback', googleAuthCallback);

export default router;