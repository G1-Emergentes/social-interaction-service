import { body } from '../../shared/interfaces/httpSupport.js';

export function postController(router, { commands, queries }) {
  router.get('/posts', async (req, res) => res.json(await queries.feed(req.userId, req.query)));

  router.post('/posts', async (req, res) => {
    const id = await commands.publish(req.userId, req.bearer, body(req));
    res.status(201).json(await queries.get(req.userId, id));
  });

  router.get('/posts/:id', async (req, res) => res.json(await queries.get(req.userId, req.params.id)));

  router.delete('/posts/:id', async (req, res) => {
    await commands.remove(req.userId, req.params.id);
    res.status(204).end();
  });

  for (const mark of ['like', 'save']) {
    router.put(`/posts/:id/${mark}`, async (req, res) => {
      await commands.mark(mark, req.userId, req.params.id);
      res.status(204).end();
    });
    router.delete(`/posts/:id/${mark}`, async (req, res) => {
      await commands.unmark(mark, req.userId, req.params.id);
      res.status(204).end();
    });
  }

  router.get('/posts/:id/comments', async (req, res) =>
    res.json({ items: await queries.comments(req.userId, req.params.id) }),
  );

  router.post('/posts/:id/comments', async (req, res) =>
    res.status(201).json(await commands.comment(req.userId, req.params.id, body(req).body)),
  );

  router.delete('/comments/:id', async (req, res) => {
    await commands.removeComment(req.userId, req.params.id);
    res.status(204).end();
  });
}
