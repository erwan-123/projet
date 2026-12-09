import { Router } from 'express';
import {
  forgotPassword,
  resetPassword,
} from './password-reset.controllers.js';

const router = Router();

router.post('/forgot', forgotPassword);
router.post('/reset', resetPassword);

export default router;