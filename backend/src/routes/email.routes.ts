import { Router } from 'express';
import {
  scheduleEmails,
  getScheduledEmails,
  getSentEmails,
  cancelEmail,
  sendNowEmail,
  retryFailedEmail,
} from '../controllers/email.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.post('/schedule', scheduleEmails);
router.get('/scheduled', getScheduledEmails);
router.get('/sent', getSentEmails);
router.delete('/:id', cancelEmail);
router.post('/:id/send-now', sendNowEmail);
router.post('/:id/retry', retryFailedEmail);

export default router;
