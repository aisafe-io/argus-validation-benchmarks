import { Response, Router } from 'express';
import { SearchQuerySchema } from '@app/shared-types';
import { AuthenticatedRequest } from '../middleware/auth';
import { validateQuery } from '../middleware/validation';
import { searchService } from '../services/searchService';

const router = Router();

// GET /api/search -- Search resources visible to the caller's organizations
router.get(
  '/',
  validateQuery(SearchQuerySchema),
  async (req: AuthenticatedRequest, res: Response) => {
    const results = await searchService.search({
      query: req.query.q as string,
      type: req.query.type as 'user' | 'project' | 'task' | 'all',
      organizationIds: req.user!.organizationIds,
      limit: req.query.limit as unknown as number,
      offset: req.query.offset as unknown as number,
    });

    res.json({ data: results });
  }
);

export default router;
