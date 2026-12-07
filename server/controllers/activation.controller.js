import { activateLicense } from "../services/activation.service.js";

export const activate = async (req, res) =>
  res.json(await activateLicense({ ...(req.body ?? {}), ipAddress: req.ip }));
