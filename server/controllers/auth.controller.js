import { bearerToken } from "../middleware/requireAdmin.js";
import * as auth from "../services/auth.service.js";

export const me = async (req, res) => {
  res.json({ user: await auth.getUserByToken(bearerToken(req)) });
};

export const login = async (req, res) => {
  res.json(await auth.login(req.body?.email, req.body?.password));
};

export const logout = async (req, res) => {
  await auth.logout(bearerToken(req));
  res.status(204).send();
};

export const changePassword = async (req, res) => {
  res.json(
    await auth.changeOwnPassword({
      token: bearerToken(req),
      currentPassword: req.body?.currentPassword,
      newPassword: req.body?.newPassword,
    }),
  );
};
