import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { Task } from '../src/models/task.model.js';
import { createOrg, makeProject, makeTask, bearer } from './helpers.js';

describe('tenant isolation: organization A can never touch organization B', () => {
  let a, b, projectA, projectB, taskB;

  beforeEach(async () => {
    a = await createOrg('A');
    b = await createOrg('B');
    projectA = await makeProject(a.org, a.admin, 'Alpha');
    projectB = await makeProject(b.org, b.admin, 'Bravo secret');
    taskB = await makeTask(b.org, projectB, b.admin, { title: 'Bravo secret task' });
  });

  it('A admin lists only A projects', async () => {
    const res = await request(app).get(`/api/organizations/${a.org._id}/projects`).set(bearer(a.admin));
    expect(res.status).toBe(200);
    expect(res.body.data.map((p) => p.name)).toEqual(['Alpha']);
  });

  it('A admin cannot use the id of organization B', async () => {
    const res = await request(app).get(`/api/organizations/${b.org._id}/projects`).set(bearer(a.admin));
    expect([403, 404]).toContain(res.status);
    expect(JSON.stringify(res.body)).not.toContain('Bravo');
  });

  it("B's project is not found through A's organization URL", async () => {
    const res = await request(app)
      .get(`/api/organizations/${a.org._id}/projects/${projectB._id}/tasks`)
      .set(bearer(a.admin));
    expect(res.status).toBe(404);
  });

  it("A cannot create a task in B's project", async () => {
    const res = await request(app)
      .post(`/api/organizations/${a.org._id}/projects/${projectB._id}/tasks`)
      .set(bearer(a.admin))
      .send({ title: 'Injected' });
    expect(res.status).toBe(404);
    expect(await Task.countDocuments({ projectId: projectB._id })).toBe(1);
  });

  it("A cannot change B's task status", async () => {
    const res = await request(app)
      .patch(`/api/organizations/${a.org._id}/projects/${projectB._id}/tasks/${taskB._id}/status`)
      .set(bearer(a.admin))
      .send({ status: 'DONE' });
    expect(res.status).toBe(404);
    expect((await Task.findById(taskB._id)).status).toBe('TODO');
  });

  it("A cannot read B's chat", async () => {
    const res = await request(app)
      .get(`/api/organizations/${a.org._id}/projects/${projectB._id}/messages`)
      .set(bearer(a.admin));
    expect(res.status).toBe(404);
  });

  it("search in A never returns B's data", async () => {
    const res = await request(app).get(`/api/organizations/${a.org._id}/search?q=Bravo`).set(bearer(a.admin));
    expect(res.status).toBe(200);
    expect(res.body.data.projects).toEqual([]);
    expect(res.body.data.tasks).toEqual([]);
  });

    it("A's calendar never contains B's tasks", async () => {
    await Task.updateOne({ _id: taskB._id }, { dueDate: new Date('2026-12-15') });
    const res = await request(app)
      .get(`/api/organizations/${a.org._id}/calendar?from=2026-12-01&to=2026-12-31`)
      .set(bearer(a.admin));
    expect(res.status).toBe(200);
    expect(res.body.data.tasks).toEqual([]);
  });

  it('a request without a token is refused', async () => {
    const res = await request(app).get(`/api/organizations/${a.org._id}/projects`);
    expect(res.status).toBe(401);
  });
});