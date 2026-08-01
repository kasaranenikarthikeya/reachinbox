import { Router } from 'express';
import {
  getSenders,
  createSender,
  createDemoEtherealSender,
  deleteSender,
} from '../controllers/sender.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/', getSenders);
router.post('/', createSender);
router.post('/ethereal', createDemoEtherealSender);
router.delete('/:id', deleteSender);

export default router;
