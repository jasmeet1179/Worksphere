import jwt from 'jsonwebtoken';
import { User } from '../src/models/user.model.js';
import { Organization } from '../src/models/organization.model.js';
import { OrgMember } from '../src/models/orgMember.model.js';
import { Project } from '../src/models/project.model.js';
import { ProjectMember } from '../src/models/projectMember.model.js';
import { Task } from '../src/models/task.model.js';

let counter = 0;

export async function makeUser(name) {
  counter += 1;
  return User.create({ name, email: `user${counter}@test.dev`, passwordHash: 'not-used-in-tests' });
}

// a new organization with one admin
export async function createOrg(label) {
  const admin = await makeUser(`${label} admin`);
  const org = await Organization.create({ name: `${label} Org`, createdBy: admin._id });
  await OrgMember.create({ organizationId: org._id, userId: admin._id, role: 'ADMIN' });
  return { org, admin };
}

export async function addToOrg(org, role, name) {
  const user = await makeUser(name);
  await OrgMember.create({ organizationId: org._id, userId: user._id, role });
  return user;
}

export async function makeProject(org, manager, name = 'Project') {
  const project = await Project.create({ organizationId: org._id, name, managerId: manager._id });
  await ProjectMember.create({ organizationId: org._id, projectId: project._id, userId: manager._id });
  return project;
}

export const addToProject = (org, project, user) =>
  ProjectMember.create({ organizationId: org._id, projectId: project._id, userId: user._id });

export const makeTask = (org, project, creator, extra = {}) =>
  Task.create({
    organizationId: org._id,
    projectId: project._id,
    title: 'A task',
    createdBy: creator._id,
    ...extra,
  });

// the Authorization header for a user, without going through the rate-limited login
export const bearer = (user) => ({
  Authorization: `Bearer ${jwt.sign({ sub: String(user._id) }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' })}`,
});