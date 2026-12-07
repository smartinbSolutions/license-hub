// Mongo adds an internal _id; the API never exposes it.
export function withoutMongoId(document) {
  if (!document) return null;
  const { _id, ...rest } = document;
  return rest;
}
