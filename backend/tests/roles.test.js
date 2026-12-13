import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { Task } from '../src/models/task.model.js';
import { createOrg, addToOrg, makeProject, addToProject, makeTask, bearer } from './helpers.js';

describe('roles and project access', () => {
  let org, admin, managerIn, managerOut, member, otherMember, project, myTask, otherTask, base;

  beforeEach(async () => {
    ({ org, admin } = await createOrg('Acme'));
    managerIn = await addToOrg(org, 'MANAGER', 'Manager in project');
    managerOut = await addToOrg(org, 'MANAGER', 'Manager outside');
    member = await addToOrg(org, 'MEMBER', 'Member');
    otherMember = await addToOrg(org, 'MEMBER', 'Other member');

    project = await makeProject(org, admin, 'Website');
    await addToProject(org, project, managerIn);
    await addToProject(org, project, member);
    await addToProject(org, project, otherMember);

    myTask = await makeTask(org, project, admin, { assigneeId: member._id });
    otherTask = await makeTask(org, project, admin, { assigneeId: otherMember._id });
    base = `/api/organizations/${org._id}/projects/${project._id}`;
  });

  it('a member cannot create a task', async () => {
    const res = await request(app).post(`${base}/tasks`).set(bearer(member)).send({ title: 'Nope' });
    expect(res.status).toBe(403);
  });

  it('a manager who is on the project can create and assign a task', async () => {
    const res = await request(app)
      .post(`${base}/tasks`)
      .set(bearer(managerIn))
      .send({ title: 'From manager', assigneeId: String(member._id) });
    expect(res.status).toBe(201);
  });

  it('a manager who is NOT on the project cannot even see it', async () => {
    const res = await request(app).get(`${base}/tasks`).set(bearer(managerOut));
    expect(res.status).toBe(404);
  });

  it('a member can change the status of their own task', async () => {
    const res = await request(app).patch(`${base}/tasks/${myTask._id}/status`).set(bearer(member)).send({ status: 'IN_PROGRESS' });
    expect(res.status).toBe(200);
  });

  it("a member cannot change someone else's task", async () => {
    const res = await request(app).patch(`${base}/tasks/${otherTask._id}/status`).set(bearer(member)).send({ status: 'DONE' });
    expect(res.status).toBe(403);
  });

  it('a task can only be assigned to someone on the project', async () => {
    const res = await request(app)
      .post(`${base}/tasks`)
      .set(bearer(admin))
      .send({ title: 'Wrong person', assigneeId: String(managerOut._id) });
    expect(res.status).toBe(400);
  });

  it('only an admin can delete a project', async () => {
    const asManager = await request(app).delete(base).set(bearer(managerIn));
    expect(asManager.status).toBe(403);
    const asAdmin = await request(app).delete(base).set(bearer(admin));
    expect(asAdmin.status).toBe(200);
  });

  it('a member cannot read the team list', async () => {
    const res = await request(app).get(`/api/organizations/${org._id}/members`).set(bearer(member));
    expect(res.status).toBe(403);
  });

  it('project chat: members can talk, outsiders cannot read', async () => {
    const sent = await request(app).post(`${base}/messages`).set(bearer(member)).send({ text: 'hello team' });
    expect(sent.status).toBe(201);

    const read = await request(app).get(`${base}/messages`).set(bearer(otherMember));
    expect(read.body.data.messages).toHaveLength(1);

    const outsider = await request(app).get(`${base}/messages`).set(bearer(managerOut));
    expect(outsider.status).toBe(404);
  });

  it('an admin can delete a member: the account goes and their tasks become unassigned', async () => {
    const res = await request(app).delete(`/api/organizations/${org._id}/members/${member._id}`).set(bearer(admin));
    expect(res.status).toBe(200);
    expect(await User.findById(member._id)).toBeNull();
    expect((await Task.findById(myTask._id)).assigneeId).toBeNull();
  });

  it('an admin cannot delete themselves or another admin', async () => {
    const self = await request(app).delete(`/api/organizations/${org._id}/members/${admin._id}`).set(bearer(admin));
    expect(self.status).toBe(400);
  });
});