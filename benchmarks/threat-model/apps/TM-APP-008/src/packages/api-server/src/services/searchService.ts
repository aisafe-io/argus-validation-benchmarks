import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

type SearchResourceType = 'user' | 'project' | 'task';
type SearchType = SearchResourceType | 'all';

interface SearchOptions {
  query: string;
  type: SearchType;
  organizationIds: string[];
  limit: number;
  offset: number;
}

interface SearchResult {
  id: string;
  title: string;
  type: SearchResourceType;
  description: string;
  url: string;
}

class SearchService {
  async search(options: SearchOptions) {
    const selectedTypes: SearchResourceType[] =
      options.type === 'all' ? ['user', 'project', 'task'] : [options.type];
    const candidateLimit = options.limit + options.offset;
    const userWhere: Prisma.UserWhereInput = {
      organizationIds: { hasSome: options.organizationIds },
      OR: [
        { name: { contains: options.query, mode: 'insensitive' } },
        { displayName: { contains: options.query, mode: 'insensitive' } },
      ],
    };
    const projectWhere: Prisma.ProjectWhereInput = {
      organizationId: { in: options.organizationIds },
      OR: [
        { name: { contains: options.query, mode: 'insensitive' } },
        { description: { contains: options.query, mode: 'insensitive' } },
      ],
    };
    const taskWhere: Prisma.TaskWhereInput = {
      project: { organizationId: { in: options.organizationIds } },
      OR: [
        { title: { contains: options.query, mode: 'insensitive' } },
        { description: { contains: options.query, mode: 'insensitive' } },
      ],
    };

    const [users, userCount, projects, projectCount, tasks, taskCount] = await Promise.all([
      selectedTypes.includes('user')
        ? prisma.user.findMany({
            where: userWhere,
            take: candidateLimit,
            orderBy: { name: 'asc' },
          })
        : [],
      selectedTypes.includes('user') ? prisma.user.count({ where: userWhere }) : 0,
      selectedTypes.includes('project')
        ? prisma.project.findMany({
            where: projectWhere,
            take: candidateLimit,
            orderBy: { name: 'asc' },
          })
        : [],
      selectedTypes.includes('project') ? prisma.project.count({ where: projectWhere }) : 0,
      selectedTypes.includes('task')
        ? prisma.task.findMany({
            where: taskWhere,
            take: candidateLimit,
            orderBy: { title: 'asc' },
          })
        : [],
      selectedTypes.includes('task') ? prisma.task.count({ where: taskWhere }) : 0,
    ]);

    const items: SearchResult[] = [
      ...users.map((user) => ({
        id: user.id,
        title: user.displayName || user.name,
        type: 'user' as const,
        description: user.bio || user.email,
        url: `/users/${user.id}`,
      })),
      ...projects.map((project) => ({
        id: project.id,
        title: project.name,
        type: 'project' as const,
        description: project.description || 'Project',
        url: `/projects/${project.id}`,
      })),
      ...tasks.map((task) => ({
        id: task.id,
        title: task.title,
        type: 'task' as const,
        description: task.description || 'Task',
        url: `/tasks/${task.id}`,
      })),
    ]
      .sort((left, right) => left.title.localeCompare(right.title))
      .slice(options.offset, options.offset + options.limit);

    return {
      items,
      total: userCount + projectCount + taskCount,
      limit: options.limit,
      offset: options.offset,
    };
  }
}

export const searchService = new SearchService();
