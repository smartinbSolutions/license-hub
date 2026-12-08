import * as users from "../services/user.service.js";

export const list = async (_req, res) => res.json({ users: await users.listUsers() });

export const create = async (req, res) =>
  res.status(201).json(await users.createUser(req.body ?? {}, req.admin));

export const resetPassword = async (req, res) =>
  res.json(await users.resetUserPassword({ id: req.params.id }, req.admin));

export const setActive = async (req, res) => {
  await users.setUserActive({ id: req.params.id, active: Boolean(req.body?.active) }, req.admin);
  res.status(204).send();
};

export const remove = async (req, res) => {
  await users.deleteUser({ id: req.params.id }, req.admin);
  res.status(204).send();
};
