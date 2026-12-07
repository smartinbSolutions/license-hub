import * as licenses from "../services/license.service.js";

export const list = async (req, res) =>
  res.json(await licenses.listLicenses({ product: req.query.product, region: req.query.region }));

export const get = async (req, res) => res.json(await licenses.getLicense({ id: req.params.id }));

export const create = async (req, res) =>
  res.status(201).json(await licenses.createLicense({ input: req.body, actor: req.admin }));

export const update = async (req, res) =>
  res.json(
    await licenses.updateLicense({ id: req.params.id, input: req.body, actor: req.admin }),
  );

export const resetDevices = async (req, res) =>
  res.json(await licenses.resetLicenseDevices({ id: req.params.id, actor: req.admin }));

export const remove = async (req, res) => {
  await licenses.deleteLicense({ id: req.params.id, actor: req.admin });
  res.status(204).send();
};
