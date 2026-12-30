import { Router } from 'express';

import { EUserRole } from '../constants';
import * as bulkController from '../controller/bulkController';
import { isAuthenticated, requireVerified } from '../middleware';

const bulk = Router();

bulk.post('/', isAuthenticated(), requireVerified(EUserRole.ADMIN), bulkController.createBulk);

export default bulk;
